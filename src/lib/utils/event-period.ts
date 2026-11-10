/** 행사 공개 기간 상태. 기간이 설정돼 있지 않으면 항상 OPEN(상시)로 본다. */
export type EventPeriodState = "OPEN" | "BEFORE" | "AFTER";

export interface EventPeriod {
  /** ISO 8601 UTC. null 이면 시작 제한 없음 */
  startAt: string | null;
  /** ISO 8601 UTC. null 이면 종료 제한 없음 */
  endAt: string | null;
}

/** 공개 기간 판정. 시작 시각 이상, 종료 시각 미만이면 OPEN. */
export function eventPeriodState(period: EventPeriod, now: Date = new Date()): EventPeriodState {
  const t = now.getTime();
  if (period.startAt) {
    const start = Date.parse(period.startAt);
    // 파싱할 수 없는 값은 제한 없음으로 취급한다.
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

/** 관리자 화면 표시용 KST 문자열 */
export function formatKst(iso: string | null, locale = "ko-KR"): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  return new Date(ms).toLocaleString(locale, {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/**
 * 고객 안내용 마감 날짜. 종료 경계가 배타적이므로 1ms 를 빼고 읽는다
 * (9/30 00:00 마감은 "9월 29일 마감"으로 표시).
 */
export function formatKstDeadlineDay(iso: string | null, locale = "ko-KR"): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  return new Date(ms - 1).toLocaleDateString(locale, {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
  });
}
