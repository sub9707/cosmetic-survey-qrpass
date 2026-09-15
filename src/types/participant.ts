import type { ChoiceLabel, NotificationStatus } from "@/lib/constants";

export interface ParticipantAnswer {
  questionId: string;
  choice: ChoiceLabel;
}

export interface ParticipantInput {
  eventId: string;
  /** 유입 대학 내부 슬러그. worker가 linkCode를 해석해 채운다. */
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
  /** QR에 담기는 원문 토큰 (업로드 실패 시 QR 재생성용) */
  qrToken: string;
  /** 미디어 서버에 업로드된 실제 QR 이미지 URL (업로드 전/실패 시 null) */
  qrImageUrl: string | null;
  notificationStatus: NotificationStatus;
  checkedInAt: string | null;
  createdAt: string;
}

/** 관리자 날짜별 목록 화면에 쓰이는 요약 정보 */
export interface AdminParticipantSummary {
  id: string;
  /** 유입 대학 내부 슬러그. 컬럼 추가 이전 행은 null. */
  schoolCode: string | null;
  name: string;
  phone: string;
  notificationStatus: NotificationStatus;
  checkedInAt: string | null;
  createdAt: string;
  qrImageUrl: string | null;
  /** 마지막으로 입장 처리한 스태프/관리자 이름 (미입장이거나 기록 없으면 null) */
  checkedInByName?: string | null;
}
