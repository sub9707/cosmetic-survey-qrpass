import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation, useParams } from "react-router-dom";
import { AdminBottomNav } from "@/components/admin/admin-bottom-nav";
import { LogoutButton } from "@/components/shared/logout-button";
import type { AdminOutletContext } from "@/client/hooks/use-admin-event";
import { ROUTES } from "@/lib/constants";
import type { AdminSchoolStat } from "@/types/admin";
import type { EventSummary } from "@/types/event";

type State =
  | { status: "loading" }
  | { status: "unauthorized" }
  /** 403: 관리자가 아님 */
  | { status: "forbidden" }
  | { status: "not-found" }
  | { status: "ready"; event: EventSummary; schools: AdminSchoolStat[] };

/** 관리자 셸. 세션과 담당 행사를 확인하고 하위 라우트에 행사 정보를 내려준다. */
export default function AdminLayout() {
  const { eventId = "" } = useParams();
  const location = useLocation();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });

    fetch("/api/admin/events")
      .then(async (res) => {
        if (cancelled) return;
        // 403 을 로그인으로 돌려보내면 스태프 계정이 로그인 루프에 빠진다.
        if (res.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        if (res.status === 401) {
          setState({ status: "unauthorized" });
          return;
        }
        if (!res.ok) throw new Error("failed to load events");
        const events = (await res.json()) as EventSummary[];
        const event = events.find((e) => e.id === eventId);
        if (!event) {
          setState({ status: "not-found" });
          return;
        }
        // 대학 목록은 모든 탭이 공유한다.
        const schoolsRes = await fetch(
          `/api/admin/events/${encodeURIComponent(event.id)}/schools`,
        );
        if (cancelled) return;
        const schools = schoolsRes.ok
          ? ((await schoolsRes.json()) as { schools: AdminSchoolStat[] }).schools
          : [];
        setState({ status: "ready", event, schools });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "unauthorized" });
      });

    return () => {
      cancelled = true;
    };
  }, [eventId]);

  if (state.status === "loading") return null;
  if (state.status === "forbidden") return <Navigate to="/staff" replace />;
  if (state.status === "unauthorized") {
    return (
      <Navigate
        to={`${ROUTES.adminLogin}?next=${encodeURIComponent(location.pathname)}`}
        replace
      />
    );
  }
  if (state.status === "not-found") return <Navigate to="/not-found" replace />;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-x-hidden">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b bg-background/95 px-4 py-3 backdrop-blur">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">관리자</p>
          <h1 className="truncate text-base font-bold">{state.event.name}</h1>
        </div>
        <LogoutButton redirectTo={ROUTES.adminLogin} />
      </header>
      <main className="min-w-0 flex-1 px-4 pt-4 pb-24">
        <Outlet
          context={
            {
              event: state.event,
              schools: state.schools,
              apiBase: "/api/admin",
            } satisfies AdminOutletContext
          }
        />
      </main>
      <AdminBottomNav eventId={state.event.id} />
    </div>
  );
}
