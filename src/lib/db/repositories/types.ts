import type { NotificationStatus } from "@/lib/constants";
import type { AdminDailyStat, AdminEventStats, AdminSchoolStat } from "@/types/admin";
import type { AdminCheckInResult, CheckInResult } from "@/types/check-in";
import type { AdminParticipantSummary, Participant, ParticipantInput } from "@/types/participant";
import type { Staff } from "@/types/staff";
import type { EventSummary } from "@/types/event";
import type { EventStatus } from "@/lib/constants";
import type { EventPeriod } from "@/lib/utils/event-period";

/** 관리자 참여자 정보 수정 결과 */
export type AdminParticipantUpdateResult =
  | { status: "UPDATED" }
  | { status: "NOT_FOUND" }
  | { status: "DUPLICATE_PHONE" };

/** 링크 코드로 해석한 배포 채널(대학). 내부 슬러그 code 는 여기서부터 서버 내부에서만 돈다. */
export interface ResolvedSchool {
  code: string;
  name: string;
  capacity: number;
  issuedCount: number;
  /** 이 채널의 모집 마감 시각 (ISO 8601 UTC). null 이면 기한 없음. */
  endAt: string | null;
}

/** 설문 문항 하나에 대한 선택지별 응답 수 (문항 텍스트는 호출부에서 붙인다) */
export interface AnswerCount {
  questionId: string;
  choice: string;
  count: number;
}

/**
 * 참가자 저장소 인터페이스. 홈랩(MySQL)과 이후 Workers(Postgres/Supabase)가
 * 같은 인터페이스를 구현하고, 호출부(API 라우트)는 구현체를 몰라도 되게 한다.
 * (draft-modular-coral.md §3 Repository 패턴)
 */
export interface ParticipantRepository {
  /**
   * 소속 대학(event_schools)의 정원이 남아있을 때만 정원을 원자적으로 확보한 뒤 참가자를 생성한다.
   * 정원 초과 시 FULL, 학교가 없거나 비활성이면 INVALID_SCHOOL,
   * 같은 행사에 이미 같은 전화번호로 등록된 참가자가 있으면 DUPLICATE_PHONE을 반환한다.
   * 어느 실패든 참가자를 만들지 않으며 정원도 소모하지 않는다.
   */
  createIfCapacityAvailable(
    input: ParticipantInput,
    qrToken: string,
    qrTokenHash: string,
  ): Promise<
    | { status: "CREATED"; participant: Participant }
    | { status: "FULL" }
    | { status: "INVALID_SCHOOL" }
    | { status: "DUPLICATE_PHONE" }
  >;
  /**
   * 배포 링크의 불투명 코드를 대학으로 해석한다. 없거나 비활성이면 null.
   * 공개 화면(랜딩/설문/완료)과 등록 POST가 모두 이 경로만 쓴다.
   */
  findSchoolByLinkCode(eventId: string, linkCode: string): Promise<ResolvedSchool | null>;
  updateNotificationStatus(participantId: string, status: NotificationStatus): Promise<void>;
  updateQrImageUrl(participantId: string, qrImageUrl: string): Promise<void>;
  /** 원자적 입장 처리 (draft.md §10 — 동시 스캔에도 한 번만 성공해야 한다) */
  atomicCheckIn(input: { qrTokenHash: string; eventId: string; staffId: string }): Promise<CheckInResult>;
  countCheckedInToday(eventId: string): Promise<number>;
  /** 참가자 본인 화면(로그인 없음)의 입장 여부 + QR 폴링용. 없으면 null. */
  getParticipantStatus(participantId: string): Promise<{
    checkedIn: boolean;
    qrImageUrl: string | null;
    qrToken: string | null;
    /** 설문 답변 라벨(A~D) — 패스 화면의 추천 루틴 산출용 */
    answers: string[];
    /** 참가자 이름(평문). 입장 처리된 경우에만 채운다 — 결과 화면 머리말용. */
    name: string | null;
  } | null>;

  // ---- 관리자/스태프 (입장 취소/수동 확인/제거/일자별 조회) ----
  listByEventAndDate(
    eventId: string,
    date: string,
    schoolCode?: string,
  ): Promise<AdminParticipantSummary[]>;
  /**
   * 참여자/입장 관리 — 등록일과 무관한 행사(또는 대학) 전체 명단을 최신 등록순으로 페이지 단위 조회.
   * page 는 1부터. checkedIn 은 필터 전체(페이지 무관) 중 입장 완료 인원.
   */
  listPaged(
    eventId: string,
    page: number,
    pageSize: number,
    schoolCode?: string,
  ): Promise<{ participants: AdminParticipantSummary[]; total: number; checkedIn: number }>;
  /**
   * 현장 검색 — 날짜와 무관하게 행사 전체에서 이름/전화번호 부분 일치로 찾는다.
   * 고객번호(4자리)로도 찾을 수 있다. 결과는 최신 등록순, 최대 100건.
   */
  searchParticipants(eventId: string, query: string): Promise<AdminParticipantSummary[]>;
  /** 그 날(KST) '입장 완료된' 참가자만 (스태프 입장 명단). checkedInAt 최신순. */
  listCheckedInByDate(
    eventId: string,
    date: string,
    schoolCode?: string,
  ): Promise<AdminParticipantSummary[]>;
  manualCheckIn(participantId: string, staffId: string): Promise<AdminCheckInResult>;
  cancelCheckIn(participantId: string): Promise<void>;
  remove(participantId: string): Promise<void>;
  /** 이름/전화번호 수정. 같은 행사에 같은 번호가 이미 있으면 DUPLICATE_PHONE. */
  updateParticipant(
    participantId: string,
    input: { name: string; phone: string },
  ): Promise<AdminParticipantUpdateResult>;
  /** 입장 시각을 특정 시점으로 조정 (관리자 수기 보정). */
  updateCheckInTime(
    participantId: string,
    staffId: string,
    checkedInAt: Date,
  ): Promise<{ status: "UPDATED" | "NOT_FOUND" }>;

  // ---- 관리자 전용 (통계) ----
  // schoolCode 를 주면 그 대학만, 생략하면 행사 전체를 집계한다.
  getEventStats(eventId: string, schoolCode?: string): Promise<AdminEventStats>;
  /** 문항 id + 선택지별 응답 수 (문항 메타는 호출부에서 결합) */
  getAnswerCounts(eventId: string, schoolCode?: string): Promise<AnswerCount[]>;
  /** KST 등록일 기준 · 문항 · 선택지별 응답 수 (내보내기용). 응답이 있는 날짜만 나온다. */
  getAnswerCountsByDate(
    eventId: string,
    schoolCode?: string,
  ): Promise<(AnswerCount & { date: string })[]>;
  /** 대학 · 문항 · 선택지별 응답 수 (내보내기용). 개인 식별 정보는 포함하지 않는다. */
  getAnswerCountsBySchool(eventId: string): Promise<(AnswerCount & { schoolCode: string })[]>;
  /** 참여자 전체 + 문항별 응답 (내보내기용). 기간 제한 없음. */
  listAllForExport(
    eventId: string,
    schoolCode?: string,
  ): Promise<(AdminParticipantSummary & { answers: Record<string, string> })[]>;
  /** KST 등록일 기준 일자별 참여/입장 인원 (최신일 먼저) */
  getDailyStats(eventId: string, schoolCode?: string): Promise<AdminDailyStat[]>;
  /** 대학별 발급/입장 현황 (정원·잔여·마감일·배포 링크 코드 포함) */
  getSchoolStats(eventId: string): Promise<AdminSchoolStat[]>;
  /** 대학별 모집 마감 시각/정원 수정 (관리자 설정 화면). */
  updateSchoolSettings(
    eventId: string,
    code: string,
    input: { endAt: string | null; capacity: number },
  ): Promise<{ status: "UPDATED" | "NOT_FOUND" }>;
}

/** events 테이블에 저장된 행사 행. 문항/로고 등 정적 설정은 src/lib/data/event.ts 쪽에 있다. */
export interface StoredEvent {
  id: string;
  slug: string;
  name: string;
  status: EventStatus;
  startAt: string | null;
  endAt: string | null;
}

/**
 * 행사 메타 + 공개 기간. 기간은 관리자 화면에서 바꾸므로 정적 설정이 아니라 DB가 원본이다.
 */
export interface EventRepository {
  findBySlug(slug: string): Promise<StoredEvent | null>;
  findById(id: string): Promise<StoredEvent | null>;
  /** 공개 시작/종료 시각을 갱신한다. null 은 "제한 없음". */
  updatePeriod(eventId: string, period: EventPeriod): Promise<void>;
}

export interface StaffRepository {
  findByUsername(username: string): Promise<Staff | null>;
  /** 이 직원이 담당하는 행사 목록 (event_staff 연결) */
  listAssignedEvents(staffId: string): Promise<EventSummary[]>;
}
