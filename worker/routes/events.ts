import { Hono } from "hono";
import { getRepositories } from "@/lib/db/provider";
import { getEventBySlug } from "@/lib/events";
import type { Env } from "../env";

export const eventRoutes = new Hono<{ Bindings: Env }>();

/**
 * 행사 메타만 반환한다. 배포 채널(대학) 목록은 절대 포함하지 않는다 —
 * 목록을 내려주면 링크 코드와 학교의 대응표가 공개되어 링크 구분이 무의미해진다.
 */
eventRoutes.get("/:slug", async (c) => {
  const event = await getEventBySlug(c.req.param("slug"));
  // status가 ACTIVE가 아니면 존재 자체를 숨긴다 (직접 URL 접근 차단).
  if (!event || event.status !== "ACTIVE") {
    return c.json({ success: false, status: "NOT_FOUND" }, 404);
  }
  return c.json(event);
});

/**
 * 배포 링크(불투명 코드) 하나를 해석해 행사 + 그 대학의 정원 현황만 반환한다.
 * 잘못된 코드와 없는 행사를 같은 404로 뭉개서 코드 탐색을 어렵게 한다.
 */
eventRoutes.get("/:slug/u/:linkCode", async (c) => {
  const event = await getEventBySlug(c.req.param("slug"));
  if (!event || event.status !== "ACTIVE") {
    return c.json({ success: false, status: "NOT_FOUND" }, 404);
  }

  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const school = await participants.findSchoolByLinkCode(event.id, c.req.param("linkCode"));
  if (!school) {
    return c.json({ success: false, status: "NOT_FOUND" }, 404);
  }

  const remaining = Math.max(0, school.capacity - school.issuedCount);
  return c.json({
    ...event,
    // 내부 슬러그(school.code)는 응답에 넣지 않는다.
    school: {
      name: school.name,
      limit: school.capacity,
      count: school.issuedCount,
      remaining,
      isFull: remaining === 0,
    },
  });
});
