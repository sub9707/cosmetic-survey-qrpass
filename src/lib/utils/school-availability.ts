import type { EventPeriodState } from "@/lib/utils/event-period";

/**
 * 배포 채널(대학) 하나의 참여 가능 상태.
 * - OPEN          참여 가능
 * - CLOSED_PERIOD 기간 종료(또는 아직 시작 전)
 * - FULL          선착순 정원 소진
 */
export type SchoolAvailability = "OPEN" | "CLOSED_PERIOD" | "FULL";

export interface SchoolAvailabilityInput {
  /** 행사 전체 기간 상태. 지정하지 않으면 제한 없음으로 본다. */
  eventPeriodState?: EventPeriodState;
  /** 이 채널의 모집 마감 시각 (ISO 8601 UTC, 경계는 미만). null 이면 기한 없음. */
  endAt: string | null;
  capacity: number;
  issuedCount: number;
}

/**
 * 기간과 정원을 함께 보고 상태 하나를 정한다.
 *
 * **기간이 정원보다 우선한다** — 마감일이 지났으면 정원이 남았든 다 찼든
 * "종료" 하나만 보여준다. 기간이 남았는데 정원만 찬 경우에만 FULL 이다.
 * 화면 세 곳(랜딩/설문/등록)과 서버 검증이 모두 이 함수 하나를 쓴다.
 */
export function schoolAvailability(
  input: SchoolAvailabilityInput,
  now: Date = new Date(),
): SchoolAvailability {
  // 1순위: 행사 전체 기간 (관리자가 행사 자체를 닫은 경우)
  if (input.eventPeriodState && input.eventPeriodState !== "OPEN") return "CLOSED_PERIOD";

  // 2순위: 채널별 마감일
  if (input.endAt) {
    const end = Date.parse(input.endAt);
    // 파싱 불가능한 값은 제한 없음으로 취급한다 (실수로 채널을 잠가버리지 않도록).
    if (!Number.isNaN(end) && now.getTime() >= end) return "CLOSED_PERIOD";
  }

  // 3순위: 선착순 정원
  if (input.issuedCount >= input.capacity) return "FULL";

  return "OPEN";
}
