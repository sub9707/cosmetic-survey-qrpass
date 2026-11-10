/** 설문 문항당 선택지 개수 */
export const SURVEY_CHOICE_COUNT = 4;

export const CHOICE_LABELS = ["A", "B", "C", "D"] as const;
export type ChoiceLabel = (typeof CHOICE_LABELS)[number];

export const USER_ROLES = ["CUSTOMER", "STAFF", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** 로그인 계정을 가질 수 있는 역할 */
export const STAFF_ROLES = ["STAFF", "ADMIN"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const EVENT_STATUSES = ["DRAFT", "ACTIVE", "CLOSED", "ARCHIVED"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const CHECK_IN_STATUSES = [
  "CHECKED_IN",
  "ALREADY_CHECKED_IN",
  "INVALID_QR",
  "WRONG_EVENT",
  "UNAUTHORIZED",
  "SERVER_ERROR",
] as const;
export type CheckInStatus = (typeof CHECK_IN_STATUSES)[number];

export const NOTIFICATION_STATUSES = ["PENDING", "SENT", "FAILED"] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const STAFF_SESSION_COOKIE = "staff_session";
export const STAFF_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12시간

export const ROUTES = {
  // 고객 경로에는 대학을 유추할 수 없는 배포 링크 코드(event_schools.link_code)를 쓴다.
  event: (slug: string) => `/event/${slug}`,
  eventSchool: (slug: string, linkCode: string) => `/event/${slug}/u/${linkCode}`,
  eventSurvey: (slug: string, linkCode: string) => `/event/${slug}/u/${linkCode}/survey`,
  eventComplete: (slug: string, linkCode: string) => `/event/${slug}/u/${linkCode}/complete`,
  eventPass: (slug: string, participantId: string) => `/event/${slug}/pass/${participantId}`,
  staffLogin: "/staff/login",
  staffEvent: (eventId: string) => `/staff/${eventId}`,
  staffEventCheckIns: (eventId: string) => `/staff/${eventId}/check-ins`,
  staffEventScan: (eventId: string) => `/staff/${eventId}/scan`,
  adminLogin: "/admin/login",
  admin: "/admin",
  adminEvent: (eventId: string) => `/admin/${eventId}`,
  adminEventDaily: (eventId: string) => `/admin/${eventId}/daily`,
  adminEventParticipants: (eventId: string) => `/admin/${eventId}/participants`,
  adminEventCheckIns: (eventId: string) => `/admin/${eventId}/check-ins`,
  adminEventScan: (eventId: string) => `/admin/${eventId}/scan`,
  adminEventSettings: (eventId: string) => `/admin/${eventId}/settings`,
} as const;
