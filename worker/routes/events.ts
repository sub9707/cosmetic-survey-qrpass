import { Hono } from "hono";
import { getRepositories } from "@/lib/db/provider";
import { getEventBySlug } from "@/lib/events";
import { schoolAvailability } from "@/lib/utils/school-availability";
import type { Env } from "../env";

export const eventRoutes = new Hono<{ Bindings: Env }>();

/**
 * 행사 메타만 반환한다. 링크 코드와 학교의 대응이 드러나지 않도록 대학 목록은 넣지 않는다.
 * 기간 밖이어도 안내 화면을 위해 상태를 내려주며, 참여 차단은 등록 API 가 판정한다.
 */
eventRoutes.get("/:slug", async (c) => {
  const { events } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const event = await getEventBySlug(c.req.param("slug"), events);
  // ACTIVE 가 아닌 행사는 존재 자체를 숨긴다.
  if (!event || event.status !== "ACTIVE") {
    return c.json({ success: false, status: "NOT_FOUND" }, 404);
  }
  return c.json(event);
});

/**
 * 배포 링크 코드를 해석해 행사와 해당 대학의 정원 현황을 반환한다.
 * 코드 탐색을 어렵게 하려고 잘못된 코드와 없는 행사를 같은 404 로 응답한다.
 */
eventRoutes.get("/:slug/u/:linkCode", async (c) => {
  const { participants, events } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const event = await getEventBySlug(c.req.param("slug"), events);
  if (!event || event.status !== "ACTIVE") {
    return c.json({ success: false, status: "NOT_FOUND" }, 404);
  }

  const school = await participants.findSchoolByLinkCode(event.id, c.req.param("linkCode"));
  if (!school) {
    return c.json({ success: false, status: "NOT_FOUND" }, 404);
  }

  const remaining = Math.max(0, school.capacity - school.issuedCount);
  // 기간·정원 판정은 서버에서 한 번만 하고 결과만 내려준다.
  const availability = schoolAvailability({
    eventPeriodState: event.periodState,
    endAt: school.endAt,
    capacity: school.capacity,
    issuedCount: school.issuedCount,
  });

  return c.json({
    ...event,
    turnstileSiteKey: c.env.TURNSTILE_SITE_KEY || null,
    // 내부 슬러그(school.code)는 노출하지 않는다.
    school: {
      name: school.name,
      limit: school.capacity,
      count: school.issuedCount,
      remaining,
      isFull: remaining === 0,
      endAt: school.endAt,
      availability,
    },
  });
});
