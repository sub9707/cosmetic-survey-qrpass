import { Download } from "lucide-react";
import { useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ALL_SCHOOLS, AdminSchoolSelect } from "@/components/admin/admin-school-filter";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAdminEvent } from "@/client/hooks/use-admin-event";
import { useAdminDaily } from "@/client/hooks/use-admin-daily";
import { useAdminPublicSurveyDaily } from "@/client/hooks/use-admin-public-survey-daily";
import { cn } from "@/lib/utils";

function rate(part: number, total: number): string {
  return total > 0 ? `${((part / total) * 100).toFixed(1)}%` : "-";
}

export default function AdminDailyPage() {
  const { event, schools } = useAdminEvent();
  const [school, setSchool] = useState<string>(ALL_SCHOOLS);
  const [refreshKey, setRefreshKey] = useState(0);
  const state = useAdminDaily(event.id, school, refreshKey);

  return (
    <div className="space-y-8">
      <AdminPageHeader title="일자별" onRefresh={() => setRefreshKey((k) => k + 1)} />

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">일자별 참여 인원</h2>
          <a
            href={`/api/admin/events/${encodeURIComponent(event.id)}/daily.csv?school=${encodeURIComponent(school)}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}
          >
            <Download />
            엑셀 다운로드
          </a>
        </div>

        <AdminSchoolSelect
          schools={schools}
          value={school}
          onChange={setSchool}
          className="w-full"
        />

        {state.status === "loading" && (
          <p className="py-10 text-center text-sm text-muted-foreground">불러오는 중…</p>
        )}
        {state.status === "error" && (
          <p className="py-10 text-center text-sm text-destructive">불러오지 못했어요.</p>
        )}
        {state.status === "ready" &&
          (state.daily.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">아직 참여 기록이 없어요.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>날짜</TableHead>
                  <TableHead className="text-right">등록</TableHead>
                  <TableHead className="text-right">입장</TableHead>
                  <TableHead className="text-right">입장률</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {state.daily.map((d) => (
                  <TableRow key={d.date}>
                    <TableCell className="tabular-nums">{d.date}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.registered}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.checkedIn}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {rate(d.checkedIn, d.registered)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>합계</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {state.daily.reduce((s, d) => s + d.registered, 0)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {state.daily.reduce((s, d) => s + d.checkedIn, 0)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {rate(
                      state.daily.reduce((s, d) => s + d.checkedIn, 0),
                      state.daily.reduce((s, d) => s + d.registered, 0),
                    )}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          ))}
      </div>

      <PublicSurveyDailySection eventId={event.id} refreshKey={refreshKey} />
    </div>
  );
}

/** 현장 공개 설문 일자별 응답 인원. 행사·대학과 무관하게 전체 응답 기준이다. */
function PublicSurveyDailySection({ eventId, refreshKey }: { eventId: string; refreshKey: number }) {
  const state = useAdminPublicSurveyDaily(eventId, refreshKey);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold">현장 설문 응답 인원</h2>
        <a
          href={`/api/admin/events/${encodeURIComponent(eventId)}/public-survey-daily.csv`}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}
        >
          <Download />
          엑셀 다운로드
        </a>
      </div>

      {state.status === "loading" && (
        <p className="py-10 text-center text-sm text-muted-foreground">불러오는 중…</p>
      )}
      {state.status === "error" && (
        <p className="py-10 text-center text-sm text-destructive">불러오지 못했어요.</p>
      )}
      {state.status === "ready" &&
        (state.daily.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">아직 응답이 없어요.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>날짜</TableHead>
                <TableHead className="text-right">응답</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.daily.map((d) => (
                <TableRow key={d.date}>
                  <TableCell className="tabular-nums">{d.date}</TableCell>
                  <TableCell className="text-right tabular-nums">{d.count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>합계</TableCell>
                <TableCell className="text-right tabular-nums">
                  {state.daily.reduce((s, d) => s + d.count, 0)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        ))}
    </div>
  );
}
