import { useCallback, useEffect, useState } from "react";
import { ALL_SCHOOLS } from "@/components/admin/admin-school-filter";
import type { ConsoleApiBase } from "@/client/hooks/use-admin-event";
import type { AdminParticipantSummary } from "@/types/participant";

export const PARTICIPANTS_PAGE_SIZE = 20;

export type AdminParticipantListState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; participants: AdminParticipantSummary[]; total: number };

/** 참여자 관리 화면: 대학별 전체 명단 페이지 조회 + 수정/삭제 액션. */
export function useAdminParticipantList(
  eventId: string | undefined,
  apiBase: ConsoleApiBase,
) {
  const [school, setSchoolState] = useState<string>(ALL_SCHOOLS);
  const [page, setPage] = useState(1);
  const [state, setState] = useState<AdminParticipantListState>({ status: "loading" });
  const [actionError, setActionError] = useState<string | null>(null);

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
      pageSize: String(PARTICIPANTS_PAGE_SIZE),
    });
    fetch(`${apiBase}/events/${encodeURIComponent(eventId)}/participants/paged?${params}`)
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) throw new Error("failed to load participants");
        const data = (await res.json()) as { participants: AdminParticipantSummary[]; total: number };
        if (cancelled) return;
        // 마지막 페이지의 마지막 사람을 지우면 빈 페이지가 된다 — 실제 마지막 페이지로 당긴다.
        const lastPage = Math.max(1, Math.ceil(data.total / PARTICIPANTS_PAGE_SIZE));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setState({ status: "ready", participants: data.participants, total: data.total });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [eventId, apiBase, school, page]);

  useEffect(() => reload(), [reload]);

  async function removeParticipant(participantId: string) {
    setActionError(null);
    const res = await fetch(`${apiBase}/participants/${participantId}`, { method: "DELETE" });
    if (!res.ok) {
      setActionError("삭제에 실패했어요.");
      return;
    }
    reload();
  }

  async function updateParticipant(
    participantId: string,
    input: { name: string; phone: string },
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    setActionError(null);
    const res = await fetch(`${apiBase}/participants/${participantId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (res.status === 409) {
      return { ok: false, message: "이미 이 행사에 같은 번호로 등록된 참여자가 있어요." };
    }
    if (!res.ok) return { ok: false, message: "수정에 실패했어요." };
    reload();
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
    removeParticipant,
    updateParticipant,
  };
}
