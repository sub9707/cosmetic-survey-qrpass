/** 런타임 타임존과 무관한 KST 기준 오늘 날짜 (YYYY-MM-DD). en-CA 로케일이 이 형식을 쓴다. */
export function todayDateString(timeZone = "Asia/Seoul"): string {
  return new Date().toLocaleDateString("en-CA", { timeZone });
}
