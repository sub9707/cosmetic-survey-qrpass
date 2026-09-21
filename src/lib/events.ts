import { EVENT } from "@/lib/data/event";
import type { EventRepository } from "@/lib/db/repositories/types";
import { eventPeriodState } from "@/lib/utils/event-period";
import type { EventDetail } from "@/types/event";

/**
 * 행사 조회 진입점.
 *
 * 문항/로고/문구 같은 정적 설정은 코드(`src/lib/data/event.ts`)에 있고,
 * 상태와 공개 기간은 관리자가 화면에서 바꾸므로 DB(events 행)가 원본이다.
 * 둘을 여기서 한 번만 합쳐서, 호출부는 합쳐진 EventDetail 만 다루게 한다.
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
    // 이름/상태/기간은 DB가 이긴다.
    name: row.name || EVENT.name,
    status: row.status,
    startAt: row.startAt,
    endAt: row.endAt,
    periodState: eventPeriodState({ startAt: row.startAt, endAt: row.endAt }, now),
  };
}
