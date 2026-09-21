import type { NotificationStatus } from "@/lib/constants";
import type { Participant } from "@/types/participant";

/** 발송기에 넘기는 한 건의 발송 맥락. QR 자체가 아니라 "패스 페이지 링크"를 보낸다. */
export interface NotificationPayload {
  participant: Participant;
  /** QR 원문 토큰 (mock 로그/디버그용. 알림톡 본문에는 넣지 않는다) */
  qrToken: string;
  /** 참가자 본인 패스 페이지 절대 URL — 알림톡 버튼이 여는 주소 */
  passUrl: string;
  /** 고객번호 (템플릿 치환변수) */
  customerNo: string;
  /** 행사명 (템플릿 치환변수) */
  eventName: string;
}

export interface NotificationSender {
  send(payload: NotificationPayload): Promise<{ status: NotificationStatus }>;
}
