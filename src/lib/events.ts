import { EVENT } from "@/lib/data/event";
import type { EventRepository } from "@/lib/db/repositories/types";
import { eventPeriodState } from "@/lib/utils/event-period";
import type { EventDetail } from "@/types/event";

/**
 * 정적 행사 설정(`data/event.ts`)과 DB 의 상태·공개 기간을 합쳐 EventDetail 을 만든다.
 */
export async function getEventBySlug(
  slug: string,
  events: EventRepository,
  now: Date = new Date(),
): Promise<EventDetail | null> {
  if (slug !== EVENT.slug) return null;
  const row = await events.findBySlug(slug);
  if (!row) return null;
  return mergeEvent(row, now);
}

function mergeEvent(
  row: { id: string; name: string; status: EventDetail["status"]; startAt: string | null; endAt: string | null },
  now: Date,
): EventDetail {
  return {
    ...EVENT,
    // 이름/상태/기간은 DB 값을 우선한다.
    name: row.name || EVENT.name,
    status: row.status,
    startAt: row.startAt,
    endAt: row.endAt,
    periodState: eventPeriodState({ startAt: row.startAt, endAt: row.endAt }, now),
  };
}
