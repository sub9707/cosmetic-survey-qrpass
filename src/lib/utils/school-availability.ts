import type { EventPeriodState } from "@/lib/utils/event-period";

/** 대학 채널의 참여 가능 상태. CLOSED_PERIOD 는 기간 종료 또는 시작 전. */
export type SchoolAvailability = "OPEN" | "CLOSED_PERIOD" | "FULL";

export interface SchoolAvailabilityInput {
  /** 행사 전체 기간 상태. 지정하지 않으면 제한 없음으로 본다. */
  eventPeriodState?: EventPeriodState;
  /** 이 채널의 모집 마감 시각 (ISO 8601 UTC, 경계는 미만). null 이면 기한 없음. */
  endAt: string | null;
  capacity: number;
  issuedCount: number;
}

/** 기간과 정원으로 참여 가능 상태를 정한다. 기간이 정원보다 우선한다. */
export function schoolAvailability(
  input: SchoolAvailabilityInput,
  now: Date = new Date(),
): SchoolAvailability {
  // 1. 행사 전체 기간
  if (input.eventPeriodState && input.eventPeriodState !== "OPEN") return "CLOSED_PERIOD";

  // 2. 채널별 마감일
  if (input.endAt) {
    const end = Date.parse(input.endAt);
    // 파싱할 수 없는 값은 제한 없음으로 취급한다.
    if (!Number.isNaN(end) && now.getTime() >= end) return "CLOSED_PERIOD";
  }

  // 3. 선착순 정원
  if (input.issuedCount >= input.capacity) return "FULL";

  return "OPEN";
}
