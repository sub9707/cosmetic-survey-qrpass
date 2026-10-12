import { useCallback, useEffect, useRef, useState } from "react";
import type { ConsoleApiBase } from "@/client/hooks/use-admin-event";
import type { AdminParticipantSummary } from "@/types/participant";

export type AdminSearchState =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "ready"; participants: AdminParticipantSummary[] }
  | { status: "error" };

/** 한 글자부터 검색한다 — 성("김")만으로 훑는 경우가 실제로 많다. */
const MIN_QUERY_LENGTH = 1;
/**
 * 타이핑이 멈춘 뒤에만 조회한다.
 *
 * 쓰로틀이 아니라 디바운스인 이유: 중간 입력("김" -> "김서" -> "김서연")의 결과는
 * 버려질 값이라 보낼 이유가 없다. 검색 한 번이 행사 참가자 전체를 복호화하며
 * 훑으므로(8,000명 기준 약 500ms) 낭비 비용이 작지 않다.
 */
const DEBOUNCE_MS = 400;

/**
 * 현장 검색 — 이름/전화번호 부분 일치, 고객번호 4자리로 행사 전체에서 찾는다.
 *
 * 날짜 목록과 달리 기간 제한이 없다. 행사 당일 입구에 선 참가자가 며칠 전에
 * 등록했을 수 있기 때문이다.
 *
 * 응답 순서가 뒤집히는 경우(느린 요청이 늦게 도착)를 막으려고 요청마다 일련번호를
 * 붙이고 최신 것만 반영한다.
 */
export function useAdminSearch(eventId: string, apiBase: ConsoleApiBase) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<AdminSearchState>({ status: "idle" });
  const latest = useRef(0);
  /** 직전에 실제로 조회한 검색어. 앞뒤 공백만 바뀐 입력으로 다시 쏘지 않는다. */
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
    // 같은 검색어면 이미 화면에 결과가 있다 — 다시 훑지 않는다.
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
  // state 는 중복 조회 판단에만 쓰므로 의존성에 넣지 않는다 (넣으면 매 응답마다 재실행된다).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, apiBase, query]);

  const clear = useCallback(() => setQuery(""), []);

  /** 입장 처리 등 액션 직후 결과 목록의 한 사람만 바로 고친다 (재조회를 기다리지 않게). */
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

  /**
   * 화면에 떠 있는 검색 결과를 "찾는 중" 표시 없이 다시 받아온다 (처리자 이름 등 서버 값 반영용).
   * 그사이 검색어가 바뀌었으면 새 검색이 우선이므로 결과를 버린다.
   */
  const refresh = useCallback(() => {
    const q = lastQuery.current;
    // 입력 중인 검색어가 아직 조회 전이면(디바운스 대기·요청 중) 그 검색을 끊지 않는다.
    if (!q || q !== queryRef.current.trim()) return;
    const seq = ++latest.current;
    fetch(`${apiBase}/events/${encodeURIComponent(eventId)}/search?q=${encodeURIComponent(q)}`)
      .then(async (res) => {
        if (seq !== latest.current || !res.ok) return;
        const data = (await res.json()) as { participants: AdminParticipantSummary[] };
        if (seq === latest.current) setState({ status: "ready", participants: data.participants });
      })
      .catch(() => {
        // 로컬 반영은 이미 끝났다 — 조용히 무시한다.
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
