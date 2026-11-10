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

/** 대학별 발급/입장 현황 (필터와 무관하게 행사 전체) */
export function AdminSchoolOverview({ schools }: { schools: AdminSchoolStat[] }) {
  if (schools.length === 0) return null;

  const sum = (pick: (s: AdminSchoolStat) => number) => schools.reduce((t, s) => t + pick(s), 0);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>대학</TableHead>
          <TableHead className="text-right">잔여</TableHead>
          <TableHead className="text-right">입장</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {schools.map((s) => (
          <TableRow key={s.code}>
            <TableCell className="min-w-0">
              <span className="block truncate">{s.name}</span>
              <span className="mt-1 block h-1.5 w-full overflow-hidden rounded bg-muted">
                <span
                  className="block h-full rounded bg-primary"
                  style={{
                    width: s.capacity > 0 ? `${Math.min(100, (s.registered / s.capacity) * 100)}%` : "0%",
                  }}
                />
              </span>
            </TableCell>
            <TableCell className="text-right tabular-nums">{s.remaining}</TableCell>
            <TableCell className="text-right tabular-nums">{s.checkedIn}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>합계</TableCell>
          <TableCell className="text-right tabular-nums">{sum((s) => s.remaining)}</TableCell>
          <TableCell className="text-right tabular-nums">{sum((s) => s.checkedIn)}</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

/** 대학별 배포 링크 목록. 비활성 대학은 제외한다. */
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
