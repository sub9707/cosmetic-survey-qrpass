import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import {
  events as eventsTable,
  eventStaff as eventStaffTable,
  staff as staffTable,
} from "@/lib/db/schema";
import type { StaffRepository } from "@/lib/db/repositories/types";
import type { EventSummary } from "@/types/event";
import type { Staff } from "@/types/staff";

export function createD1StaffRepository(db: Db): StaffRepository {
  return {
    async findByUsername(username: string): Promise<Staff | null> {
      const [row] = await db
        .select()
        .from(staffTable)
        .where(eq(staffTable.username, username))
        .limit(1);
      if (!row) return null;
      return {
        id: row.id,
        name: row.name,
        username: row.username,
        passwordHash: row.passwordHash,
        role: row.role,
      };
    },

    async listAssignedEvents(staffId: string): Promise<EventSummary[]> {
      return db
        .select({
          id: eventsTable.id,
          slug: eventsTable.slug,
          name: eventsTable.name,
          status: eventsTable.status,
          startAt: eventsTable.startAt,
          endAt: eventsTable.endAt,
        })
        .from(eventStaffTable)
        .innerJoin(eventsTable, eq(eventStaffTable.eventId, eventsTable.id))
        .where(eq(eventStaffTable.staffId, staffId));
    },
  };
}
