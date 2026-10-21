import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** 엑셀 다운로드 — 설문 응답 분포 통계 파일 하나. */
export function AdminExportLinks({ eventId }: { eventId: string }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-bold">엑셀 다운로드</h2>
      <a
        href={`/api/admin/events/${encodeURIComponent(eventId)}/survey-distribution.xlsx`}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-auto justify-start gap-3 px-3 py-2.5 text-left",
        )}
      >
        <Download className="size-4 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">설문 응답 분포 통계</span>
          <span className="block text-xs font-normal text-muted-foreground">
            학교별 사전설문·QR·키오스크 응답 인원과 문항별 분포
          </span>
        </span>
      </a>
    </section>
  );
}
