import { useEffect, useState } from "react";
import type { EventDetail, SchoolCapacity } from "@/types/event";

export type EventQueryState =
  | { status: "loading" }
  | { status: "ready"; event: EventDetail }
  | { status: "not-found" };

export type EventSchoolQueryState =
  | { status: "loading" }
  | {
      status: "ready";
      event: EventDetail;
      school: SchoolCapacity;
      /** 등록 폼의 봇 방지 위젯용 공개 키. 미설정이면 null. */
      turnstileSiteKey: string | null;
    }
  | { status: "not-found" };

function load<T>(url: string, setState: (s: T) => void, notFound: T, toState: (json: unknown) => T) {
  let cancelled = false;
  fetch(url)
    .then(async (res) => {
      if (cancelled) return;
      if (!res.ok) {
        setState(notFound);
        return;
      }
      setState(toState(await res.json()));
    })
    .catch(() => {
      if (!cancelled) setState(notFound);
    });
  return () => {
    cancelled = true;
  };
}

/** 행사 메타만 필요한 화면(발급된 패스 확인)용: GET /api/events/:slug */
export function useEvent(eventSlug: string | undefined): EventQueryState {
  const [state, setState] = useState<EventQueryState>({ status: "loading" });

  useEffect(() => {
    if (!eventSlug) return;
    setState({ status: "loading" });
    return load<EventQueryState>(
      `/api/events/${encodeURIComponent(eventSlug)}`,
      setState,
      { status: "not-found" },
      (json) => ({ status: "ready", event: json as EventDetail }),
    );
  }, [eventSlug]);

  return state;
}

/**
 * 고객 퍼널(랜딩/설문/완료)용: GET /api/events/:slug/u/:linkCode.
 * 잘못된 링크 코드와 존재하지 않는 행사는 서버가 똑같이 404로 돌려주므로
 * 여기서도 구분하지 않는다 — 유효한 코드를 찾아 헤매기 어렵게 하기 위함.
 */
export function useEventSchool(
  eventSlug: string | undefined,
  linkCode: string | undefined,
): EventSchoolQueryState {
  const [state, setState] = useState<EventSchoolQueryState>({ status: "loading" });

  useEffect(() => {
    if (!eventSlug || !linkCode) {
      setState({ status: "not-found" });
      return;
    }
    setState({ status: "loading" });
    return load<EventSchoolQueryState>(
      `/api/events/${encodeURIComponent(eventSlug)}/u/${encodeURIComponent(linkCode)}`,
      setState,
      { status: "not-found" },
      (json) => {
        const { school, turnstileSiteKey, ...event } = json as EventDetail & {
          school: SchoolCapacity;
          turnstileSiteKey: string | null;
        };
        return { status: "ready", event, school, turnstileSiteKey: turnstileSiteKey ?? null };
      },
    );
  }, [eventSlug, linkCode]);

  return state;
}
