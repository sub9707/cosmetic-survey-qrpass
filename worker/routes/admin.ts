import type { Context } from "hono";
import { Hono } from "hono";
import { CHOICE_LABELS } from "@/lib/constants";
import { EVENT } from "@/lib/data/event";
import { getRepositories } from "@/lib/db/provider";
import { todayDateString } from "@/lib/utils/date";
import { eventPeriodState } from "@/lib/utils/event-period";
import { eventPeriodSchema, schoolSettingsSchema } from "@/lib/validation/event";
import { adminParticipantUpdateSchema } from "@/lib/validation/participant";
import type { AdminQuestionStat } from "@/types/admin";
import type { EventSummary } from "@/types/event";
import type { StaffSession } from "@/types/staff";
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

function rateOf(part: number, total: number): string {
  return total > 0 ? `${((part / total) * 100).toFixed(1)}%` : "0.0%";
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
