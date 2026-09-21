import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminSchoolSelect } from "@/components/admin/admin-school-filter";
import { AdminSearchBox } from "@/components/admin/admin-search-box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminCheckInTimeDialog } from "@/components/admin/admin-check-in-time-dialog";
import { useAdminEvent } from "@/client/hooks/use-admin-event";
import { useAdminParticipants } from "@/client/hooks/use-admin-participants";
import { useAdminSearch } from "@/client/hooks/use-admin-search";
import type { AdminParticipantSummary } from "@/types/participant";

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
}

export default function AdminCheckInsPage() {
  const { event, schools } = useAdminEvent();
  const { date, setDate, school, setSchool, state, actionError, checkIn, cancelCheckIn, updateCheckInTime } =
    useAdminParticipants(event.id);
  const [editing, setEditing] = useState<AdminParticipantSummary | null>(null);

  const search = useAdminSearch(event.id);

  // 현장에서는 며칠 전 등록자가 입구에 온다 — 검색 중에는 날짜 필터를 무시한다.
  const searching = search.isSearching;
  const participants = searching
    ? search.state.status === "ready"
      ? search.state.participants
      : []
    : state.status === "ready"
      ? state.participants
      : [];
  const loading = searching ? search.state.status === "searching" : state.status !== "ready";
  const checkedInCount = participants.filter((p) => p.checkedInAt).length;

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-bold">입장 처리 관리</h2>

      <AdminSearchBox
        id="check-ins-search"
        value={search.query}
        onChange={search.setQuery}
        onClear={search.clear}
      />

      {!searching && (
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="check-in-date">날짜</Label>
            <Input
              id="check-in-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <AdminSchoolSelect schools={schools} value={school} onChange={setSchool} />
        </div>
      )}

      {actionError && <p className="text-sm text-destructive">{actionError}</p>}

      {loading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {searching ? "찾는 중…" : "불러오는 중…"}
        </p>
      ) : searching && search.state.status === "error" ? (
        <p className="py-10 text-center text-sm text-destructive">검색에 실패했어요.</p>
      ) : participants.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {searching
            ? "일치하는 참여자가 없어요."
            : "해당 날짜에 등록된 참여자가 없어요."}
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {searching ? "검색 결과 " : ""}
            {participants.length}명 중 <span className="font-medium text-foreground">{checkedInCount}명</span> 입장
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
                      {isCheckedIn ? `입장 ${formatTime(p.checkedInAt!)}` : "미입장"}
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
