import { useEffect, useState } from "react";
import type { AdminPublicSurveyDailyStat } from "@/types/admin";

export type AdminPublicSurveyDailyState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; daily: AdminPublicSurveyDailyStat[] };

/** 관리자 공개 설문 일자별 응답 인원: GET /api/admin/events/:eventId/public-survey-daily */
export function useAdminPublicSurveyDaily(eventId: string | undefined): AdminPublicSurveyDailyState {
  const [state, setState] = useState<AdminPublicSurveyDailyState>({ status: "loading" });

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    setState({ status: "loading" });

    fetch(`/api/admin/events/${encodeURIComponent(eventId)}/public-survey-daily`)
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) throw new Error("failed to load public survey daily stats");
        const data = (await res.json()) as { daily: AdminPublicSurveyDailyStat[] };
        setState({ status: "ready", daily: data.daily });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [eventId]);

  return state;
}
