import type { NotificationStatus } from "@/lib/constants";
import type { Participant } from "@/types/participant";

/** 발송 한 건의 정보. 알림톡에는 QR 이 아니라 패스 페이지 링크를 보낸다. */
export interface NotificationPayload {
  participant: Participant;
  /** QR 원문 토큰 (디버그용, 알림톡 본문에는 넣지 않는다) */
  qrToken: string;
  /** 알림톡 버튼이 여는 패스 페이지 절대 URL */
  passUrl: string;
  /** 고객번호 (템플릿 치환변수) */
  customerNo: string;
  /** 행사명 (템플릿 치환변수) */
  eventName: string;
}

export interface NotificationSender {
  send(payload: NotificationPayload): Promise<{ status: NotificationStatus }>;
}
