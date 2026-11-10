import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { EVENT_STATUSES, NOTIFICATION_STATUSES, STAFF_ROLES } from "@/lib/constants";

/**
 * D1 (SQLite) 스키마.
 * - 시각은 ISO 8601 UTC 문자열로 저장하고, KST 날짜는 `datetime(col, '+9 hours')` 로 뽑는다.
 * - enum 은 text, boolean 은 integer 0/1 로 저장한다.
 */

const isoNow = () => new Date().toISOString();

export const events = sqliteTable("events", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  description: text("description"),
  startAt: text("start_at"),
  endAt: text("end_at"),
  status: text("status", { enum: EVENT_STATUSES }).notNull().default("DRAFT"),
  createdAt: text("created_at").notNull().$defaultFn(isoNow),
  updatedAt: text("updated_at").notNull().$defaultFn(isoNow).$onUpdateFn(isoNow),
}, (t) => [uniqueIndex("events_slug_idx").on(t.slug)]);

/**
 * 행사별 배포 채널(대학)과 선착순 정원.
 * capacity 와 issued_count 를 같은 행에 두어 조건부 UPDATE 한 번으로 정원을 원자적으로 확보한다.
 * - code: 내부 슬러그 (집계, CSV)
 * - link_code: 배포 URL 에 노출되는 코드. 학교를 유추할 수 없어야 한다.
 */
export const eventSchools = sqliteTable(
  "event_schools",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    code: text("code").notNull(),
    linkCode: text("link_code").notNull(),
    name: text("name").notNull(),
    capacity: integer("capacity").notNull().default(250),
    issuedCount: integer("issued_count").notNull().default(0),
    /** 모집 마감 시각 (ISO 8601 UTC, 미만). null 이면 기한 없음. */
    endAt: text("end_at"),
    sortOrder: integer("sort_order").notNull().default(0),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().$defaultFn(isoNow),
    updatedAt: text("updated_at").notNull().$defaultFn(isoNow).$onUpdateFn(isoNow),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.code] }),
    uniqueIndex("event_schools_link_code_idx").on(t.linkCode),
  ],
);

export const questions = sqliteTable(
  "questions",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    question: text("question").notNull(),
    /** 4지선다: { A, B, C, D } */
    options: text("options", { mode: "json" }).notNull().$type<Record<string, string>>(),
    sortOrder: integer("sort_order").notNull().default(0),
    required: integer("required", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().$defaultFn(isoNow),
  },
  (t) => [index("questions_event_id_idx").on(t.eventId)],
);

export const participants = sqliteTable(
  "participants",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    /** 유입 대학 (event_schools.code). 집계 대상이라 평문으로 저장한다. */
    schoolCode: text("school_code"),
    /** AES-256-GCM 암호문 */
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    /** 전화번호 블라인드 인덱스 (중복 등록 차단) */
    phoneLookupHash: text("phone_lookup_hash").notNull(),
    privacyAgreed: integer("privacy_agreed", { mode: "boolean" }).notNull(),
    marketingAgreed: integer("marketing_agreed", { mode: "boolean" }).notNull().default(false),
    qrTokenHash: text("qr_token_hash").notNull(),
    qrToken: text("qr_token"),
    qrImageUrl: text("qr_image_url"),
    notificationStatus: text("notification_status", { enum: NOTIFICATION_STATUSES })
      .notNull()
      .default("PENDING"),
    checkedInAt: text("checked_in_at"),
    createdAt: text("created_at").notNull().$defaultFn(isoNow),
  },
  (t) => [
    index("participants_event_id_idx").on(t.eventId),
    index("participants_created_at_idx").on(t.createdAt),
    index("participants_event_school_idx").on(t.eventId, t.schoolCode),
    uniqueIndex("participants_qr_token_hash_idx").on(t.qrTokenHash),
    uniqueIndex("participants_event_phone_lookup_idx").on(t.eventId, t.phoneLookupHash),
  ],
);

export const answers = sqliteTable(
  "answers",
  {
    id: text("id").primaryKey(),
    participantId: text("participant_id")
      .notNull()
      .references(() => participants.id),
    questionId: text("question_id").notNull(),
    answer: text("answer").notNull(),
    createdAt: text("created_at").notNull().$defaultFn(isoNow),
  },
  (t) => [
    index("answers_participant_id_idx").on(t.participantId),
    index("answers_question_id_idx").on(t.questionId),
  ],
);

export const staff = sqliteTable("staff", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  username: text("username").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: STAFF_ROLES }).notNull(),
  createdAt: text("created_at").notNull().$defaultFn(isoNow),
}, (t) => [uniqueIndex("staff_username_idx").on(t.username)]);

export const eventStaff = sqliteTable(
  "event_staff",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    staffId: text("staff_id")
      .notNull()
      .references(() => staff.id),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.staffId] })],
);

export const checkIns = sqliteTable(
  "check_ins",
  {
    id: text("id").primaryKey(),
    participantId: text("participant_id")
      .notNull()
      .references(() => participants.id),
    staffId: text("staff_id")
      .notNull()
      .references(() => staff.id),
    checkedInAt: text("checked_in_at").notNull().$defaultFn(isoNow),
  },
  (t) => [
    index("check_ins_participant_id_idx").on(t.participantId),
    index("check_ins_staff_id_idx").on(t.staffId),
    index("check_ins_checked_in_at_idx").on(t.checkedInAt),
  ],
);

/** 공개 설문 익명 응답. 참여마다 한 행씩 쌓으며, 일자·시간을 KST 로 나눠 저장한다. */
export const publicSurveyResponses = sqliteTable(
  "public_survey_responses",
  {
    idx: integer("idx").primaryKey({ autoIncrement: true }),
    q1: text("q1").notNull(),
    q2: text("q2").notNull(),
    q3: text("q3").notNull(),
    q4: text("q4").notNull(),
    q5: text("q5").notNull(),
    /** 추천 루틴명 (RESULT_NAMES) */
    result: text("result").notNull(),
    /** KST YYYY-MM-DD */
    surveyDate: text("survey_date").notNull(),
    /** KST HH:mm:ss */
    surveyTime: text("survey_time").notNull(),
  },
  (t) => [index("public_survey_responses_date_idx").on(t.surveyDate)],
);

export const schema = {
  events,
  eventSchools,
  questions,
  participants,
  answers,
  staff,
  eventStaff,
  checkIns,
  publicSurveyResponses,
};
