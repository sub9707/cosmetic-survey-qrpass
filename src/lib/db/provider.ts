import { getDb } from "@/lib/db/client";
import { createD1EventRepository } from "@/lib/db/repositories/d1/event-repository";
import { createD1ParticipantRepository } from "@/lib/db/repositories/d1/participant-repository";
import { createD1StaffRepository } from "@/lib/db/repositories/d1/staff-repository";
import type {
  EventRepository,
  ParticipantRepository,
  StaffRepository,
} from "@/lib/db/repositories/types";

export interface Repositories {
  participants: ParticipantRepository;
  staff: StaffRepository;
  events: EventRepository;
}

/** 요청마다 D1 바인딩 + PII 키로 리포지토리 묶음을 만든다. */
export function getRepositories(d1: D1Database, piiKey: string): Repositories {
  const db = getDb(d1);
  return {
    participants: createD1ParticipantRepository(db, piiKey),
    staff: createD1StaffRepository(db),
    events: createD1EventRepository(db),
  };
}
