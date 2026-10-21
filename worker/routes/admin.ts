import type { Context } from "hono";
import { Hono } from "hono";
import { count, inArray } from "drizzle-orm";
import { CHOICE_LABELS } from "@/lib/constants";
import { EVENT } from "@/lib/data/event";
import { getDb } from "@/lib/db/client";
import { getRepositories } from "@/lib/db/provider";
import { kioskResponses, publicSurveyResponses } from "@/lib/db/schema";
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

/** ISO(UTC) -> 엑셀에서 읽기 쉬운 KST "YYYY-MM-DD HH:mm". */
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

/** 한글이 깨지지 않도록 BOM + CRLF 로 내려준다 (엑셀). */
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

/**
 * 행사 공개 기간 조회. 고객 퍼널(랜딩/설문/등록)이 열려 있는 구간을 정한다.
 * 값이 비어 있으면 "제한 없음" — 그 방향으로는 항상 열려 있다.
 */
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

/** 참여자 관리 — 등록일과 무관하게 대학별(또는 전체) 명단을 페이지 단위로. */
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

/**
 * 대학별 발급 현황. linkCode(배포 URL용 불투명 코드)가 나가는 유일한 엔드포인트라
 * ADMIN 세션이 필수다 — requireAssignedEvent 가 역할까지 확인한다.
 */
/**
 * 현장 검색. 날짜 필터와 무관하게 행사 전체에서 찾는다 —
 * 며칠 전에 등록한 참가자가 행사 당일 입구에 오기 때문이다.
 *
 * 이름·전화번호는 부분 일치로 찾는다 (암호문이라 SQL LIKE 가 아니라 Worker 에서
 * 복호화하며 훑는다). 고객번호 4자리로도 찾을 수 있다.
 */
adminRoutes.get("/events/:eventId/search", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;

  // 한 글자도 받는다 — 한국어 성("김")만으로 훑는 게 현장에서 자연스럽다.
  const q = (c.req.query("q") ?? "").trim();
  if (!q) return c.json({ query: q, participants: [] });

  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  return c.json({ query: q, participants: await participants.searchParticipants(g.event.id, q) });
});

adminRoutes.get("/events/:eventId/schools", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  return c.json({ schools: await participants.getSchoolStats(g.event.id) });
});

/**
 * 대학별 모집 마감일/정원 수정.
 *
 * 학교마다 행사일이 달라 마감일은 채널별로 둔다. 마감일이 지나면 정원이 남아 있어도
 * 참여가 막히고(기간 우선), 마감일 전이면 정원이 찼을 때만 막힌다.
 */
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
  // 요약/문항 분포는 선택된 대학만, 대학별 현황은 항상 전체를 함께 내려준다.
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

/** 학교별 행사일 (KST). 현장 설문은 행사일 응답만 세고, 키오스크 응답은 학교의 행사일로 합산한다. */
const SCHOOL_EVENT_DATES: Record<string, string> = {
  ewha: "2026-09-29",
  sookmyung: "2026-10-01",
  hongik: "2026-10-06",
  duksung: "2026-10-13",
};
const EVENT_DATES = Object.values(SCHOOL_EVENT_DATES);

/**
 * 현장 설문 일자별 응답 인원 = 공개 설문(행사일) + 키오스크.
 */
async function publicSurveyDaily(c: Ctx): Promise<AdminPublicSurveyDailyStat[]> {
  const db = getDb(c.env.DB);
  const [survey, kiosk] = await Promise.all([
    db
      .select({ date: publicSurveyResponses.surveyDate, count: count() })
      .from(publicSurveyResponses)
      .where(inArray(publicSurveyResponses.surveyDate, EVENT_DATES))
      .groupBy(publicSurveyResponses.surveyDate),
    db
      .select({ school: kioskResponses.schoolCode, count: count() })
      .from(kioskResponses)
      .groupBy(kioskResponses.schoolCode),
  ]);

  const byDate = new Map(survey.map((r) => [r.date, r.count]));
  for (const k of kiosk) {
    const date = SCHOOL_EVENT_DATES[k.school];
    if (date) byDate.set(date, (byDate.get(date) ?? 0) + k.count);
  }
  return [...byDate]
    .map(([date, n]) => ({ date, count: n }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** 현장 설문 일자별 × 문항별 × 선택지 응답 수. 문항이 컬럼(q1~q5)이라 문항마다 따로 집계한다. */
async function publicSurveyAnswerCounts(c: Ctx) {
  const db = getDb(c.env.DB);
  const columns = {
    q1: [publicSurveyResponses.q1, kioskResponses.q1],
    q2: [publicSurveyResponses.q2, kioskResponses.q2],
    q3: [publicSurveyResponses.q3, kioskResponses.q3],
    q4: [publicSurveyResponses.q4, kioskResponses.q4],
    q5: [publicSurveyResponses.q5, kioskResponses.q5],
  } as const;
  const perQuestion = await Promise.all(
    Object.entries(columns).map(async ([questionId, [surveyColumn, kioskColumn]]) => {
      const [survey, kiosk] = await Promise.all([
        db
          .select({ date: publicSurveyResponses.surveyDate, choice: surveyColumn, count: count() })
          .from(publicSurveyResponses)
          .where(inArray(publicSurveyResponses.surveyDate, EVENT_DATES))
          .groupBy(publicSurveyResponses.surveyDate, surveyColumn),
        db
          .select({ school: kioskResponses.schoolCode, choice: kioskColumn, count: count() })
          .from(kioskResponses)
          .groupBy(kioskResponses.schoolCode, kioskColumn),
      ]);
      return [
        ...survey,
        ...kiosk
          .filter((k) => SCHOOL_EVENT_DATES[k.school])
          .map((k) => ({ date: SCHOOL_EVENT_DATES[k.school], choice: k.choice, count: k.count })),
      ].map((r) => ({ ...r, questionId }));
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

  // 한 파일에 두 표를 담는다: 일자별 응답 인원 → 빈 줄 → 일자별 × 문항별 응답 분포("전체" 먼저).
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

// 대학별 요약 CSV. 배포 링크 코드는 넣지 않는다 (파일로 유출되기 쉬운 값이라).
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

/** 이 행사의 설문 문항 메타 (정적 설정). 순서대로. */
function questionsOf(eventId: string) {
  return eventId === EVENT.id
    ? EVENT.questions.slice().sort((a, b) => a.order - b.order)
    : [];
}

/**
 * 일자별 × 문항별 응답 분포. 응답이 있는 날짜만 나온다(= 진행된 일자까지).
 * 선택지 텍스트가 길어 열이 넓어지므로, 문항/선택지 텍스트는 별도 열로 둔다.
 */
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
      if (total === 0) continue; // 그 날 응답이 없는 문항은 줄을 만들지 않는다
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

/** 대학별 × 문항별 응답 분포. 개인 식별 정보는 포함하지 않는다. */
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

/** 설문 응답 분포 통계 엑셀 (정적 파일). */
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

/**
 * 참여자 관리 데이터 전체 내보내기 (이름·연락처 포함).
 *
 * ⚠️ 개인정보가 평문으로 담긴 파일이 만들어진다. 내려받은 뒤 보관·공유에 주의할 것.
 * 날짜 제한은 두지 않는다 — 행사 전체 명단이 필요한 용도라서다.
 */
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
