import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { events as eventsTable } from "@/lib/db/schema";
import type { EventRepository, StoredEvent } from "@/lib/db/repositories/types";
import type { EventPeriod } from "@/lib/utils/event-period";

export function createD1EventRepository(db: Db): EventRepository {
  return {
    async findBySlug(slug: string): Promise<StoredEvent | null> {
      const [row] = await db
        .select({
          id: eventsTable.id,
          slug: eventsTable.slug,
          name: eventsTable.name,
          status: eventsTable.status,
          startAt: eventsTable.startAt,
          endAt: eventsTable.endAt,
        })
        .from(eventsTable)
        .where(eq(eventsTable.slug, slug))
        .limit(1);
      return row ?? null;
    },

    async findById(id: string): Promise<StoredEvent | null> {
      const [row] = await db
        .select({
          id: eventsTable.id,
          slug: eventsTable.slug,
          name: eventsTable.name,
          status: eventsTable.status,
          startAt: eventsTable.startAt,
          endAt: eventsTable.endAt,
        })
        .from(eventsTable)
        .where(eq(eventsTable.id, id))
        .limit(1);
      return row ?? null;
    },

    async updatePeriod(eventId: string, period: EventPeriod): Promise<void> {
      await db
        .update(eventsTable)
        .set({ startAt: period.startAt, endAt: period.endAt })
        .where(eq(eventsTable.id, eventId))
        .run();
    },
  };
}
