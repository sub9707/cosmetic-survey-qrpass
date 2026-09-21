import { z } from "zod";

/** ISO 8601 문자열이거나 null("제한 없음"). 빈 문자열도 null 로 받아준다. */
const isoOrNull = z
  .union([z.string(), z.null()])
  .transform((v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null))
  .refine((v) => v === null || !Number.isNaN(Date.parse(v)), "날짜 형식이 올바르지 않습니다.")
  .transform((v) => (v === null ? null : new Date(v).toISOString()));

/** 관리자 행사 기간 설정 (PATCH /api/admin/events/:eventId/period) */
export const eventPeriodSchema = z
  .object({ startAt: isoOrNull, endAt: isoOrNull })
  .refine(
    (v) => !v.startAt || !v.endAt || Date.parse(v.startAt) < Date.parse(v.endAt),
    { message: "종료 시각은 시작 시각보다 뒤여야 합니다.", path: ["endAt"] },
  );

export type EventPeriodInput = z.infer<typeof eventPeriodSchema>;

/** 관리자 대학별 설정 (PATCH /api/admin/events/:eventId/schools/:code) */
export const schoolSettingsSchema = z.object({
  endAt: isoOrNull,
  capacity: z.number().int().min(0).max(1_000_000),
});

export type SchoolSettingsInput = z.infer<typeof schoolSettingsSchema>;
