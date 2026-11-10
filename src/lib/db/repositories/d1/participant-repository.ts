import { and, desc, eq, gt, gte, inArray, isNotNull, lt, ne, sql } from "drizzle-orm";
import type { NotificationStatus } from "@/lib/constants";
import type { Db } from "@/lib/db/client";
import {
  answers as answersTable,
  checkIns as checkInsTable,
  eventSchools as eventSchoolsTable,
  participants as participantsTable,
  staff as staffTable,
} from "@/lib/db/schema";
import type {
  AdminParticipantUpdateResult,
  AnswerCount,
  ParticipantRepository,
  ResolvedSchool,
} from "@/lib/db/repositories/types";
import {
  decryptPii,
  encryptPii,
  hashPhoneForLookup,
  normalizeForSearch,
} from "@/lib/security/pii";
import { normalizePhone } from "@/lib/utils/phone";
import { todayDateString } from "@/lib/utils/date";
import type { AdminDailyStat, AdminEventStats, AdminSchoolStat } from "@/types/admin";
import type { AdminCheckInResult, CheckInResult } from "@/types/check-in";
import type { AdminParticipantSummary, Participant, ParticipantInput } from "@/types/participant";

/** ISO(UTC) 컬럼 -> KST YYYY-MM-DD */
function kstDate(col: unknown) {
  return sql<string>`strftime('%Y-%m-%d', datetime(${col}, '+9 hours'))`;
}

/** KST 날짜 -> [startIso, endIso) UTC 범위 */
function kstDayRange(date: string): [string, string] {
  const start = new Date(`${date}T00:00:00+09:00`);
  return [start.toISOString(), new Date(start.getTime() + 24 * 60 * 60 * 1000).toISOString()];
}

function isDuplicatePhoneError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /UNIQUE constraint failed:.*phone_lookup/i.test(msg);
}

/** schoolCode 가 있을 때만 대학 조건을 건다. */
function schoolFilter(schoolCode?: string) {
  return schoolCode ? eq(participantsTable.schoolCode, schoolCode) : undefined;
}

/** inArray 청크 크기 (D1 바인딩 파라미터 상한 100) */
const IN_CHUNK = 90;

/** 검색 결과 상한 */
const SEARCH_LIMIT = 100;

/** D1 결과에서 영향받은 행 수 */
function changed(res: { meta?: { changes?: number } } | undefined): number {
  return res?.meta?.changes ?? 0;
}

export function createD1ParticipantRepository(db: Db, piiKey: string): ParticipantRepository {
  const enc = (s: string) => encryptPii(piiKey, s);
  const dec = (s: string) => decryptPii(piiKey, s);
  const lookup = (s: string) => hashPhoneForLookup(piiKey, s);

  /** 조회 행을 복호화해 관리자용 요약으로 바꾸고, 최근 입장 처리자 이름을 붙인다. */
  async function hydrate(
    rows: (typeof participantsTable.$inferSelect)[],
  ): Promise<AdminParticipantSummary[]> {
    const byId = new Map<string, string>();
    const ids = rows.filter((r) => r.checkedInAt).map((r) => r.id);
    if (ids.length > 0) {
      // D1 바인딩 파라미터 상한 때문에 나눠서 조회한다.
      const chunks: string[][] = [];
      for (let i = 0; i < ids.length; i += IN_CHUNK) chunks.push(ids.slice(i, i + IN_CHUNK));
      const logs = (
        await Promise.all(
          chunks.map((chunk) =>
            db
              .select({
                participantId: checkInsTable.participantId,
                staffName: staffTable.name,
                at: checkInsTable.checkedInAt,
              })
              .from(checkInsTable)
              .innerJoin(staffTable, eq(checkInsTable.staffId, staffTable.id))
              .where(inArray(checkInsTable.participantId, chunk)),
          ),
        )
      ).flat();
      const latestAt = new Map<string, string>();
      for (const log of logs) {
        if (!latestAt.has(log.participantId) || log.at >= (latestAt.get(log.participantId) as string)) {
          latestAt.set(log.participantId, log.at);
          byId.set(log.participantId, log.staffName);
        }
      }
    }

    return Promise.all(
      rows.map(async (r) => ({
        id: r.id,
        schoolCode: r.schoolCode,
        name: await dec(r.name),
        phone: await dec(r.phone),
        notificationStatus: r.notificationStatus,
        checkedInAt: r.checkedInAt,
        createdAt: r.createdAt,
        qrImageUrl: r.qrImageUrl,
        checkedInByName: r.checkedInAt ? (byId.get(r.id) ?? null) : null,
      })),
    );
  }

  return {
    async createIfCapacityAvailable(input: ParticipantInput, qrToken: string, qrTokenHash: string) {
      const phoneLookupHash = await lookup(input.phone);

      // 정원이 남은 활성 채널만 +1. D1 은 쓰기를 직렬화하므로 이 UPDATE 하나로 원자성이 보장된다.
      const reserve = await db
        .update(eventSchoolsTable)
        .set({ issuedCount: sql`${eventSchoolsTable.issuedCount} + 1` })
        .where(
          and(
            eq(eventSchoolsTable.eventId, input.eventId),
            eq(eventSchoolsTable.code, input.schoolCode),
            eq(eventSchoolsTable.active, true),
            sql`${eventSchoolsTable.issuedCount} < ${eventSchoolsTable.capacity}`,
          ),
        )
        .run();

      if (changed(reserve) === 0) {
        // 실패 원인(학교 없음 / 정원 초과)을 구분한다.
        const [row] = await db
          .select({ code: eventSchoolsTable.code })
          .from(eventSchoolsTable)
          .where(
            and(
              eq(eventSchoolsTable.eventId, input.eventId),
              eq(eventSchoolsTable.code, input.schoolCode),
              eq(eventSchoolsTable.active, true),
            ),
          );
        return { status: row ? ("FULL" as const) : ("INVALID_SCHOOL" as const) };
      }

      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();

      try {
        const [encName, encPhone] = await Promise.all([enc(input.name), enc(input.phone)]);
        const insertParticipant = db.insert(participantsTable).values({
          id,
          eventId: input.eventId,
          schoolCode: input.schoolCode,
          name: encName,
          phone: encPhone,
          phoneLookupHash,
          privacyAgreed: input.privacyAgreed,
          marketingAgreed: input.marketingAgreed,
          qrToken,
          qrTokenHash,
          notificationStatus: "PENDING",
          createdAt,
        });
        if (input.answers.length > 0) {
          // 참가자와 답변을 batch 로 함께 저장한다.
          await db.batch([
            insertParticipant,
            db.insert(answersTable).values(
              input.answers.map((a) => ({
                id: crypto.randomUUID(),
                participantId: id,
                questionId: a.questionId,
                answer: a.choice,
              })),
            ),
          ]);
        } else {
          await insertParticipant;
        }
      } catch (err) {
        // 실패하면 확보한 정원을 되돌린다.
        await db
          .update(eventSchoolsTable)
          .set({ issuedCount: sql`${eventSchoolsTable.issuedCount} - 1` })
          .where(
            and(
              eq(eventSchoolsTable.eventId, input.eventId),
              eq(eventSchoolsTable.code, input.schoolCode),
              gt(eventSchoolsTable.issuedCount, 0),
            ),
          )
          .run();
        if (isDuplicatePhoneError(err)) return { status: "DUPLICATE_PHONE" as const };
        throw err;
      }

      const participant: Participant = {
        id,
        eventId: input.eventId,
        schoolCode: input.schoolCode,
        name: input.name,
        phone: input.phone,
        privacyAgreed: input.privacyAgreed,
        marketingAgreed: input.marketingAgreed,
        answers: input.answers,
        qrTokenHash,
        qrToken,
        qrImageUrl: null,
        notificationStatus: "PENDING",
        checkedInAt: null,
        createdAt,
      };
      return { status: "CREATED" as const, participant };
    },

    async updateSchoolSettings(eventId, code, input) {
      const res = await db
        .update(eventSchoolsTable)
        .set({ endAt: input.endAt, capacity: input.capacity })
        .where(and(eq(eventSchoolsTable.eventId, eventId), eq(eventSchoolsTable.code, code)))
        .run();
      return { status: changed(res) > 0 ? ("UPDATED" as const) : ("NOT_FOUND" as const) };
    },

    async findSchoolByLinkCode(eventId: string, linkCode: string): Promise<ResolvedSchool | null> {
      const [row] = await db
        .select({
          code: eventSchoolsTable.code,
          name: eventSchoolsTable.name,
          capacity: eventSchoolsTable.capacity,
          issuedCount: eventSchoolsTable.issuedCount,
          endAt: eventSchoolsTable.endAt,
        })
        .from(eventSchoolsTable)
        .where(
          and(
            eq(eventSchoolsTable.linkCode, linkCode),
            eq(eventSchoolsTable.eventId, eventId),
            eq(eventSchoolsTable.active, true),
          ),
        )
        .limit(1);
      return row ?? null;
    },

    async updateNotificationStatus(participantId: string, status: NotificationStatus) {
      await db
        .update(participantsTable)
        .set({ notificationStatus: status })
        .where(eq(participantsTable.id, participantId));
    },

    async updateQrImageUrl(participantId: string, qrImageUrl: string) {
      await db
        .update(participantsTable)
        .set({ qrImageUrl })
        .where(eq(participantsTable.id, participantId));
    },

    async atomicCheckIn({ qrTokenHash, eventId, staffId }): Promise<CheckInResult> {
      const [participant] = await db
        .select()
        .from(participantsTable)
        .where(eq(participantsTable.qrTokenHash, qrTokenHash))
        .limit(1);

      if (!participant) return { status: "INVALID_QR" };
      if (participant.eventId !== eventId) return { status: "WRONG_EVENT" };

      const now = new Date().toISOString();
      const res = await db
        .update(participantsTable)
        .set({ checkedInAt: now })
        .where(and(eq(participantsTable.id, participant.id), sql`${participantsTable.checkedInAt} is null`))
        .run();

      if (changed(res) === 0) {
        const [latest] = await db
          .select()
          .from(participantsTable)
          .where(eq(participantsTable.id, participant.id))
          .limit(1);
        return {
          status: "ALREADY_CHECKED_IN",
          participantId: participant.id,
          participantName: await dec(latest.name),
          checkedInAt: latest.checkedInAt ?? now,
        };
      }

      await db
        .insert(checkInsTable)
        .values({ id: crypto.randomUUID(), participantId: participant.id, staffId, checkedInAt: now });

      return {
        status: "CHECKED_IN",
        participantId: participant.id,
        participantName: await dec(participant.name),
      };
    },

    async countCheckedInToday(eventId: string): Promise<number> {
      const [row] = await db
        .select({ count: sql<number>`count(*)` })
        .from(participantsTable)
        .where(
          and(
            eq(participantsTable.eventId, eventId),
            isNotNull(participantsTable.checkedInAt),
            eq(kstDate(participantsTable.checkedInAt), todayDateString()),
          ),
        );
      return Number(row?.count ?? 0);
    },

    async getParticipantStatus(participantId: string) {
      const [row] = await db
        .select({
          checkedInAt: participantsTable.checkedInAt,
          qrImageUrl: participantsTable.qrImageUrl,
          qrToken: participantsTable.qrToken,
          name: participantsTable.name,
        })
        .from(participantsTable)
        .where(eq(participantsTable.id, participantId))
        .limit(1);
      if (!row) return null;
      const answerRows = await db
        .select({ answer: answersTable.answer })
        .from(answersTable)
        .where(eq(answersTable.participantId, participantId));
      const checkedIn = row.checkedInAt !== null;
      return {
        checkedIn,
        qrImageUrl: row.qrImageUrl,
        qrToken: row.qrToken,
        answers: answerRows.map((a) => a.answer),
        // 이름은 입장 후 결과 화면에서만 쓰므로 그때만 복호화한다.
        name: checkedIn ? await dec(row.name) : null,
      };
    },

    async listByEventAndDate(
      eventId: string,
      date: string,
      schoolCode?: string,
    ): Promise<AdminParticipantSummary[]> {
      const [start, end] = kstDayRange(date);
      const rows = await db
        .select()
        .from(participantsTable)
        .where(
          and(
            eq(participantsTable.eventId, eventId),
            gte(participantsTable.createdAt, start),
            lt(participantsTable.createdAt, end),
            schoolFilter(schoolCode),
          ),
        )
        .orderBy(desc(participantsTable.createdAt));

      return hydrate(rows);
    },

    async listPaged(
      eventId: string,
      page: number,
      pageSize: number,
      schoolCode?: string,
    ): Promise<{ participants: AdminParticipantSummary[]; total: number; checkedIn: number }> {
      const where = and(eq(participantsTable.eventId, eventId), schoolFilter(schoolCode));
      const [countRow] = await db
        .select({
          count: sql<number>`count(*)`,
          checkedIn: sql<number>`count(${participantsTable.checkedInAt})`,
        })
        .from(participantsTable)
        .where(where);
      // 등록 시각이 같아도 페이지 경계가 고정되도록 id 로 한 번 더 정렬한다.
      const rows = await db
        .select()
        .from(participantsTable)
        .where(where)
        .orderBy(desc(participantsTable.createdAt), desc(participantsTable.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);

      return {
        participants: await hydrate(rows),
        total: Number(countRow?.count ?? 0),
        checkedIn: Number(countRow?.checkedIn ?? 0),
      };
    },

    /**
     * 이름·전화번호 부분 일치 검색. 암호문이라 SQL LIKE 를 쓸 수 없어 Worker 에서 복호화하며 훑는다.
     * 고객번호는 id 에서 파생되므로 SQL 로 먼저 찾는다.
     */
    async searchParticipants(eventId: string, query: string): Promise<AdminParticipantSummary[]> {
      const raw = query.trim();
      if (!raw) return [];

      const needle = normalizeForSearch(raw);
      const digits = raw.replace(/\D/g, "");
      const digitsOnly = digits.length > 0 && digits === raw.replace(/[\s-]/g, "");

      if (/^[A-Za-z0-9]{4}$/.test(raw)) {
        const byCustomerNo = await db
          .select()
          .from(participantsTable)
          .where(
            and(
              eq(participantsTable.eventId, eventId),
              sql`upper(substr(${participantsTable.id}, 1, 4)) = ${raw.toUpperCase()}`,
            ),
          )
          .limit(SEARCH_LIMIT);
        if (byCustomerNo.length > 0) return hydrate(byCustomerNo);
      }

      const rows = await db
        .select()
        .from(participantsTable)
        .where(eq(participantsTable.eventId, eventId))
        .orderBy(desc(participantsTable.createdAt));

      const matched: typeof rows = [];
      for (const row of rows) {
        if (matched.length >= SEARCH_LIMIT) break;
        // 숫자만 입력했으면 이름은 복호화하지 않는다.
        if (digitsOnly) {
          if ((await dec(row.phone)).includes(digits)) matched.push(row);
          continue;
        }
        if (normalizeForSearch(await dec(row.name)).includes(needle)) matched.push(row);
      }

      return hydrate(matched);
    },

    async listCheckedInByDate(
      eventId: string,
      date: string,
      schoolCode?: string,
    ): Promise<AdminParticipantSummary[]> {
      const [start, end] = kstDayRange(date);
      const rows = await db
        .select()
        .from(participantsTable)
        .where(
          and(
            eq(participantsTable.eventId, eventId),
            isNotNull(participantsTable.checkedInAt),
            gte(participantsTable.checkedInAt, start),
            lt(participantsTable.checkedInAt, end),
            schoolFilter(schoolCode),
          ),
        )
        .orderBy(desc(participantsTable.checkedInAt));

      return hydrate(rows);
    },

    async manualCheckIn(participantId: string, staffId: string): Promise<AdminCheckInResult> {
      const [participant] = await db
        .select({ id: participantsTable.id, checkedInAt: participantsTable.checkedInAt })
        .from(participantsTable)
        .where(eq(participantsTable.id, participantId))
        .limit(1);
      if (!participant) return { status: "NOT_FOUND" };

      const now = new Date().toISOString();
      const res = await db
        .update(participantsTable)
        .set({ checkedInAt: now })
        .where(and(eq(participantsTable.id, participantId), sql`${participantsTable.checkedInAt} is null`))
        .run();

      if (changed(res) === 0) {
        return { status: "ALREADY_CHECKED_IN", checkedInAt: participant.checkedInAt ?? now };
      }
      await db
        .insert(checkInsTable)
        .values({ id: crypto.randomUUID(), participantId, staffId, checkedInAt: now });
      return { status: "CHECKED_IN", checkedInAt: now };
    },

    async cancelCheckIn(participantId: string) {
      await db.batch([
        db
          .update(participantsTable)
          .set({ checkedInAt: null })
          .where(eq(participantsTable.id, participantId)),
        db.delete(checkInsTable).where(eq(checkInsTable.participantId, participantId)),
      ]);
    },

    async updateParticipant(
      participantId: string,
      input: { name: string; phone: string },
    ): Promise<AdminParticipantUpdateResult> {
      const [current] = await db
        .select({ eventId: participantsTable.eventId })
        .from(participantsTable)
        .where(eq(participantsTable.id, participantId))
        .limit(1);
      if (!current) return { status: "NOT_FOUND" };

      const normalizedPhone = normalizePhone(input.phone);
      const phoneLookupHash = await lookup(normalizedPhone);

      const [dup] = await db
        .select({ id: participantsTable.id })
        .from(participantsTable)
        .where(
          and(
            eq(participantsTable.eventId, current.eventId),
            eq(participantsTable.phoneLookupHash, phoneLookupHash),
            ne(participantsTable.id, participantId),
          ),
        )
        .limit(1);
      if (dup) return { status: "DUPLICATE_PHONE" };

      const [encName, encPhone] = await Promise.all([enc(input.name), enc(normalizedPhone)]);
      await db
        .update(participantsTable)
        .set({ name: encName, phone: encPhone, phoneLookupHash })
        .where(eq(participantsTable.id, participantId));
      return { status: "UPDATED" };
    },

    async updateCheckInTime(
      participantId: string,
      staffId: string,
      checkedInAt: Date,
    ): Promise<{ status: "UPDATED" | "NOT_FOUND" }> {
      const [participant] = await db
        .select({ id: participantsTable.id })
        .from(participantsTable)
        .where(eq(participantsTable.id, participantId))
        .limit(1);
      if (!participant) return { status: "NOT_FOUND" };

      const iso = checkedInAt.toISOString();
      await db.batch([
        db
          .update(participantsTable)
          .set({ checkedInAt: iso })
          .where(eq(participantsTable.id, participantId)),
        db.delete(checkInsTable).where(eq(checkInsTable.participantId, participantId)),
        db
          .insert(checkInsTable)
          .values({ id: crypto.randomUUID(), participantId, staffId, checkedInAt: iso }),
      ]);
      return { status: "UPDATED" };
    },

    async remove(participantId: string) {
      const [row] = await db
        .select({
          eventId: participantsTable.eventId,
          schoolCode: participantsTable.schoolCode,
        })
        .from(participantsTable)
        .where(eq(participantsTable.id, participantId))
        .limit(1);

      await db.batch([
        db.delete(checkInsTable).where(eq(checkInsTable.participantId, participantId)),
        db.delete(answersTable).where(eq(answersTable.participantId, participantId)),
        db.delete(participantsTable).where(eq(participantsTable.id, participantId)),
      ]);

      // 삭제한 만큼 대학 정원을 돌려준다.
      if (row?.schoolCode) {
        await db
          .update(eventSchoolsTable)
          .set({ issuedCount: sql`${eventSchoolsTable.issuedCount} - 1` })
          .where(
            and(
              eq(eventSchoolsTable.eventId, row.eventId),
              eq(eventSchoolsTable.code, row.schoolCode),
              gt(eventSchoolsTable.issuedCount, 0),
            ),
          );
      }
    },

    async getEventStats(eventId: string, schoolCode?: string): Promise<AdminEventStats> {
      const today = todayDateString();
      const checkedInExpr = sql<number>`sum(case when ${participantsTable.checkedInAt} is not null then 1 else 0 end)`;

      const [totals] = await db
        .select({
          total: sql<number>`count(*)`,
          checkedIn: checkedInExpr,
          marketing: sql<number>`sum(case when ${participantsTable.marketingAgreed} = 1 then 1 else 0 end)`,
          pending: sql<number>`sum(case when ${participantsTable.notificationStatus} = 'PENDING' then 1 else 0 end)`,
          sent: sql<number>`sum(case when ${participantsTable.notificationStatus} = 'SENT' then 1 else 0 end)`,
          failed: sql<number>`sum(case when ${participantsTable.notificationStatus} = 'FAILED' then 1 else 0 end)`,
        })
        .from(participantsTable)
        .where(and(eq(participantsTable.eventId, eventId), schoolFilter(schoolCode)));

      const [todayRow] = await db
        .select({ total: sql<number>`count(*)`, checkedIn: checkedInExpr })
        .from(participantsTable)
        .where(
          and(
            eq(participantsTable.eventId, eventId),
            eq(kstDate(participantsTable.createdAt), today),
            schoolFilter(schoolCode),
          ),
        );

      return {
        totalParticipants: Number(totals?.total ?? 0),
        totalCheckedIn: Number(totals?.checkedIn ?? 0),
        todayParticipants: Number(todayRow?.total ?? 0),
        todayCheckedIn: Number(todayRow?.checkedIn ?? 0),
        marketingAgreed: Number(totals?.marketing ?? 0),
        notification: {
          PENDING: Number(totals?.pending ?? 0),
          SENT: Number(totals?.sent ?? 0),
          FAILED: Number(totals?.failed ?? 0),
        },
      };
    },

    async getAnswerCounts(eventId: string, schoolCode?: string): Promise<AnswerCount[]> {
      const rows = await db
        .select({
          questionId: answersTable.questionId,
          choice: answersTable.answer,
          count: sql<number>`count(*)`,
        })
        .from(answersTable)
        .innerJoin(participantsTable, eq(answersTable.participantId, participantsTable.id))
        .where(and(eq(participantsTable.eventId, eventId), schoolFilter(schoolCode)))
        .groupBy(answersTable.questionId, answersTable.answer);
      return rows.map((r) => ({ questionId: r.questionId, choice: r.choice, count: Number(r.count) }));
    },

    async getAnswerCountsByDate(eventId: string, schoolCode?: string) {
      const d = kstDate(participantsTable.createdAt);
      const rows = await db
        .select({
          date: d,
          questionId: answersTable.questionId,
          choice: answersTable.answer,
          count: sql<number>`count(*)`,
        })
        .from(answersTable)
        .innerJoin(participantsTable, eq(answersTable.participantId, participantsTable.id))
        .where(and(eq(participantsTable.eventId, eventId), schoolFilter(schoolCode)))
        .groupBy(d, answersTable.questionId, answersTable.answer)
        .orderBy(d);
      return rows.map((r) => ({
        date: String(r.date),
        questionId: r.questionId,
        choice: r.choice,
        count: Number(r.count),
      }));
    },

    async getAnswerCountsBySchool(eventId: string) {
      const rows = await db
        .select({
          schoolCode: participantsTable.schoolCode,
          questionId: answersTable.questionId,
          choice: answersTable.answer,
          count: sql<number>`count(*)`,
        })
        .from(answersTable)
        .innerJoin(participantsTable, eq(answersTable.participantId, participantsTable.id))
        .where(eq(participantsTable.eventId, eventId))
        .groupBy(participantsTable.schoolCode, answersTable.questionId, answersTable.answer);
      return rows.map((r) => ({
        schoolCode: r.schoolCode ?? "",
        questionId: r.questionId,
        choice: r.choice,
        count: Number(r.count),
      }));
    },

    /** 참여자 전체 + 설문 응답 (내보내기용) */
    async listAllForExport(eventId: string, schoolCode?: string) {
      const rows = await db
        .select()
        .from(participantsTable)
        .where(and(eq(participantsTable.eventId, eventId), schoolFilter(schoolCode)))
        .orderBy(desc(participantsTable.createdAt));
      if (rows.length === 0) return [];

      const answerRows = await db
        .select({
          participantId: answersTable.participantId,
          questionId: answersTable.questionId,
          answer: answersTable.answer,
        })
        .from(answersTable)
        .innerJoin(participantsTable, eq(answersTable.participantId, participantsTable.id))
        .where(and(eq(participantsTable.eventId, eventId), schoolFilter(schoolCode)));

      const byParticipant = new Map<string, Record<string, string>>();
      for (const a of answerRows) {
        const bucket = byParticipant.get(a.participantId) ?? {};
        bucket[a.questionId] = a.answer;
        byParticipant.set(a.participantId, bucket);
      }

      const summaries = await hydrate(rows);
      return summaries.map((p) => ({ ...p, answers: byParticipant.get(p.id) ?? {} }));
    },

    async getDailyStats(eventId: string, schoolCode?: string): Promise<AdminDailyStat[]> {
      const d = kstDate(participantsTable.createdAt);
      const rows = await db
        .select({
          date: d,
          registered: sql<number>`count(*)`,
          checkedIn: sql<number>`sum(case when ${participantsTable.checkedInAt} is not null then 1 else 0 end)`,
        })
        .from(participantsTable)
        .where(and(eq(participantsTable.eventId, eventId), schoolFilter(schoolCode)))
        .groupBy(d)
        .orderBy(desc(d));
      return rows.map((r) => ({
        date: String(r.date),
        registered: Number(r.registered),
        checkedIn: Number(r.checkedIn),
      }));
    },

    async getSchoolStats(eventId: string): Promise<AdminSchoolStat[]> {
      // registered 는 실제 행 수, remaining 은 issued_count 기준이라 둘이 다르면 정합성 문제다.
      const rows = await db
        .select({
          code: eventSchoolsTable.code,
          linkCode: eventSchoolsTable.linkCode,
          name: eventSchoolsTable.name,
          capacity: eventSchoolsTable.capacity,
          issued: eventSchoolsTable.issuedCount,
          active: eventSchoolsTable.active,
          endAt: eventSchoolsTable.endAt,
          registered: sql<number>`count(${participantsTable.id})`,
          checkedIn: sql<number>`sum(case when ${participantsTable.checkedInAt} is not null then 1 else 0 end)`,
        })
        .from(eventSchoolsTable)
        .leftJoin(
          participantsTable,
          and(
            eq(participantsTable.eventId, eventSchoolsTable.eventId),
            eq(participantsTable.schoolCode, eventSchoolsTable.code),
          ),
        )
        .where(eq(eventSchoolsTable.eventId, eventId))
        .groupBy(eventSchoolsTable.code)
        .orderBy(eventSchoolsTable.sortOrder);

      return rows.map((r) => ({
        code: r.code,
        linkCode: r.linkCode,
        name: r.name,
        capacity: Number(r.capacity),
        registered: Number(r.registered ?? 0),
        remaining: Math.max(0, Number(r.capacity) - Number(r.issued)),
        checkedIn: Number(r.checkedIn ?? 0),
        active: Boolean(r.active),
        endAt: r.endAt,
      }));
    },
  };
}
