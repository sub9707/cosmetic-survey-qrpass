import { useState } from "react";
import { AdminParticipantCard } from "@/components/admin/admin-participant-card";
import { AdminParticipantEditDialog } from "@/components/admin/admin-participant-edit-dialog";
import { AdminSchoolSelect } from "@/components/admin/admin-school-filter";
import { AdminSearchBox } from "@/components/admin/admin-search-box";
import { ALL_SCHOOLS } from "@/components/admin/admin-school-filter";
import { buttonVariants } from "@/components/ui/button";
import { Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminEvent } from "@/client/hooks/use-admin-event";
import { useAdminParticipants } from "@/client/hooks/use-admin-participants";
import { useAdminSearch } from "@/client/hooks/use-admin-search";
import type { AdminParticipantSummary } from "@/types/participant";

export default function AdminParticipantsPage() {
  const { event, schools } = useAdminEvent();
  const { date, setDate, school, setSchool, state, actionError, removeParticipant, updateParticipant } =
    useAdminParticipants(event.id);
  const [editing, setEditing] = useState<AdminParticipantSummary | null>(null);
  const search = useAdminSearch(event.id);

  // 검색 중에는 날짜/대학 필터를 무시하고 검색 결과만 보여준다 — 현장에서 찾는
  // 사람이 언제 등록했는지 모르기 때문이다.
  const searching = search.isSearching;
  const list = searching
    ? search.state.status === "ready"
      ? search.state.participants
      : []
    : state.status === "ready"
      ? state.participants
      : [];
  const loading = searching ? search.state.status === "searching" : state.status !== "ready";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold">참여자 관리</h2>
        {/* 날짜 필터와 무관하게 행사 전체 명단을 받는다 (대학 필터만 반영). */}
        <a
          href={
            `/api/admin/events/${encodeURIComponent(event.id)}/participants.csv` +
            (school && school !== ALL_SCHOOLS ? `?school=${encodeURIComponent(school)}` : "")
          }
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}
        >
          <Download />
          전체 명단
        </a>
      </div>

      <AdminSearchBox
        id="participants-search"
        value={search.query}
        onChange={search.setQuery}
        onClear={search.clear}
      />

      {!searching && (
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="admin-date">날짜</Label>
            <Input
              id="admin-date"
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
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {searching ? `검색 결과 ${list.length}명` : `${list.length}명`}
          </p>
          {list.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {searching
                ? "일치하는 참여자가 없어요."
                : "해당 날짜에 등록된 참여자가 없어요."}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {list.map((participant) => (
                <AdminParticipantCard
                  key={participant.id}
                  participant={participant}
                  schoolName={schools.find((s) => s.code === participant.schoolCode)?.name ?? null}
                  onEdit={() => setEditing(participant)}
                  onRemove={() => {
                    if (
                      window.confirm(`${participant.name} 참여자를 삭제할까요? 되돌릴 수 없어요.`)
                    ) {
                      removeParticipant(participant.id);
                    }
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}

      <AdminParticipantEditDialog
        participant={editing}
        onClose={() => setEditing(null)}
        onSubmit={updateParticipant}
      />
    </div>
  );
}
