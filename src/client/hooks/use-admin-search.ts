import { useCallback, useEffect, useRef, useState } from "react";
import type { ConsoleApiBase } from "@/client/hooks/use-admin-event";
import type { AdminParticipantSummary } from "@/types/participant";

export type AdminSearchState =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "ready"; participants: AdminParticipantSummary[] }
  | { status: "error" };

/** 성("김") 한 글자 검색을 허용한다. */
const MIN_QUERY_LENGTH = 1;
/** 검색 한 번이 전체 참가자를 복호화하므로 입력이 멈춘 뒤에만 조회한다. */
const DEBOUNCE_MS = 400;

/**
 * 행사 전체 검색 (이름·전화번호 부분 일치, 고객번호).
 * 늦게 도착한 이전 응답을 무시하도록 요청마다 일련번호를 붙인다.
 */
export function useAdminSearch(eventId: string, apiBase: ConsoleApiBase) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<AdminSearchState>({ status: "idle" });
  const latest = useRef(0);
  /** 마지막으로 조회한 검색어 (공백만 바뀐 입력은 다시 조회하지 않는다) */
  const lastQuery = useRef<string | null>(null);
  const queryRef = useRef(query);
  queryRef.current = query;

  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN_QUERY_LENGTH) {
      lastQuery.current = null;
      setState({ status: "idle" });
      return;
    }
    // 같은 검색어면 다시 조회하지 않는다.
    if (q === lastQuery.current && state.status === "ready") return;

    setState({ status: "searching" });
    const seq = ++latest.current;
    const timer = window.setTimeout(() => {
      fetch(
        `${apiBase}/events/${encodeURIComponent(eventId)}/search?q=${encodeURIComponent(q)}`,
      )
        .then(async (res) => {
          if (seq !== latest.current) return;
          if (!res.ok) throw new Error("search failed");
          const data = (await res.json()) as { participants: AdminParticipantSummary[] };
          lastQuery.current = q;
          setState({ status: "ready", participants: data.participants });
        })
        .catch(() => {
          if (seq === latest.current) setState({ status: "error" });
        });
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  // state 는 중복 조회 판단에만 쓰므로 의존성에서 뺀다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, apiBase, query]);

  const clear = useCallback(() => setQuery(""), []);

  /** 액션 직후 검색 결과의 한 항목을 즉시 갱신한다. */
  const patch = useCallback((participantId: string, fields: Partial<AdminParticipantSummary>) => {
    setState((prev) =>
      prev.status === "ready"
        ? {
            status: "ready",
            participants: prev.participants.map((p) => (p.id === participantId ? { ...p, ...fields } : p)),
          }
        : prev,
    );
  }, []);

  /** 로딩 표시 없이 현재 검색 결과를 다시 받아온다. 그사이 검색어가 바뀌면 버린다. */
  const refresh = useCallback(() => {
    const q = lastQuery.current;
    // 대기 중이거나 진행 중인 새 검색이 있으면 건드리지 않는다.
    if (!q || q !== queryRef.current.trim()) return;
    const seq = ++latest.current;
    fetch(`${apiBase}/events/${encodeURIComponent(eventId)}/search?q=${encodeURIComponent(q)}`)
      .then(async (res) => {
        if (seq !== latest.current || !res.ok) return;
        const data = (await res.json()) as { participants: AdminParticipantSummary[] };
        if (seq === latest.current) setState({ status: "ready", participants: data.participants });
      })
      .catch(() => {
        // 로컬 반영은 이미 끝났으므로 무시한다.
      });
  }, [eventId, apiBase]);

  return {
    query,
    setQuery,
    clear,
    state,
    patch,
    refresh,
    isSearching: query.trim().length >= MIN_QUERY_LENGTH,
  };
}
