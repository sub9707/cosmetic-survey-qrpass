import { maskPhone } from "@/lib/utils/phone";
import type { NotificationPayload, NotificationSender } from "@/lib/notify/provider";

const SOLAPI_SEND_URL = "https://api.solapi.com/messages/v4/send";

/**
 * 발송 요청 응답 대기 상한. 등록 응답이 이 호출을 기다리므로, Solapi 가 응답을 늦게 주거나
 * 아예 안 주면(2026-09-24 실제 발생) 참가자 화면이 "처리 중..."에서 멈춘다.
 * 넘기면 FAILED 로 기록한다 — 이 경우 알림톡은 실제로는 늦게 도착할 수 있다.
 */
const SOLAPI_TIMEOUT_MS = 8000;

/** live 발송에 반드시 있어야 하는 설정. 하나라도 비면 발송기를 만들지 않는다. */
export interface SolapiConfig {
  apiKey: string;
  apiSecret: string;
  /** 발신프로필 ID (KA01PF...) */
  pfId: string;
  /** 승인된 템플릿 ID (KA01TP...) */
  templateId: string;
  /**
   * 사전 등록된 발신번호. SMS/LMS 대체발송에만 쓰이므로 대체발송을 끄면 없어도 된다.
   */
  senderPhone?: string;
  /** true 면 알림톡 실패 시 SMS/LMS 대체발송을 하지 않는다 (기본값) */
  disableSms: boolean;
}

/**
 * 승인된 알림톡 템플릿의 치환변수 매핑.
 *
 * 승인본("Digital Pass가 발급되었어요")의 변수는 정확히 이 셋이다:
 * - `#{이름}`     본문
 * - `#{고객번호}`  본문
 * - `#{PASS_ID}`  버튼("입장용 QR 확인하기")의 모바일/PC 웹링크 URL
 *
 * 이름이 한 글자라도 다르면 발송이 거부된다. 템플릿을 재승인하지 않는 한 바꾸지 말 것.
 *
 * ⚠️ 버튼 URL 의 도메인은 템플릿에 박혀 있고 발송 시 바꿀 수 없다. 배포 도메인이
 * 승인 시 등록한 도메인과 다르면 링크가 엉뚱한 곳을 가리킨다 (발송은 성공한 것처럼 보인다).
 */
function buildVariables(p: NotificationPayload): Record<string, string> {
  return {
    "#{이름}": p.participant.name,
    "#{고객번호}": p.customerNo,
    // 버튼 URL 은 `https://<승인 도메인>/event/<slug>/pass/#{PASS_ID}` 형태이므로
    // 전체 URL 이 아니라 참가자 id 만 넣는다.
    "#{PASS_ID}": p.participant.id,
  };
}

function toHex(buf: ArrayBuffer): string {
  let hex = "";
  for (const b of new Uint8Array(buf)) hex += b.toString(16).padStart(2, "0");
  return hex;
}

/**
 * Solapi 의 HMAC 인증 헤더를 만든다.
 * `signature = HMAC-SHA256(date + salt, apiSecret)` 를 hex 로. Node SDK 없이 Web Crypto 만 쓴다
 * (공식 SDK 는 node:crypto/http 의존이라 Workers 에서 그대로 못 쓴다).
 */
async function authorizationHeader(apiKey: string, apiSecret: string): Promise<string> {
  const date = new Date().toISOString();
  const salt = crypto.randomUUID().replace(/-/g, "");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(apiSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(date + salt));
  return `HMAC-SHA256 apiKey=${apiKey}, date=${date}, salt=${salt}, signature=${toHex(sig)}`;
}

/**
 * Solapi 알림톡 발송기.
 *
 * 실패해도 절대 throw 하지 않고 FAILED 를 돌려준다 — 알림톡 장애가 참가자 등록 실패로
 * 번지면 안 되기 때문 (draft.md §30). 재발송은 관리자 화면에서 한다.
 */
export function createSolapiSender(config: SolapiConfig): NotificationSender {
  return {
    async send(payload) {
      const body = {
        message: {
          to: payload.participant.phone.replace(/\D/g, ""),
          // 발신번호는 대체발송에만 쓰인다. 대체발송을 끈 경우 등록된 번호가 없을 수 있으므로
          // 값이 있을 때만 싣는다.
          ...(config.senderPhone ? { from: config.senderPhone.replace(/\D/g, "") } : {}),
          type: "ATA", // 알림톡
          kakaoOptions: {
            pfId: config.pfId,
            templateId: config.templateId,
            variables: buildVariables(payload),
            disableSms: config.disableSms,
          },
        },
      };

      try {
        const res = await fetch(SOLAPI_SEND_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: await authorizationHeader(config.apiKey, config.apiSecret),
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(SOLAPI_TIMEOUT_MS),
        });

        if (!res.ok) {
          // 응답 본문에 수신번호가 되비칠 수 있으므로 상태코드와 에러코드만 남긴다.
          const detail = (await res.json().catch(() => null)) as { errorCode?: string } | null;
          console.error(
            `[solapi] 발송 실패 status=${res.status} code=${detail?.errorCode ?? "?"} ` +
              `→ ${maskPhone(payload.participant.phone)} (participant=${payload.participant.id})`,
          );
          return { status: "FAILED" };
        }

        // 접수는 됐지만 건별로 실패할 수 있다 (failedMessageList).
        const result = (await res.json().catch(() => null)) as {
          failedMessageList?: unknown[];
        } | null;
        if (result?.failedMessageList?.length) {
          console.error(
            `[solapi] 건별 실패 → ${maskPhone(payload.participant.phone)} (participant=${payload.participant.id})`,
          );
          return { status: "FAILED" };
        }

        return { status: "SENT" };
      } catch (err) {
        console.error(
          `[solapi] 발송 예외 (participant=${payload.participant.id}):`,
          err instanceof Error ? err.message : err,
        );
        return { status: "FAILED" };
      }
    },
  };
}
