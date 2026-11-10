import type { Context } from "hono";
import { Hono } from "hono";
import { count, desc, inArray } from "drizzle-orm";
import { CHOICE_LABELS } from "@/lib/constants";
import { EVENT } from "@/lib/data/event";
import { getDb } from "@/lib/db/client";
import { getRepositories } from "@/lib/db/provider";
import { publicSurveyResponses } from "@/lib/db/schema";
import { KO_CONTENT } from "@/lib/public-survey/content/ko";
import { customerNoFromId } from "@/lib/utils/customer-no";
import { todayDateString } from "@/lib/utils/date";
import { eventPeriodState } from "@/lib/utils/event-period";
import { eventPeriodSchema, schoolSettingsSchema } from "@/lib/validation/event";
import { adminParticipantUpdateSchema } from "@/lib/validation/participant";
import type { AdminPublicSurveyDailyStat, AdminQuestionStat } from "@/types/admin";
import type { EventSummary } from "@/types/event";
import type { StaffSession } from "@/types/staff";
import {
  SURVEY_DISTRIBUTION_XLSX_BASE64,
  SURVEY_DISTRIBUTION_XLSX_NAME,
} from "../assets/survey-distribution-xlsx";
import type { Env } from "../env";
import { getStaffSession } from "../session";

export const adminRoutes = new Hono<{ Bindings: Env }>();

type Ctx = Context<{ Bindings: Env }>;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SCHOOL_RE = /^[a-z0-9-]{1,32}$/;

/** ?school= 필터. 없거나 "all" 이면 undefined(행사 전체)를 돌려준다. */
function schoolQuery(c: Ctx): string | undefined {
  const raw = c.req.query("school");
  if (!raw || raw === "all" || !SCHOOL_RE.test(raw)) return undefined;
  return raw;
}

/** ISO(UTC) -> KST "YYYY-MM-DD HH:mm" */
function kstDateTime(iso: string): string {
  return new Date(Date.parse(iso) + 9 * 60 * 60 * 1000).toISOString().slice(0, 16).replace("T", " ");
}

function rateOf(part: number, total: number): string {
  return total > 0 ? `${((part / total) * 100).toFixed(1)}%` : "0.0%";
}

/** 쉼표·따옴표·줄바꿈이 든 값을 엑셀이 한 칸으로 읽도록 감싼다. */
function cell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  const needsQuote =
    s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r");
  return needsQuote ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 엑셀에서 한글이 깨지지 않도록 BOM + CRLF 로 내려준다. */
function csvResponse(c: Ctx, filename: string, header: string, rows: string[]) {
  const bom = String.fromCharCode(0xfeff);
  const csv = `${bom}${header}\r\n${rows.join("\r\n")}\r\n`;
  return c.body(csv, 200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
  });
}

async function requireAdmin(c: Ctx): Promise<StaffSession | Response> {
  const session = await getStaffSession(c);
  if (!session) return c.json({ success: false, status: "UNAUTHORIZED" }, 401);
  if (session.role !== "ADMIN") return c.json({ success: false, status: "FORBIDDEN" }, 403);
  return session;
}

async function requireAssignedEvent(
  c: Ctx,
  eventId: string,
): Promise<{ session: StaffSession; event: EventSummary } | Response> {
  const session = await requireAdmin(c);
  if (session instanceof Response) return session;
  const { staff } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const events = await staff.listAssignedEvents(session.staffId);
  const event = events.find((e) => e.id === eventId);
  if (!event) return c.json({ success: false, status: "NOT_FOUND" }, 404);
  return { session, event };
}

adminRoutes.get("/events", async (c) => {
  const session = await requireAdmin(c);
  if (session instanceof Response) return session;
  const { staff } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  return c.json(await staff.listAssignedEvents(session.staffId));
});

/** 행사 공개 기간. 값이 비어 있으면 그 방향으로는 제한이 없다. */
adminRoutes.get("/events/:eventId/period", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;

  const { events } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const row = await events.findById(g.event.id);
  if (!row) return c.json({ success: false, status: "NOT_FOUND" }, 404);

  return c.json({
    success: true,
    startAt: row.startAt,
    endAt: row.endAt,
    periodState: eventPeriodState({ startAt: row.startAt, endAt: row.endAt }),
  });
});

adminRoutes.patch("/events/:eventId/period", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;

  const parsed = eventPeriodSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ success: false, status: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const { events } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  await events.updatePeriod(g.event.id, parsed.data);

  return c.json({
    success: true,
    startAt: parsed.data.startAt,
    endAt: parsed.data.endAt,
    periodState: eventPeriodState(parsed.data),
  });
});

adminRoutes.get("/events/:eventId/participants", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const raw = c.req.query("date");
  const date = raw && DATE_RE.test(raw) ? raw : todayDateString();
  const school = schoolQuery(c);
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const list = await participants.listByEventAndDate(g.event.id, date, school);
  return c.json({ event: g.event, date, school: school ?? null, participants: list });
});

const PAGE_SIZE_DEFAULT = 20;
const PAGE_SIZE_MAX = 100;

/** 대학별(또는 전체) 참여자 명단. 등록일과 무관하게 페이지 단위로 조회한다. */
adminRoutes.get("/events/:eventId/participants/paged", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const page = Math.max(1, Number.parseInt(c.req.query("page") ?? "", 10) || 1);
  const pageSize = Math.min(
    PAGE_SIZE_MAX,
    Math.max(1, Number.parseInt(c.req.query("pageSize") ?? "", 10) || PAGE_SIZE_DEFAULT),
  );
  const school = schoolQuery(c);
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const result = await participants.listPaged(g.event.id, page, pageSize, school);
  return c.json({
    page,
    pageSize,
    total: result.total,
    checkedIn: result.checkedIn,
    participants: result.participants,
  });
});

/** 행사 전체에서 이름·전화번호(부분 일치) 또는 고객번호로 검색한다. */
adminRoutes.get("/events/:eventId/search", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;

  // 성("김") 한 글자 검색을 허용한다.
  const q = (c.req.query("q") ?? "").trim();
  if (!q) return c.json({ query: q, participants: [] });

  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  return c.json({ query: q, participants: await participants.searchParticipants(g.event.id, q) });
});

/** 대학별 발급 현황. 배포 링크 코드가 포함되므로 관리자 전용이다. */
adminRoutes.get("/events/:eventId/schools", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  return c.json({ schools: await participants.getSchoolStats(g.event.id) });
});

/** 대학별 모집 마감일/정원 수정. */
adminRoutes.patch("/events/:eventId/schools/:code", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;

  const code = c.req.param("code");
  if (!SCHOOL_RE.test(code)) return c.json({ success: false, status: "INVALID_INPUT" }, 400);

  const parsed = schoolSettingsSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ success: false, status: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const result = await participants.updateSchoolSettings(g.event.id, code, parsed.data);
  if (result.status === "NOT_FOUND") return c.json({ success: false, ...result }, 404);

  return c.json({ success: true, schools: await participants.getSchoolStats(g.event.id) });
});

adminRoutes.get("/events/:eventId/stats", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;

  const school = schoolQuery(c);
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  // 요약/문항 분포는 선택된 대학 기준, 대학별 현황은 항상 행사 전체 기준이다.
  const [stats, answerCounts, schools] = await Promise.all([
    participants.getEventStats(g.event.id, school),
    participants.getAnswerCounts(g.event.id, school),
    participants.getSchoolStats(g.event.id),
  ]);

  const countByKey = new Map(answerCounts.map((a) => [`${a.questionId}:${a.choice}`, a.count]));
  const source = g.event.id === EVENT.id ? EVENT.questions : [];
  const questions: AdminQuestionStat[] = source
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((q) => {
      const choices = CHOICE_LABELS.map((label) => ({
        label,
        text: q.choices[label],
        count: countByKey.get(`${q.id}:${label}`) ?? 0,
      }));
      return {
        questionId: q.id,
        order: q.order,
        question: q.question,
        total: choices.reduce((sum, ch) => sum + ch.count, 0),
        choices,
      };
    });

  return c.json({ stats, questions, schools, school: school ?? null });
});

adminRoutes.get("/events/:eventId/daily", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  return c.json({ daily: await participants.getDailyStats(g.event.id, schoolQuery(c)) });
});

adminRoutes.get("/events/:eventId/daily.csv", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const school = schoolQuery(c);
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const daily = await participants.getDailyStats(g.event.id, school);

  const rows = daily.map(
    (d) => `${d.date},${d.registered},${d.checkedIn},${rateOf(d.checkedIn, d.registered)}`,
  );
  const suffix = school ? `-${school}` : "";
  return csvResponse(
    c,
    `${g.event.slug}-daily${suffix}-${todayDateString()}.csv`,
    "날짜,등록,입장,입장률",
    rows,
  );
});

/** 학교별 행사일 (KST). 현장 설문은 행사일 응답만 집계한다. */
const EVENT_DATES = ["2026-09-29", "2026-10-01", "2026-10-06", "2026-10-13"];

/** 현장 설문 일자별 응답 인원 */
function publicSurveyDaily(c: Ctx): Promise<AdminPublicSurveyDailyStat[]> {
  return getDb(c.env.DB)
    .select({ date: publicSurveyResponses.surveyDate, count: count() })
    .from(publicSurveyResponses)
    .where(inArray(publicSurveyResponses.surveyDate, EVENT_DATES))
    .groupBy(publicSurveyResponses.surveyDate)
    .orderBy(desc(publicSurveyResponses.surveyDate));
}

/** 현장 설문 일자 × 문항 × 선택지별 응답 수. 문항이 컬럼(q1~q5)이라 문항마다 따로 집계한다. */
async function publicSurveyAnswerCounts(c: Ctx) {
  const db = getDb(c.env.DB);
  const columns = {
    q1: publicSurveyResponses.q1,
    q2: publicSurveyResponses.q2,
    q3: publicSurveyResponses.q3,
    q4: publicSurveyResponses.q4,
    q5: publicSurveyResponses.q5,
  };
  const perQuestion = await Promise.all(
    Object.entries(columns).map(async ([questionId, column]) => {
      const rows = await db
        .select({ date: publicSurveyResponses.surveyDate, choice: column, count: count() })
        .from(publicSurveyResponses)
        .where(inArray(publicSurveyResponses.surveyDate, EVENT_DATES))
        .groupBy(publicSurveyResponses.surveyDate, column);
      return rows.map((r) => ({ ...r, questionId }));
    }),
  );
  return perQuestion.flat();
}

adminRoutes.get("/events/:eventId/public-survey-daily", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  return c.json({ daily: await publicSurveyDaily(c) });
});

adminRoutes.get("/events/:eventId/public-survey-daily.csv", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const [daily, counts] = await Promise.all([publicSurveyDaily(c), publicSurveyAnswerCounts(c)]);

  const byKey = new Map<string, number>();
  for (const a of counts) {
    for (const key of [`${a.date}:${a.questionId}:${a.choice}`, `전체:${a.questionId}:${a.choice}`]) {
      byKey.set(key, (byKey.get(key) ?? 0) + a.count);
    }
  }
  const questions = KO_CONTENT.questions.slice().sort((a, b) => a.order - b.order);
  const dates = ["전체", ...daily.map((d) => d.date).sort()];

  // 일자별 응답 인원 표와 일자 × 문항별 응답 분포 표를 빈 줄로 구분해 한 파일에 담는다.
  const rows = [...daily.map((d) => `${d.date},${d.count}`), "", ""];
  rows.push("날짜,문항번호,문항,A,B,C,D,응답수,A비율,B비율,C비율,D비율");
  for (const date of dates) {
    for (const q of questions) {
      const per = CHOICE_LABELS.map((l) => byKey.get(`${date}:${q.id}:${l}`) ?? 0);
      const total = per.reduce((sum, n) => sum + n, 0);
      rows.push(
        [
          cell(date),
          cell(q.order),
          cell(q.question.replace(/\n/g, " ")),
          ...per.map(cell),
          cell(total),
          ...per.map((n) => cell(rateOf(n, total))),
        ].join(","),
      );
    }
  }

  return csvResponse(
    c,
    `${g.event.slug}-public-survey-daily-${todayDateString()}.csv`,
    "날짜,응답 인원",
    rows,
  );
});

// 대학별 요약 CSV. 배포 링크 코드는 유출 위험이 있어 넣지 않는다.
adminRoutes.get("/events/:eventId/schools.csv", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const schools = await participants.getSchoolStats(g.event.id);

  const rows = schools.map(
    (s) =>
      `${s.name},${s.registered},${s.capacity},${s.remaining},${s.checkedIn},${rateOf(s.checkedIn, s.registered)}`,
  );
  return csvResponse(
    c,
    `${g.event.slug}-schools-${todayDateString()}.csv`,
    "대학,발급,정원,잔여,입장,입장률",
    rows,
  );
});

/** 설문 문항 메타 (정적 설정 순서) */
function questionsOf(eventId: string) {
  return eventId === EVENT.id
    ? EVENT.questions.slice().sort((a, b) => a.order - b.order)
    : [];
}

/** 일자 × 문항별 응답 분포. 응답이 있는 날짜만 포함된다. */
adminRoutes.get("/events/:eventId/daily-answers.csv", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;

  const school = schoolQuery(c);
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const counts = await participants.getAnswerCountsByDate(g.event.id, school);

  const byKey = new Map(counts.map((a) => [`${a.date}:${a.questionId}:${a.choice}`, a.count]));
  const dates = [...new Set(counts.map((a) => a.date))].sort();

  const rows: string[] = [];
  for (const date of dates) {
    for (const q of questionsOf(g.event.id)) {
      const per = CHOICE_LABELS.map((l) => byKey.get(`${date}:${q.id}:${l}`) ?? 0);
      const total = per.reduce((sum, n) => sum + n, 0);
      if (total === 0) continue;
      rows.push(
        [
          cell(date),
          cell(q.order),
          cell(q.question.replace(/\n/g, " ")),
          ...per.map(cell),
          cell(total),
        ].join(","),
      );
    }
  }

  const suffix = school ? `-${school}` : "";
  return csvResponse(
    c,
    `${g.event.slug}-daily-answers${suffix}-${todayDateString()}.csv`,
    "날짜,문항번호,문항,A,B,C,D,응답수",
    rows,
  );
});

/** 대학 × 문항별 응답 분포 */
adminRoutes.get("/events/:eventId/school-answers.csv", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;

  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const [counts, schools] = await Promise.all([
    participants.getAnswerCountsBySchool(g.event.id),
    participants.getSchoolStats(g.event.id),
  ]);

  const byKey = new Map(
    counts.map((a) => [`${a.schoolCode}:${a.questionId}:${a.choice}`, a.count]),
  );

  const rows: string[] = [];
  for (const school of schools) {
    for (const q of questionsOf(g.event.id)) {
      const per = CHOICE_LABELS.map((l) => byKey.get(`${school.code}:${q.id}:${l}`) ?? 0);
      const total = per.reduce((sum, n) => sum + n, 0);
      const rate = (n: number) => (total > 0 ? `${((n / total) * 100).toFixed(1)}%` : "0.0%");
      rows.push(
        [
          cell(school.name),
          cell(q.order),
          cell(q.question.replace(/\n/g, " ")),
          ...per.map(cell),
          cell(total),
          ...per.map((n) => cell(rate(n))),
        ].join(","),
      );
    }
  }

  return csvResponse(
    c,
    `${g.event.slug}-school-answers-${todayDateString()}.csv`,
    "대학,문항번호,문항,A,B,C,D,응답수,A비율,B비율,C비율,D비율",
    rows,
  );
});

/** 설문 응답 분포 통계 엑셀 (정적 파일) */
adminRoutes.get("/events/:eventId/survey-distribution.xlsx", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const bytes = Uint8Array.from(atob(SURVEY_DISTRIBUTION_XLSX_BASE64), (ch) => ch.charCodeAt(0));
  const name = SURVEY_DISTRIBUTION_XLSX_NAME;
  return c.body(bytes, 200, {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="survey-distribution.xlsx"; filename*=UTF-8''${encodeURIComponent(name)}`,
  });
});

/** 참여자 전체 내보내기. 이름·연락처가 평문으로 포함된다. */
adminRoutes.get("/events/:eventId/participants.csv", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;

  const school = schoolQuery(c);
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const [list, schools] = await Promise.all([
    participants.listAllForExport(g.event.id, school),
    participants.getSchoolStats(g.event.id),
  ]);
  const schoolName = new Map(schools.map((s) => [s.code, s.name]));
  const questions = questionsOf(g.event.id);

  const rows = list.map((p) =>
    [
      cell(customerNoFromId(p.id)),
      cell(p.name),
      cell(p.phone),
      cell(p.schoolCode ? (schoolName.get(p.schoolCode) ?? p.schoolCode) : ""),
      cell(kstDateTime(p.createdAt)),
      cell(p.notificationStatus),
      cell(p.checkedInAt ? "입장" : "미입장"),
      cell(p.checkedInAt ? kstDateTime(p.checkedInAt) : ""),
      cell(p.checkedInByName ?? ""),
      ...questions.map((q) => cell(p.answers[q.id] ?? "")),
    ].join(","),
  );

  const header = [
    "고객번호,이름,연락처,대학,등록일시,알림톡,입장여부,입장일시,처리스태프",
    ...questions.map((q) => `Q${q.order}`),
  ].join(",");
  const suffix = school ? `-${school}` : "";
  return csvResponse(
    c,
    `${g.event.slug}-participants${suffix}-${todayDateString()}.csv`,
    header,
    rows,
  );
});

adminRoutes.post("/participants/:participantId/check-in", async (c) => {
  const session = await requireAdmin(c);
  if (session instanceof Response) return session;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const result = await participants.manualCheckIn(c.req.param("participantId"), session.staffId);
  if (result.status === "NOT_FOUND") return c.json({ success: false, ...result }, 404);
  return c.json({ success: true, ...result });
});

adminRoutes.post("/participants/:participantId/check-in/cancel", async (c) => {
  const session = await requireAdmin(c);
  if (session instanceof Response) return session;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  await participants.cancelCheckIn(c.req.param("participantId"));
  return c.json({ success: true });
});

adminRoutes.patch("/participants/:participantId/check-in", async (c) => {
  const session = await requireAdmin(c);
  if (session instanceof Response) return session;

  const raw = (await c.req.json().catch(() => ({}))) as { checkedInAt?: unknown };
  const checkedInAt =
    typeof raw.checkedInAt === "string" ? new Date(raw.checkedInAt) : new Date(Number.NaN);
  if (Number.isNaN(checkedInAt.getTime()) || checkedInAt.getTime() > Date.now()) {
    return c.json({ success: false, status: "INVALID_INPUT" }, 400);
  }

  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const result = await participants.updateCheckInTime(
    c.req.param("participantId"),
    session.staffId,
    checkedInAt,
  );
  if (result.status === "NOT_FOUND") return c.json({ success: false, ...result }, 404);
  return c.json({ success: true, ...result });
});

adminRoutes.patch("/participants/:participantId", async (c) => {
  const session = await requireAdmin(c);
  if (session instanceof Response) return session;

  const parsed = adminParticipantUpdateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ success: false, status: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const result = await participants.updateParticipant(c.req.param("participantId"), parsed.data);
  if (result.status === "NOT_FOUND") return c.json({ success: false, ...result }, 404);
  if (result.status === "DUPLICATE_PHONE") return c.json({ success: false, ...result }, 409);
  return c.json({ success: true, ...result });
});

adminRoutes.delete("/participants/:participantId", async (c) => {
  const session = await requireAdmin(c);
  if (session instanceof Response) return session;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  await participants.remove(c.req.param("participantId"));
  return c.json({ success: true });
});
