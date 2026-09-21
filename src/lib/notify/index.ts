import { mockKakaoSender } from "@/lib/notify/mock";
import type { NotificationSender } from "@/lib/notify/provider";
import { createSolapiSender } from "@/lib/notify/solapi";

/** 발송기 선택에 필요한 환경변수만 추린 모양 (worker/env.ts 의 Env 가 이 형태를 만족한다). */
export interface NotifyEnv {
  KAKAO_MODE?: string;
  SOLAPI_API_KEY?: string;
  SOLAPI_API_SECRET?: string;
  SOLAPI_PFID?: string;
  SOLAPI_TEMPLATE_ID?: string;
  SOLAPI_SENDER_PHONE?: string;
  SOLAPI_ENABLE_SMS?: string;
}

export function isLiveKakao(env: NotifyEnv): boolean {
  return (env.KAKAO_MODE ?? "mock") === "live";
}

/**
 * live 인데 설정이 빠졌을 때 쓰는 발송기.
 *
 * mock 으로 떨어뜨리지 않는 이유: mock 은 SENT 를 돌려주므로 "보내지 않았는데 보냈다고
 * 기록"하게 된다. 관리자 화면에서 재발송 대상을 찾을 수 없어지는 게 더 나쁘다.
 * 대신 FAILED 로 정직하게 기록하고, 참가자 등록과 QR 발급은 그대로 성공시킨다.
 */
function createUnconfiguredSender(missing: string[]): NotificationSender {
  return {
    async send({ participant }) {
      console.error(
        `[notify] KAKAO_MODE=live 인데 설정이 비어 있어 발송하지 못했다 (participant=${participant.id}): ${missing.join(", ")}`,
      );
      return { status: "FAILED" };
    },
  };
}

/**
 * KAKAO_MODE=live 면 Solapi, 아니면 mock.
 *
 * 발신번호(SOLAPI_SENDER_PHONE)는 SMS/LMS 대체발송에만 쓰이므로 필수가 아니다 —
 * 대체발송은 기본으로 꺼져 있고, 켜려면 SOLAPI_ENABLE_SMS=1 과 발신번호가 함께 필요하다.
 */
export function getNotificationSender(env: NotifyEnv): NotificationSender {
  if (!isLiveKakao(env)) return mockKakaoSender;

  const required = {
    SOLAPI_API_KEY: env.SOLAPI_API_KEY,
    SOLAPI_API_SECRET: env.SOLAPI_API_SECRET,
    SOLAPI_PFID: env.SOLAPI_PFID,
    SOLAPI_TEMPLATE_ID: env.SOLAPI_TEMPLATE_ID,
  };
  const missing = Object.entries(required)
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length > 0) return createUnconfiguredSender(missing);

  // 대체발송은 별도 과금이라 명시적으로 켠 경우에만 쓴다. 켰는데 발신번호가 없으면
  // Solapi 가 거부하므로, 번호가 없으면 켜지 않는다.
  const smsEnabled = env.SOLAPI_ENABLE_SMS === "1" && Boolean(env.SOLAPI_SENDER_PHONE);
  if (env.SOLAPI_ENABLE_SMS === "1" && !env.SOLAPI_SENDER_PHONE) {
    console.error("[notify] SOLAPI_ENABLE_SMS=1 이지만 발신번호가 없어 대체발송을 끈다.");
  }

  return createSolapiSender({
    apiKey: required.SOLAPI_API_KEY!,
    apiSecret: required.SOLAPI_API_SECRET!,
    pfId: required.SOLAPI_PFID!,
    templateId: required.SOLAPI_TEMPLATE_ID!,
    senderPhone: env.SOLAPI_SENDER_PHONE || undefined,
    disableSms: !smsEnabled,
  });
}
