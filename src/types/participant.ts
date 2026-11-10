import type { ChoiceLabel, NotificationStatus } from "@/lib/constants";

export interface ParticipantAnswer {
  questionId: string;
  choice: ChoiceLabel;
}

export interface ParticipantInput {
  eventId: string;
  /** 유입 대학 슬러그. 서버가 linkCode 로 해석해 채운다. */
  schoolCode: string;
  name: string;
  phone: string;
  privacyAgreed: boolean;
  marketingAgreed: boolean;
  answers: ParticipantAnswer[];
}

export interface Participant {
  id: string;
  eventId: string;
  schoolCode: string;
  name: string;
  phone: string;
  privacyAgreed: boolean;
  marketingAgreed: boolean;
  answers: ParticipantAnswer[];
  qrTokenHash: string;
  /** QR 원문 토큰 */
  qrToken: string;
  /** 저장된 QR 이미지 URL. 없으면 토큰으로 즉석 생성한다. */
  qrImageUrl: string | null;
  notificationStatus: NotificationStatus;
  checkedInAt: string | null;
  createdAt: string;
}

/** 관리자 목록용 참여자 요약 */
export interface AdminParticipantSummary {
  id: string;
  /** 유입 대학 슬러그 */
  schoolCode: string | null;
  name: string;
  phone: string;
  notificationStatus: NotificationStatus;
  checkedInAt: string | null;
  createdAt: string;
  qrImageUrl: string | null;
  /** 마지막 입장 처리자 이름 */
  checkedInByName?: string | null;
}
