import type { ChoiceLabel, EventStatus } from "@/lib/constants";
import type { EventPeriodState } from "@/lib/utils/event-period";
import type { SchoolAvailability } from "@/lib/utils/school-availability";

/** 행사별 테마. 없으면 기본 테마 */
export interface EventTheme {
  primary: string;
  primaryForeground: string;
  primarySoft: string;
}

/** 선택지에서 강조할 줄. first: 첫 줄(기본), last: 마지막 줄 */
export type ChoiceEmphasis = "first" | "last";

export interface EventSurveyQuestion {
  id: string;
  order: number;
  question: string;
  choices: Record<ChoiceLabel, string>;
  choiceEmphasis?: ChoiceEmphasis;
}

/** 랜딩/결과/동의 화면의 행사별 문구 */
export interface EventCopy {
  /** 랜딩 화면의 설문 시작 배너 문구 */
  landingCta: string;
  resultHeadline: string;
  resultSubline: string;
  privacyConsentLabel: string;
  marketingConsentLabel: string;
}

export interface EventSummary {
  id: string;
  slug: string;
  name: string;
  status: EventStatus;
  /** 공개 시작 시각 (ISO 8601 UTC). null 이면 시작 제한 없음 */
  startAt?: string | null;
  /** 공개 종료 시각 (ISO 8601 UTC). null 이면 종료 제한 없음 */
  endAt?: string | null;
  /** 서버가 계산한 현재 기간 상태 */
  periodState?: EventPeriodState;
  theme?: EventTheme;
  copy?: Partial<EventCopy>;
  /** 없으면 name 을 텍스트로 표시한다. */
  logo?: { src: string; width: number; height: number };
  /** 랜딩 화면 하단 모델 컷 (투명 PNG) */
  hero?: { src: string; width: number; height: number };
}

export interface EventDetail extends EventSummary {
  questions: EventSurveyQuestion[];
}

/** 배포 링크 코드로 조회한 대학 정원 현황. 내부 슬러그는 포함하지 않는다. */
export interface SchoolCapacity {
  name: string;
  limit: number;
  count: number;
  remaining: number;
  isFull: boolean;
  /** 이 채널의 모집 마감 시각 (ISO 8601 UTC). null 이면 기한 없음. */
  endAt: string | null;
  /** 서버가 기간·정원으로 판정한 참여 가능 상태 */
  availability: SchoolAvailability;
}
