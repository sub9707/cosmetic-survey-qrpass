import { maskPhone } from "@/lib/utils/phone";
import type { NotificationPayload, NotificationSender } from "@/lib/notify/provider";

const SOLAPI_SEND_URL = "https://api.solapi.com/messages/v4/send";

/**
 * 발송 요청 타임아웃. 등록 응답이 이 호출을 기다리므로 상한을 둔다.
 * 초과하면 FAILED 로 기록하지만 알림톡은 늦게 도착할 수 있다.
 */
const SOLAPI_TIMEOUT_MS = 8000;

/** live 발송 설정 */
export interface SolapiConfig {
  apiKey: string;
  apiSecret: string;
  /** 발신프로필 ID (KA01PF...) */
  pfId: string;
  /** 승인된 템플릿 ID (KA01TP...) */
  templateId: string;
  /** SMS/LMS 대체발송용 발신번호 */
  senderPhone?: string;
  /** true 면 알림톡 실패 시 SMS/LMS 대체발송을 하지 않는다 (기본값) */
  disableSms: boolean;
}

/**
 * 승인된 알림톡 템플릿의 치환변수. 변수명이 템플릿과 다르면 발송이 거부된다.
 * - `#{이름}`, `#{고객번호}`: 본문
 * - `#{PASS_ID}`: 버튼 웹링크 경로 (도메인은 템플릿에 고정)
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
 * Solapi HMAC 인증 헤더: hex(HMAC-SHA256(date + salt, apiSecret)).
 * 공식 SDK 는 Workers 에서 동작하지 않아 Web Crypto 로 직접 만든다.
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

/** Solapi 알림톡 발송기. 알림톡 장애가 등록 실패로 번지지 않도록 throw 하지 않고 FAILED 를 돌려준다. */
export function createSolapiSender(config: SolapiConfig): NotificationSender {
  return {
    async send(payload) {
      const body = {
        message: {
          to: payload.participant.phone.replace(/\D/g, ""),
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
          // 응답 본문에 수신번호가 포함될 수 있어 상태코드와 에러코드만 남긴다.
          const detail = (await res.json().catch(() => null)) as { errorCode?: string } | null;
          console.error(
            `[solapi] 발송 실패 status=${res.status} code=${detail?.errorCode ?? "?"} ` +
              `→ ${maskPhone(payload.participant.phone)} (participant=${payload.participant.id})`,
          );
          return { status: "FAILED" };
        }

        // 접수 후에도 건별로 실패할 수 있다 (failedMessageList).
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
