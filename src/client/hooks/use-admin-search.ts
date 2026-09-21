import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminParticipantSummary } from "@/types/participant";

export type AdminSearchState =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "ready"; participants: AdminParticipantSummary[] }
  | { status: "error" };

/** 한 글자부터 검색한다 — 성("김")만으로 훑는 경우가 실제로 많다. */
const MIN_QUERY_LENGTH = 1;
/** 타이핑 중 매 글자마다 조회하지 않도록 잠깐 기다린다. */
const DEBOUNCE_MS = 300;

/**
 * 현장 검색 — 이름/전화번호 부분 일치, 고객번호 4자리로 행사 전체에서 찾는다.
 *
 * 날짜 목록과 달리 기간 제한이 없다. 행사 당일 입구에 선 참가자가 며칠 전에
 * 등록했을 수 있기 때문이다.
 *
 * 응답 순서가 뒤집히는 경우(느린 요청이 늦게 도착)를 막으려고 요청마다 일련번호를
 * 붙이고 최신 것만 반영한다.
 */
export function useAdminSearch(eventId: string) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<AdminSearchState>({ status: "idle" });
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN_QUERY_LENGTH) {
      setState({ status: "idle" });
      return;
    }

    setState({ status: "searching" });
    const seq = ++latest.current;
    const timer = window.setTimeout(() => {
      fetch(
        `/api/admin/events/${encodeURIComponent(eventId)}/search?q=${encodeURIComponent(q)}`,
      )
        .then(async (res) => {
          if (seq !== latest.current) return;
          if (!res.ok) throw new Error("search failed");
          const data = (await res.json()) as { participants: AdminParticipantSummary[] };
          setState({ status: "ready", participants: data.participants });
        })
        .catch(() => {
          if (seq === latest.current) setState({ status: "error" });
        });
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [eventId, query]);

  const clear = useCallback(() => setQuery(""), []);

  return { query, setQuery, clear, state, isSearching: query.trim().length >= MIN_QUERY_LENGTH };
}
