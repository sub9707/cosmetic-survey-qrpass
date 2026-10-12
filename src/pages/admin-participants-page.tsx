import { useState } from "react";
import { AdminParticipantCard } from "@/components/admin/admin-participant-card";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminParticipantEditDialog } from "@/components/admin/admin-participant-edit-dialog";
import { AdminSchoolFilter } from "@/components/admin/admin-school-filter";
import { AdminSearchBox } from "@/components/admin/admin-search-box";
import { ALL_SCHOOLS } from "@/components/admin/admin-school-filter";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminEvent } from "@/client/hooks/use-admin-event";
import {
  PARTICIPANTS_PAGE_SIZE,
  useAdminParticipantList,
} from "@/client/hooks/use-admin-participant-list";
import { useAdminSearch } from "@/client/hooks/use-admin-search";
import type { AdminParticipantSummary } from "@/types/participant";

export default function AdminParticipantsPage() {
  const { event, schools, apiBase } = useAdminEvent();
  const {
    school,
    setSchool,
    page,
    setPage,
    state,
    actionError,
    reload,
    removeParticipant,
    updateParticipant,
  } = useAdminParticipantList(event.id, apiBase);
  const [editing, setEditing] = useState<AdminParticipantSummary | null>(null);
  const search = useAdminSearch(event.id, apiBase);

  // 검색 중에는 대학 필터/페이지를 무시하고 검색 결과만 보여준다.
  const searching = search.isSearching;
  const list = searching
    ? search.state.status === "ready"
      ? search.state.participants
      : []
    : state.status === "ready"
      ? state.participants
      : [];
  const loading = searching ? search.state.status === "searching" : state.status === "loading";
  const failed = searching ? search.state.status === "error" : state.status === "error";
  const total = state.status === "ready" ? state.total : 0;
  const totalPages = Math.max(1, Math.ceil(total / PARTICIPANTS_PAGE_SIZE));

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="참여자 관리"
        onRefresh={() => {
          reload();
          search.refresh();
        }}
      >
        {/* 페이지와 무관하게 전체 명단을 받는다 (대학 필터만 반영). 개인정보 일괄 반출이라 관리자만. */}
        {apiBase === "/api/admin" && (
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
        )}
      </AdminPageHeader>

      <AdminSearchBox
        id="participants-search"
        value={search.query}
        onChange={search.setQuery}
        onClear={search.clear}
      />

      {!searching && (
        <AdminSchoolFilter schools={schools} value={school} onChange={setSchool} />
      )}

      {actionError && <p className="text-sm text-destructive">{actionError}</p>}

      {loading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {searching ? "찾는 중…" : "불러오는 중…"}
        </p>
      ) : failed ? (
        <p className="py-10 text-center text-sm text-destructive">
          {searching ? "검색에 실패했어요." : "목록을 불러오지 못했어요."}
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {searching ? `검색 결과 ${list.length}명` : `총 ${total}명`}
          </p>
          {list.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {searching
                ? "일치하는 참여자가 없어요."
                : "등록된 참여자가 없어요."}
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

      <AdminParticipantEditDialog
        participant={editing}
        onClose={() => setEditing(null)}
        onSubmit={updateParticipant}
      />
    </div>
  );
}
