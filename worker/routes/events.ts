import { Hono } from "hono";
import { getRepositories } from "@/lib/db/provider";
import { getEventBySlug } from "@/lib/events";
import { schoolAvailability } from "@/lib/utils/school-availability";
import type { Env } from "../env";

export const eventRoutes = new Hono<{ Bindings: Env }>();

/**
 * 행사 메타만 반환한다. 배포 채널(대학) 목록은 절대 포함하지 않는다 —
 * 목록을 내려주면 링크 코드와 학교의 대응표가 공개되어 링크 구분이 무의미해진다.
 *
 * 공개 기간(periodState/startAt/endAt)은 포함한다. 기간 밖이어도 404 로 숨기지 않고
 * 상태를 내려주는 이유: 화면에서 "아직 시작 전 / 이미 종료됨"을 안내해야 하기 때문.
 * 실제 참여 차단은 POST /api/participants 가 서버에서 최종 판정한다.
 */
eventRoutes.get("/:slug", async (c) => {
  const { events } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const event = await getEventBySlug(c.req.param("slug"), events);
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
  // 기간·정원 판정은 서버가 한 번만 하고 결과만 내려준다 — 화면 세 곳이
  // 각자 계산하면 우선순위 규칙이 어긋나기 쉽다.
  const availability = schoolAvailability({
    eventPeriodState: event.periodState,
    endAt: school.endAt,
    capacity: school.capacity,
    issuedCount: school.issuedCount,
  });

  return c.json({
    ...event,
    // 등록 폼이 봇 방지 위젯을 띄우는 데 쓰는 공개 키. 비어 있으면 위젯 없이 동작한다.
    turnstileSiteKey: c.env.TURNSTILE_SITE_KEY || null,
    // 내부 슬러그(school.code)는 응답에 넣지 않는다.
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
