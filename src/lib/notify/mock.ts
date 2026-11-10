import { maskPhone } from "@/lib/utils/phone";
import type { NotificationSender } from "@/lib/notify/provider";

/** 콘솔 로그만 남기는 개발용 발송기. 전화번호는 마스킹해서 기록한다. */
export const mockKakaoSender: NotificationSender = {
  async send({ participant, passUrl }) {
    console.log(
      `[mock-kakao] 알림톡 발송 시뮬레이션 → ${maskPhone(participant.phone)} (participant=${participant.id}) pass=${passUrl}`,
    );
    return { status: "SENT" };
  },
};
