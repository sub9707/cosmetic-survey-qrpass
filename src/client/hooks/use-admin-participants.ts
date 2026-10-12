import { useCallback, useEffect, useRef, useState } from "react";
import { ALL_SCHOOLS } from "@/components/admin/admin-school-filter";
import type { ConsoleApiBase } from "@/client/hooks/use-admin-event";
import type { AdminCheckInResult } from "@/types/check-in";
import type { AdminParticipantSummary } from "@/types/participant";

export const CHECK_INS_PAGE_SIZE = 20;

export type AdminParticipantsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; participants: AdminParticipantSummary[]; total: number; checkedIn: number };

type ActionResult = { ok: true } | { ok: false; message: string };

/**
 * 입장 처리 관리: 등록일과 무관하게 대학별(또는 전체) 명단을 페이지 단위로 조회하고,
 * 입장 확인/취소/시각 수정 액션을 제공한다.
 *
 * 날짜로 거르지 않는 이유: 현장 입구에는 며칠 전에 신청한 사람이 온다.
 *
 * 액션이 성공하면 onPatched 로 바뀐 값을 알려 화면(목록·검색 결과)을 즉시 고치고,
 * 처리자 이름 등 서버 값은 뒤에서 조용히 다시 받아온다.
 */
export function useAdminParticipants(
  eventId: string | undefined,
  apiBase: ConsoleApiBase,
  onPatched?: (participantId: string, fields: Partial<AdminParticipantSummary>) => void,
) {
  const [school, setSchoolState] = useState<string>(ALL_SCHOOLS);
  const [page, setPage] = useState(1);
  const [state, setState] = useState<AdminParticipantsState>({ status: "loading" });
  const [actionError, setActionError] = useState<string | null>(null);
  const onPatchedRef = useRef(onPatched);
  onPatchedRef.current = onPatched;

  const setSchool = useCallback((value: string) => {
    setSchoolState(value);
    setPage(1);
  }, []);

  const reload = useCallback(() => {
    if (!eventId) return;
    let cancelled = false;
    setState((prev) => (prev.status === "ready" ? prev : { status: "loading" }));

    const params = new URLSearchParams({
      school,
      page: String(page),
      pageSize: String(CHECK_INS_PAGE_SIZE),
    });
    fetch(`${apiBase}/events/${encodeURIComponent(eventId)}/participants/paged?${params}`)
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) throw new Error("failed to load participants");
        const data = (await res.json()) as {
          participants: AdminParticipantSummary[];
          total: number;
          checkedIn: number;
        };
        if (cancelled) return;
        const lastPage = Math.max(1, Math.ceil(data.total / CHECK_INS_PAGE_SIZE));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setState({ status: "ready", ...data });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [eventId, apiBase, school, page]);

  useEffect(() => reload(), [reload]);

  /** 목록 한 사람을 즉시 고치고(입장 인원 수도 함께), 알림 후 서버 값으로 다시 맞춘다. */
  function applyPatch(participantId: string, fields: Partial<AdminParticipantSummary>) {
    setState((prev) => {
      if (prev.status !== "ready") return prev;
      let checkedIn = prev.checkedIn;
      const participants = prev.participants.map((p) => {
        if (p.id !== participantId) return p;
        const next = { ...p, ...fields };
        checkedIn += Number(Boolean(next.checkedInAt)) - Number(Boolean(p.checkedInAt));
        return next;
      });
      return { ...prev, participants, checkedIn };
    });
    onPatchedRef.current?.(participantId, fields);
    reload();
  }

  async function checkIn(participantId: string) {
    setActionError(null);
    const res = await fetch(`${apiBase}/participants/${participantId}/check-in`, { method: "POST" });
    if (!res.ok) {
      setActionError("입장 확인 처리에 실패했어요.");
      return;
    }
    const data = (await res.json().catch(() => null)) as AdminCheckInResult | null;
    applyPatch(participantId, {
      checkedInAt: data && "checkedInAt" in data ? data.checkedInAt : new Date().toISOString(),
    });
  }

  async function cancelCheckIn(participantId: string) {
    setActionError(null);
    const res = await fetch(`${apiBase}/participants/${participantId}/check-in/cancel`, { method: "POST" });
    if (!res.ok) {
      setActionError("입장 취소 처리에 실패했어요.");
      return;
    }
    applyPatch(participantId, { checkedInAt: null, checkedInByName: null });
  }

  /** checkedInAtIso: 표준 ISO 문자열 (호출부에서 로컬 입력값을 변환해 전달) */
  async function updateCheckInTime(participantId: string, checkedInAtIso: string): Promise<ActionResult> {
    setActionError(null);
    const res = await fetch(`${apiBase}/participants/${participantId}/check-in`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checkedInAt: checkedInAtIso }),
    });
    if (!res.ok) return { ok: false, message: "입장 시각 수정에 실패했어요." };
    applyPatch(participantId, { checkedInAt: checkedInAtIso });
    return { ok: true };
  }

  return {
    school,
    setSchool,
    page,
    setPage,
    state,
    actionError,
    reload,
    checkIn,
    cancelCheckIn,
    updateCheckInTime,
  };
}
