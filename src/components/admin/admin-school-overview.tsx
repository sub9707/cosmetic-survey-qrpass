import { ExternalLink } from "lucide-react";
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
import { ROUTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { AdminSchoolStat } from "@/types/admin";

function rate(part: number, total: number): string {
  return total > 0 ? `${((part / total) * 100).toFixed(1)}%` : "-";
}

/** 대학별 발급/입장 현황 표 — 필터와 무관하게 항상 행사 전체를 보여준다. */
export function AdminSchoolOverview({ schools }: { schools: AdminSchoolStat[] }) {
  if (schools.length === 0) return null;

  const sum = (pick: (s: AdminSchoolStat) => number) => schools.reduce((t, s) => t + pick(s), 0);
  const totalRegistered = sum((s) => s.registered);
  const totalCheckedIn = sum((s) => s.checkedIn);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>대학</TableHead>
          <TableHead className="text-right">발급</TableHead>
          <TableHead className="text-right">잔여</TableHead>
          <TableHead className="text-right">입장</TableHead>
          <TableHead className="text-right">입장률</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {schools.map((s) => (
          <TableRow key={s.code}>
            <TableCell className="min-w-0">
              <span className="block truncate">{s.name}</span>
              {/* 정원 소진율은 막대로 — 어느 학교가 먼저 차는지 한눈에 보이게 */}
              <span className="mt-1 block h-1.5 w-full overflow-hidden rounded bg-muted">
                <span
                  className="block h-full rounded bg-primary"
                  style={{
                    width: s.capacity > 0 ? `${Math.min(100, (s.registered / s.capacity) * 100)}%` : "0%",
                  }}
                />
              </span>
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {s.registered}
              <span className="text-muted-foreground">/{s.capacity}</span>
            </TableCell>
            <TableCell className="text-right tabular-nums">{s.remaining}</TableCell>
            <TableCell className="text-right tabular-nums">{s.checkedIn}</TableCell>
            <TableCell className="text-right tabular-nums">
              {rate(s.checkedIn, s.registered)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>합계</TableCell>
          <TableCell className="text-right tabular-nums">
            {totalRegistered}
            <span className="text-muted-foreground">/{sum((s) => s.capacity)}</span>
          </TableCell>
          <TableCell className="text-right tabular-nums">{sum((s) => s.remaining)}</TableCell>
          <TableCell className="text-right tabular-nums">{totalCheckedIn}</TableCell>
          <TableCell className="text-right tabular-nums">
            {rate(totalCheckedIn, totalRegistered)}
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

/**
 * 커뮤니티에 배포할 링크 목록.
 *
 * 링크 코드는 학교를 유추할 수 없게 만든 값이라, 어느 링크를 어느 커뮤니티에 뿌려야 하는지는
 * 이 화면에서만 확인할 수 있다. 모집을 닫은(active=false) 대학은 링크를 노출하지 않는다.
 */
export function AdminSchoolLinks({
  eventSlug,
  schools,
}: {
  eventSlug: string;
  schools: AdminSchoolStat[];
}) {
  const active = schools.filter((s) => s.active);
  if (active.length === 0) return null;

  const origin = typeof window === "undefined" ? "" : window.location.origin;

  return (
    <div className="space-y-2">
      {active.map((s) => {
        const url = `${origin}${ROUTES.eventSchool(eventSlug, s.linkCode)}`;
        return (
          <div key={s.code} className="flex items-center gap-2 rounded-lg border p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{s.name}</p>
              <p className="truncate text-xs text-muted-foreground">{url}</p>
            </div>
            {/* 복사 대신 새 창으로 열어 실제 고객 화면을 바로 확인한다. */}
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}
            >
              <ExternalLink />
              새 창에서 열기
            </a>
          </div>
        );
      })}
    </div>
  );
}
