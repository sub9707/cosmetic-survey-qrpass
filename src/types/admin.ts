import type { ChoiceLabel, NotificationStatus } from "@/lib/constants";

/** 관리자 통계 화면 상단 요약 지표 */
export interface AdminEventStats {
  /** 누적 참여자 수 (전체 기간) */
  totalParticipants: number;
  /** 누적 입장 완료 수 */
  totalCheckedIn: number;
  /** 오늘(KST) 등록한 참여자 수 */
  todayParticipants: number;
  /** 오늘(KST) 등록자 중 입장 완료 수 */
  todayCheckedIn: number;
  /** 마케팅 수신 동의자 수 */
  marketingAgreed: number;
  /** 알림톡 발송 상태별 집계 */
  notification: Record<NotificationStatus, number>;
}

/** 문항별 선택지 응답 분포 */
export interface AdminQuestionStat {
  questionId: string;
  order: number;
  question: string;
  /** 이 문항에 응답한 총 건수 */
  total: number;
  choices: { label: ChoiceLabel; text: string; count: number }[];
}

/** 일자별(KST 등록일 기준) 참여/입장 인원 */
export interface AdminDailyStat {
  /** YYYY-MM-DD (KST) */
  date: string;
  /** 그 날 등록한 참여자 수 */
  registered: number;
  /** 그 중 입장 완료한 수 */
  checkedIn: number;
}

/** 대학(배포 채널)별 발급/입장 현황 — 관리자 전용 (linkCode 포함) */
export interface AdminSchoolStat {
  /** 내부 슬러그 (필터/CSV 키) */
  code: string;
  /** 배포 URL에 쓰이는 불투명 코드. 관리자 화면에서 링크를 조립할 때만 쓴다. */
  linkCode: string;
  name: string;
  capacity: number;
  /** 실제 participants 행 수 */
  registered: number;
  /** capacity - issued_count (예약 카운터 기준 잔여) */
  remaining: number;
  checkedIn: number;
  active: boolean;
  /** 모집 마감 시각 (ISO 8601 UTC). null 이면 기한 없음. */
  endAt: string | null;
}

/** 공개 설문(/public-survey) 일자별(KST 응답일 기준) 응답 인원 */
export interface AdminPublicSurveyDailyStat {
  /** YYYY-MM-DD (KST) */
  date: string;
  count: number;
}
