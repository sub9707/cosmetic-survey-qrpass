import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ALL_SCHOOLS } from "@/components/admin/admin-school-filter";
import { cn } from "@/lib/utils";

interface ExportItem {
  label: string;
  hint: string;
  path: string;
  /** 대학 필터(?school=)를 붙일 수 있는 파일인지 */
  scopedBySchool?: boolean;
}

const EXPORTS: ExportItem[] = [
  {
    label: "일자별 참여/입장",
    hint: "날짜별 등록·입장 인원과 입장률",
    path: "daily.csv",
    scopedBySchool: true,
  },
  {
    label: "일자별 문항 응답 분포",
    hint: "진행된 날짜까지, 문항별 A~D 응답 수",
    path: "daily-answers.csv",
    scopedBySchool: true,
  },
  {
    label: "대학별 문항 응답 분포",
    hint: "대학별 문항 응답 수와 비율 (개인 식별 정보 없음)",
    path: "school-answers.csv",
  },
  {
    label: "대학별 발급 현황",
    hint: "대학별 발급·정원·잔여·입장률",
    path: "schools.csv",
  },
  {
    label: "참여자 전체 명단",
    hint: "이름·연락처·설문 응답 포함 — 취급 주의",
    path: "participants.csv",
    scopedBySchool: true,
  },
];

/**
 * 엑셀 내보내기 모음.
 *
 * 각 파일을 따로 내려받는다 — CSV 는 시트를 여러 개 담을 수 없어서, 한 파일에
 * 억지로 합치면 엑셀에서 오히려 다루기 나빠진다. 필요하면 엑셀에서 시트로 붙이면 된다.
 */
export function AdminExportLinks({ eventId, school }: { eventId: string; school?: string }) {
  const href = (item: ExportItem) => {
    const base = `/api/admin/events/${encodeURIComponent(eventId)}/${item.path}`;
    return item.scopedBySchool && school && school !== ALL_SCHOOLS
      ? `${base}?school=${encodeURIComponent(school)}`
      : base;
  };

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-bold">엑셀 다운로드</h2>
      <div className="flex flex-col gap-2">
        {EXPORTS.map((item) => (
          <a
            key={item.path}
            href={href(item)}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-auto justify-start gap-3 px-3 py-2.5 text-left",
            )}
          >
            <Download className="size-4 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{item.label}</span>
              <span className="block text-xs font-normal text-muted-foreground">{item.hint}</span>
            </span>
          </a>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        대학 필터를 선택하면 해당 대학만 받아집니다 (대학별 파일 2종은 항상 전체).
      </p>
    </section>
  );
}
