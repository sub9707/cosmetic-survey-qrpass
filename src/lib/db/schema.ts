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
 * Cloudflare D1 (SQLite) 스키마. 구 MySQL 스키마(schema.mysql.ts)의 SQLite 이식본.
 * - 모든 시각 컬럼은 ISO 8601 UTC 문자열(text)로 저장 — 앱이 `new Date().toISOString()` 으로 쓰고
 *   `strftime('%Y-%m-%d', datetime(col, '+9 hours'))` 로 KST 날짜를 뽑는다.
 * - enum 은 SQLite에 없으므로 text + drizzle `{ enum }` 힌트(+ CHECK).
 * - boolean 은 integer 0/1.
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
 * 행사별 배포 채널(대학 커뮤니티) + 선착순 정원.
 *
 * 정원 한도(capacity)와 발급 카운터(issued_count)를 같은 행에 두는 것이 핵심이다.
 * 그래야 참가자 등록이 `UPDATE ... WHERE issued_count < capacity` 조건부 UPDATE **한 번**으로
 * 정원을 원자적으로 확보할 수 있다 (D1은 쓰기를 직렬화한다).
 *
 * 식별자가 두 개인 이유:
 * - code      : 내부 슬러그(dongduk 등). participants.school_code / 통계 GROUP BY / CSV 에 쓴다.
 * - link_code : 배포 URL(/event/:slug/u/:linkCode)에 노출되는 불투명 코드. 학교를 유추할 수
 *               없어야 하며, 유출되면 이 값만 바꿔 기존 링크를 무효화한다.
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
    /**
     * 이 채널의 모집 마감 시각 (ISO 8601 UTC, 경계는 미만). null 이면 기한 제한 없음.
     * 학교마다 행사일이 달라 행사 전체 기간(events.start_at/end_at)과 별개로 둔다.
     */
    endAt: text("end_at"),
    sortOrder: integer("sort_order").notNull().default(0),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().$defaultFn(isoNow),
    updatedAt: text("updated_at").notNull().$defaultFn(isoNow).$onUpdateFn(isoNow),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.code] }),
    // 전역 유니크 — 링크 코드만으로 바로 찾을 수 있어야 한다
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
    /**
     * 유입 대학 (event_schools.code). 링크에서 파생된 채널 값이라 PII가 아니며,
     * SQL GROUP BY 집계 대상이므로 반드시 평문으로 저장한다.
     * 컬럼은 nullable — SQLite ALTER 제약(기존 행) 때문이고, 앱 단에서는 필수다.
     */
    schoolCode: text("school_code"),
    /** AES-256-GCM 암호문 (src/lib/security/pii.ts). 평문 저장 금지. */
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    /** 전화번호 HMAC 블라인드 인덱스 — 같은 행사 중복등록 차단용 */
    phoneLookupHash: text("phone_lookup_hash").notNull(),
    privacyAgreed: integer("privacy_agreed", { mode: "boolean" }).notNull(),
    marketingAgreed: integer("marketing_agreed", { mode: "boolean" }).notNull().default(false),
    /** 스캔 조회용 단방향 해시 */
    qrTokenHash: text("qr_token_hash").notNull(),
    /** QR 원문 토큰 — 업로드 실패 시 재생성용 (D1 이후엔 저장만) */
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
    // 같은 행사에 같은 번호로 중복 등록 방지 (동시요청 레이스까지 DB 제약으로 차단)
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

/**
 * 공개 설문(/public-survey) 익명 응답. 참가자·행사와 연결하지 않고 한 번 참여할 때마다 한 행씩 쌓는다
 * (중복 제한 없음). 조회 편의를 위해 일자·시간을 KST 로 나눠 저장한다.
 */
export const publicSurveyResponses = sqliteTable(
  "public_survey_responses",
  {
    idx: integer("idx").primaryKey({ autoIncrement: true }),
    /** 문항별 선택지 라벨 (A~D) */
    q1: text("q1").notNull(),
    q2: text("q2").notNull(),
    q3: text("q3").notNull(),
    q4: text("q4").notNull(),
    q5: text("q5").notNull(),
    /** 추천 루틴명 = 결과 화면 헤드라인 (예: "집중 화잘먹 콜라겐 루틴!", src/lib/public-survey/result.ts RESULT_NAMES) */
    result: text("result").notNull(),
    /** KST YYYY-MM-DD */
    surveyDate: text("survey_date").notNull(),
    /** KST HH:mm:ss */
    surveyTime: text("survey_time").notNull(),
  },
  (t) => [index("public_survey_responses_date_idx").on(t.surveyDate)],
);

/**
 * 키오스크(외부 장비) 설문 응답. 앱이 쓰지 않고 장비 데이터를 들여온 것이다.
 * 현장 설문 통계에서 공개 설문 응답과 합산한다 (school_code → 행사일).
 */
export const kioskResponses = sqliteTable(
  "kiosk_responses",
  {
    idx: integer("idx").primaryKey({ autoIncrement: true }),
    /** event_schools.code */
    schoolCode: text("school_code").notNull(),
    q1: text("q1").notNull(),
    q2: text("q2").notNull(),
    q3: text("q3").notNull(),
    q4: text("q4").notNull(),
    q5: text("q5").notNull(),
    result: text("result").notNull(),
    /** KST YYYY-MM-DD */
    surveyDate: text("survey_date").notNull(),
    /** KST HH:mm:ss */
    surveyTime: text("survey_time").notNull(),
  },
  (t) => [index("kiosk_responses_school_idx").on(t.schoolCode)],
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
  kioskResponses,
};
