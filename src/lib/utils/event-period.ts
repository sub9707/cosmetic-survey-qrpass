/** 행사 공개 기간 상태. 기간이 설정돼 있지 않으면 항상 OPEN(상시)로 본다. */
export type EventPeriodState = "OPEN" | "BEFORE" | "AFTER";

export interface EventPeriod {
  /** ISO 8601 UTC. null 이면 시작 제한 없음 */
  startAt: string | null;
  /** ISO 8601 UTC. null 이면 종료 제한 없음 */
  endAt: string | null;
}

/**
 * 지금이 행사 공개 기간 안인지 판정한다.
 * 경계는 시작 시각 이상(>=), 종료 시각 미만(<) — 종료 시각 "정각에 닫힌다"가 직관적이다.
 */
export function eventPeriodState(period: EventPeriod, now: Date = new Date()): EventPeriodState {
  const t = now.getTime();
  if (period.startAt) {
    const start = Date.parse(period.startAt);
    // 파싱 불가능한 값은 제한이 없는 것으로 취급한다 (행사를 잠가버리지 않기 위해).
    if (!Number.isNaN(start) && t < start) return "BEFORE";
  }
  if (period.endAt) {
    const end = Date.parse(period.endAt);
    if (!Number.isNaN(end) && t >= end) return "AFTER";
  }
  return "OPEN";
}

/** ISO(UTC) → `<input type="datetime-local">` 이 요구하는 KST 기준 "YYYY-MM-DDTHH:mm". */
export function isoToKstInput(iso: string | null): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  // +9시간 한 뒤 UTC 필드를 읽으면 KST 벽시계 값이 된다.
  return new Date(ms + 9 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

/** `<input type="datetime-local">` 의 KST 벽시계 값 → ISO(UTC). 빈 값은 null(제한 없음). */
export function kstInputToIso(value: string): string | null {
  if (!value) return null;
  const ms = Date.parse(`${value}:00+09:00`);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** 관리자 화면 표시용 KST 문자열. 값이 없으면 대시. */
export function formatKst(iso: string | null): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  return new Date(ms).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/**
 * 마감 시각(배타적 경계)을 "마지막으로 참여 가능한 날"로 표시한다.
 *
 * 9/29 까지 모집이면 end 는 9/30 00:00 KST 로 저장된다 — 그대로 보여주면
 * "9월 30일 마감"으로 읽혀 하루가 어긋난다. 1ms 를 빼서 9/29 로 되돌린다.
 */
export function formatKstDeadlineDay(iso: string | null): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  return new Date(ms - 1).toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
  });
}

/**
 * 마감 시각(ISO, 배타적 경계) → `<input type="date">` 용 "마지막 참여 가능일"(KST, YYYY-MM-DD).
 *
 * 저장값은 "10/4 00:00 KST 부터 닫힘"이지만 운영자가 생각하는 건 "10/3까지"다.
 * 그 간극을 화면 앞단에서 없애기 위해 1ms 를 빼서 날짜로 되돌린다.
 */
export function isoToKstDeadlineDate(iso: string | null): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  return new Date(ms - 1 + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * "마지막 참여 가능일"(KST, YYYY-MM-DD) → 마감 시각 ISO(UTC).
 * 그 날 23:59:59 까지 받으므로 다음 날 00:00 KST 를 경계로 저장한다.
 * 빈 값은 null(기한 없음).
 */
export function kstDeadlineDateToIso(date: string): string | null {
  if (!date) return null;
  const ms = Date.parse(`${date}T00:00:00+09:00`);
  if (Number.isNaN(ms)) return null;
  return new Date(ms + 24 * 60 * 60 * 1000).toISOString();
}
