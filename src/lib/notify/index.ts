import { mockKakaoSender } from "@/lib/notify/mock";
import type { NotificationSender } from "@/lib/notify/provider";
import { createSolapiSender } from "@/lib/notify/solapi";

/** 발송기 선택에 필요한 환경변수 */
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
 * live 인데 설정이 빠졌을 때 쓰는 발송기. mock 은 SENT 로 기록되므로 쓰지 않고 FAILED 로 남긴다.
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

/** KAKAO_MODE=live 면 Solapi, 아니면 mock 발송기를 쓴다. */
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

  // 대체발송은 명시적으로 켰고 발신번호가 있을 때만 쓴다.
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
