import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSchoolFilter } from "@/components/admin/admin-school-filter";
import { AdminSearchBox } from "@/components/admin/admin-search-box";
import { AdminCheckInTimeDialog } from "@/components/admin/admin-check-in-time-dialog";
import { useAdminEvent } from "@/client/hooks/use-admin-event";
import { CHECK_INS_PAGE_SIZE, useAdminParticipants } from "@/client/hooks/use-admin-participants";
import { useAdminSearch } from "@/client/hooks/use-admin-search";
import type { AdminParticipantSummary } from "@/types/participant";

/** 등록일이 여러 날에 걸쳐 있으므로 입장 시각에 날짜도 붙인다 (예: 9/29 14:05). */
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${d.getMonth() + 1}/${d.getDate()} ${time}`;
}

export default function AdminCheckInsPage() {
  const { event, schools, apiBase } = useAdminEvent();
  const search = useAdminSearch(event.id, apiBase);
  // 입장 처리 결과를 검색 결과에도 즉시 반영한다 — 현장에서는 주로 검색해서 처리하므로,
  // 목록만 다시 받으면 검색 화면은 새로고침 전까지 "미입장"으로 남는다.
  const {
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
  } = useAdminParticipants(event.id, apiBase, (participantId, fields) => {
    search.patch(participantId, fields);
    search.refresh();
  });
  const [editing, setEditing] = useState<AdminParticipantSummary | null>(null);

  // 명단은 등록일과 무관하게 대학으로만 거른다 — 현장 입구에는 며칠 전 신청자도 온다.
  // 검색 중에는 대학 필터도 무시하고 행사 전체에서 찾는다.
  const searching = search.isSearching;
  const participants = searching
    ? search.state.status === "ready"
      ? search.state.participants
      : []
    : state.status === "ready"
      ? state.participants
      : [];
  const loading = searching ? search.state.status === "searching" : state.status === "loading";
  const failed = searching ? search.state.status === "error" : state.status === "error";
  const total = searching ? participants.length : state.status === "ready" ? state.total : 0;
  const checkedInCount = searching
    ? participants.filter((p) => p.checkedInAt).length
    : state.status === "ready"
      ? state.checkedIn
      : 0;
  const totalPages = Math.max(1, Math.ceil((state.status === "ready" ? state.total : 0) / CHECK_INS_PAGE_SIZE));

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="입장 처리 관리"
        onRefresh={() => {
          reload();
          search.refresh();
        }}
      />

      <AdminSearchBox
        id="check-ins-search"
        value={search.query}
        onChange={search.setQuery}
        onClear={search.clear}
      />

      {!searching && <AdminSchoolFilter schools={schools} value={school} onChange={setSchool} />}

      {actionError && <p className="text-sm text-destructive">{actionError}</p>}

      {loading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {searching ? "찾는 중…" : "불러오는 중…"}
        </p>
      ) : failed ? (
        <p className="py-10 text-center text-sm text-destructive">
          {searching ? "검색에 실패했어요." : "목록을 불러오지 못했어요."}
        </p>
      ) : participants.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {searching ? "일치하는 참여자가 없어요." : "등록된 참여자가 없어요."}
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {searching ? "검색 결과 " : ""}
            {total}명 중 <span className="font-medium text-foreground">{checkedInCount}명</span> 입장
          </p>
          <div className="flex flex-col gap-2">
            {participants.map((p) => {
              const isCheckedIn = Boolean(p.checkedInAt);
              return (
                <div key={p.id} className="flex flex-col gap-2 rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{p.name}</p>
                      <p className="truncate text-sm text-muted-foreground">{p.phone}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {schools.find((s) => s.code === p.schoolCode)?.name ?? "대학 미지정"}
                      </p>
                      {isCheckedIn && (
                        <p className="truncate text-xs text-muted-foreground">
                          처리: {p.checkedInByName ?? "-"}
                        </p>
                      )}
                    </div>
                    <Badge variant={isCheckedIn ? "default" : "outline"} className="shrink-0">
                      {isCheckedIn ? `입장 ${formatDateTime(p.checkedInAt!)}` : "미입장"}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isCheckedIn ? (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => setEditing(p)}
                        >
                          시각 수정
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => cancelCheckIn(p.id)}
                        >
                          입장 취소
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => checkIn(p.id)}
                      >
                        입장 확인
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {!searching && totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                aria-label="이전 페이지"
              >
                <ChevronLeft />
              </Button>
              <span className="text-sm tabular-nums text-muted-foreground">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                aria-label="다음 페이지"
              >
                <ChevronRight />
              </Button>
            </div>
          )}
        </>
      )}

      <AdminCheckInTimeDialog
        participant={editing}
        onClose={() => setEditing(null)}
        onSubmit={updateCheckInTime}
      />
    </div>
  );
}
