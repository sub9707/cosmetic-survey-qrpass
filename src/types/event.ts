import type { ChoiceLabel, EventStatus } from "@/lib/constants";
import type { EventPeriodState } from "@/lib/utils/event-period";
import type { SchoolAvailability } from "@/lib/utils/school-availability";

/** 이벤트별 커스텀 테마. 지정하지 않으면 기본(핑크) 테마 사용 */
export interface EventTheme {
  primary: string;
  primaryForeground: string;
  primarySoft: string;
}

/**
 * 선택지에서 굵게 강조할 줄.
 * first(기본) — 라벨이 붙는 첫 줄을 강조하고 아래 설명은 일반 굵기.
 * last        — 첫 줄은 설명, 마지막 줄(제품명 등)을 강조. (Q5 제품 문항)
 */
export type ChoiceEmphasis = "first" | "last";

export interface EventSurveyQuestion {
  id: string;
  order: number;
  question: string;
  choices: Record<ChoiceLabel, string>;
  /** 지정하지 않으면 "first" */
  choiceEmphasis?: ChoiceEmphasis;
}

/** 랜딩/결과/동의 화면에 쓰이는 행사별 문구. 지정하지 않으면 기본 문구를 쓴다. */
export interface EventCopy {
  /** 랜딩 화면 로고 아래 띠 배너(= 설문 시작 CTA)에 들어가는 한 줄 */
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
  /** 서버가 계산해 내려주는 현재 기간 상태. 클라이언트는 이 값만 보고 화면을 고른다. */
  periodState?: EventPeriodState;
  theme?: EventTheme;
  copy?: Partial<EventCopy>;
  /** 텍스트 대신 쓸 로고 이미지. 지정하지 않으면 name을 텍스트로 렌더링한다. */
  logo?: { src: string; width: number; height: number };
  /** 랜딩 화면 하단을 채우는 모델 컷(배경 투명 PNG). 없으면 그 자리를 비운다. */
  hero?: { src: string; width: number; height: number };
}

export interface EventDetail extends EventSummary {
  questions: EventSurveyQuestion[];
}

/**
 * 공개 API(`GET /api/events/:slug/u/:linkCode`)가 링크 코드 하나에 대해 돌려주는 정원 현황.
 * 내부 슬러그(event_schools.code)는 절대 포함하지 않는다 — URL/응답에서 학교를 유추할 수 없어야 한다.
 */
export interface SchoolCapacity {
  /** 화면에 표시할 학교명 (URL에는 드러나지 않지만 화면에는 보여준다) */
  name: string;
  limit: number;
  count: number;
  remaining: number;
  isFull: boolean;
  /** 이 채널의 모집 마감 시각 (ISO 8601 UTC). null 이면 기한 없음. */
  endAt: string | null;
  /**
   * 서버가 기간·정원을 함께 판정한 결과. 화면은 이 값 하나로 분기한다
   * (기간이 정원보다 우선 — schoolAvailability 참고).
   */
  availability: SchoolAvailability;
}
