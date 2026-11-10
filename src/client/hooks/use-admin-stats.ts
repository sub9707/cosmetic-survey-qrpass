import { useEffect, useState } from "react";
import { ALL_SCHOOLS } from "@/components/admin/admin-school-filter";
import type { AdminEventStats, AdminQuestionStat, AdminSchoolStat } from "@/types/admin";

export type AdminStatsState =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      stats: AdminEventStats;
      questions: AdminQuestionStat[];
      /** 필터와 무관하게 행사 전체 기준 */
      schools: AdminSchoolStat[];
    };

/** GET /api/admin/events/:eventId/stats. school 이 "all" 이면 행사 전체를 집계한다. */
export function useAdminStats(
  eventId: string | undefined,
  school: string = ALL_SCHOOLS,
  /** 값이 바뀌면 다시 조회한다. */
  refreshKey = 0,
): AdminStatsState {
  const [state, setState] = useState<AdminStatsState>({ status: "loading" });

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    setState({ status: "loading" });

    fetch(`/api/admin/events/${encodeURIComponent(eventId)}/stats?school=${encodeURIComponent(school)}`)
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) throw new Error("failed to load stats");
        const data = (await res.json()) as {
          stats: AdminEventStats;
          questions: AdminQuestionStat[];
          schools: AdminSchoolStat[];
        };
        setState({
          status: "ready",
          stats: data.stats,
          questions: data.questions,
          schools: data.schools ?? [],
        });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [eventId, school, refreshKey]);

  return state;
}
