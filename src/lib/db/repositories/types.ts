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

/** 링크 코드로 해석한 배포 채널(대학). code 는 서버 내부에서만 쓴다. */
export interface ResolvedSchool {
  code: string;
  name: string;
  capacity: number;
  issuedCount: number;
  /** 모집 마감 시각 (ISO 8601 UTC). null 이면 기한 없음. */
  endAt: string | null;
}

/** 문항별 선택지 응답 수 */
export interface AnswerCount {
  questionId: string;
  choice: string;
  count: number;
}

/** 참가자 저장소 */
export interface ParticipantRepository {
  /**
   * 대학 정원을 원자적으로 확보한 뒤 참가자를 생성한다.
   * 실패(FULL, INVALID_SCHOOL, DUPLICATE_PHONE) 시 정원을 소모하지 않는다.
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
  /** 배포 링크 코드를 대학으로 해석한다. 없거나 비활성이면 null. */
  findSchoolByLinkCode(eventId: string, linkCode: string): Promise<ResolvedSchool | null>;
  updateNotificationStatus(participantId: string, status: NotificationStatus): Promise<void>;
  updateQrImageUrl(participantId: string, qrImageUrl: string): Promise<void>;
  /** 입장 처리. 동시 스캔에도 한 번만 성공한다. */
  atomicCheckIn(input: { qrTokenHash: string; eventId: string; staffId: string }): Promise<CheckInResult>;
  countCheckedInToday(eventId: string): Promise<number>;
  /** 패스 페이지 폴링용 상태. 없으면 null. */
  getParticipantStatus(participantId: string): Promise<{
    checkedIn: boolean;
    qrImageUrl: string | null;
    qrToken: string | null;
    /** 설문 답변 라벨 (추천 루틴 산출용) */
    answers: string[];
    /** 평문 이름. 입장 처리된 경우에만 채운다. */
    name: string | null;
  } | null>;

  // 관리자/스태프
  listByEventAndDate(
    eventId: string,
    date: string,
    schoolCode?: string,
  ): Promise<AdminParticipantSummary[]>;
  /**
   * 행사(또는 대학) 명단을 최신 등록순으로 페이지 조회한다. page 는 1부터.
   * checkedIn 은 페이지와 무관한 필터 전체의 입장 인원이다.
   */
  listPaged(
    eventId: string,
    page: number,
    pageSize: number,
    schoolCode?: string,
  ): Promise<{ participants: AdminParticipantSummary[]; total: number; checkedIn: number }>;
  /** 이름·전화번호 부분 일치 또는 고객번호 검색. 최신 등록순, 최대 100건. */
  searchParticipants(eventId: string, query: string): Promise<AdminParticipantSummary[]>;
  /** 해당일(KST) 입장 완료자. checkedInAt 최신순. */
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
  /** 입장 시각 수동 보정 */
  updateCheckInTime(
    participantId: string,
    staffId: string,
    checkedInAt: Date,
  ): Promise<{ status: "UPDATED" | "NOT_FOUND" }>;

  // 관리자 통계. schoolCode 를 생략하면 행사 전체를 집계한다.
  getEventStats(eventId: string, schoolCode?: string): Promise<AdminEventStats>;
  /** 문항 × 선택지별 응답 수 */
  getAnswerCounts(eventId: string, schoolCode?: string): Promise<AnswerCount[]>;
  /** 등록일(KST) × 문항 × 선택지별 응답 수. 응답이 있는 날짜만 포함한다. */
  getAnswerCountsByDate(
    eventId: string,
    schoolCode?: string,
  ): Promise<(AnswerCount & { date: string })[]>;
  /** 대학 × 문항 × 선택지별 응답 수 */
  getAnswerCountsBySchool(eventId: string): Promise<(AnswerCount & { schoolCode: string })[]>;
  /** 참여자 전체 + 문항별 응답 */
  listAllForExport(
    eventId: string,
    schoolCode?: string,
  ): Promise<(AdminParticipantSummary & { answers: Record<string, string> })[]>;
  /** 등록일(KST)별 참여/입장 인원. 최신일 순. */
  getDailyStats(eventId: string, schoolCode?: string): Promise<AdminDailyStat[]>;
  /** 대학별 발급/입장 현황 */
  getSchoolStats(eventId: string): Promise<AdminSchoolStat[]>;
  /** 대학별 모집 마감 시각/정원 수정 */
  updateSchoolSettings(
    eventId: string,
    code: string,
    input: { endAt: string | null; capacity: number },
  ): Promise<{ status: "UPDATED" | "NOT_FOUND" }>;
}

/** events 테이블 행. 정적 설정은 src/lib/data/event.ts 에 있다. */
export interface StoredEvent {
  id: string;
  slug: string;
  name: string;
  status: EventStatus;
  startAt: string | null;
  endAt: string | null;
}

/** 행사 메타와 공개 기간 */
export interface EventRepository {
  findBySlug(slug: string): Promise<StoredEvent | null>;
  findById(id: string): Promise<StoredEvent | null>;
  /** 공개 기간 갱신. null 은 제한 없음. */
  updatePeriod(eventId: string, period: EventPeriod): Promise<void>;
}

export interface StaffRepository {
  findByUsername(username: string): Promise<Staff | null>;
  /** 직원이 담당하는 행사 목록 */
  listAssignedEvents(staffId: string): Promise<EventSummary[]>;
}
