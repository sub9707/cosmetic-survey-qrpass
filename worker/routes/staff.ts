import type { Context } from "hono";
import { Hono } from "hono";
import { getRepositories } from "@/lib/db/provider";
import { adminParticipantUpdateSchema } from "@/lib/validation/participant";
import type { EventSummary } from "@/types/event";
import type { StaffSession } from "@/types/staff";
import type { Env } from "../env";
import { getStaffSession } from "../session";

export const staffRoutes = new Hono<{ Bindings: Env }>();

type Ctx = Context<{ Bindings: Env }>;
const SCHOOL_RE = /^[a-z0-9-]{1,32}$/;
const PAGE_SIZE_DEFAULT = 20;
const PAGE_SIZE_MAX = 100;

async function requireSession(c: Ctx): Promise<StaffSession | Response> {
  const session = await getStaffSession(c);
  if (!session) return c.json({ success: false, status: "UNAUTHORIZED" }, 401);
  return session;
}

async function requireAssignedEvent(
  c: Ctx,
  eventId: string,
): Promise<{ session: StaffSession; event: EventSummary } | Response> {
  const session = await requireSession(c);
  if (session instanceof Response) return session;
  const { staff } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const events = await staff.listAssignedEvents(session.staffId);
  const event = events.find((e) => e.id === eventId);
  if (!event) return c.json({ success: false, status: "NOT_FOUND" }, 404);
  return { session, event };
}

staffRoutes.get("/events", async (c) => {
  const session = await requireSession(c);
  if (session instanceof Response) return session;
  const { staff } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  return c.json(await staff.listAssignedEvents(session.staffId));
});

// 스태프 셸: 담당 행사 재확인 + 오늘 입장 수 + 대학 목록 + 역할(관리자면 클라이언트가 관리자 셸로 돌려보냄)
staffRoutes.get("/events/:eventId", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const [todayCount, schoolStats] = await Promise.all([
    participants.countCheckedInToday(g.event.id),
    participants.getSchoolStats(g.event.id),
  ]);
  // 배포 링크 코드는 관리자 전용 — 스태프에게는 필터에 쓸 슬러그/이름만 내려준다.
  const schools = schoolStats.map((s) => ({ ...s, linkCode: "" }));
  return c.json({ event: g.event, todayCount, schools, role: g.session.role });
});

/** 참여자/입장관리 — 등록일과 무관하게 대학별(또는 전체) 명단을 페이지 단위로. */
staffRoutes.get("/events/:eventId/participants/paged", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const page = Math.max(1, Number.parseInt(c.req.query("page") ?? "", 10) || 1);
  const pageSize = Math.min(
    PAGE_SIZE_MAX,
    Math.max(1, Number.parseInt(c.req.query("pageSize") ?? "", 10) || PAGE_SIZE_DEFAULT),
  );
  const rawSchool = c.req.query("school");
  const school =
    rawSchool && rawSchool !== "all" && SCHOOL_RE.test(rawSchool) ? rawSchool : undefined;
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

/** 현장 검색 — 관리자 검색과 동일하게 행사 전체에서 이름/전화번호/고객번호로 찾는다. */
staffRoutes.get("/events/:eventId/search", async (c) => {
  const g = await requireAssignedEvent(c, c.req.param("eventId"));
  if (g instanceof Response) return g;
  const q = (c.req.query("q") ?? "").trim();
  if (!q) return c.json({ query: q, participants: [] });
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  return c.json({ query: q, participants: await participants.searchParticipants(g.event.id, q) });
});

staffRoutes.patch("/participants/:participantId", async (c) => {
  const session = await requireSession(c);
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

staffRoutes.post("/participants/:participantId/check-in", async (c) => {
  const session = await requireSession(c);
  if (session instanceof Response) return session;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const result = await participants.manualCheckIn(c.req.param("participantId"), session.staffId);
  if (result.status === "NOT_FOUND") return c.json({ success: false, ...result }, 404);
  return c.json({ success: true, ...result });
});

staffRoutes.patch("/participants/:participantId/check-in", async (c) => {
  const session = await requireSession(c);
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

staffRoutes.post("/participants/:participantId/check-in/cancel", async (c) => {
  const session = await requireSession(c);
  if (session instanceof Response) return session;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  await participants.cancelCheckIn(c.req.param("participantId"));
  return c.json({ success: true });
});

staffRoutes.delete("/participants/:participantId", async (c) => {
  const session = await requireSession(c);
  if (session instanceof Response) return session;
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  await participants.remove(c.req.param("participantId"));
  return c.json({ success: true });
});
