import type { AdminSchoolStat } from "@/types/admin";
import { cn } from "@/lib/utils";

export const ALL_SCHOOLS = "all";

/** 대학 필터 칩. 값은 내부 슬러그(linkCode 아님)이며 "all" 은 행사 전체다. */
export function AdminSchoolFilter({
  schools,
  value,
  onChange,
}: {
  schools: AdminSchoolStat[];
  value: string;
  onChange: (next: string) => void;
}) {
  if (schools.length === 0) return null;

  const options = [{ code: ALL_SCHOOLS, name: "전체" }, ...schools];
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <div className="flex w-max gap-1.5">
        {options.map((o) => (
          <button
            key={o.code}
            type="button"
            onClick={() => onChange(o.code)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              value === o.code
                ? "border-primary bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted",
            )}
          >
            {o.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 좁은 화면용 셀렉트 */
export function AdminSchoolSelect({
  schools,
  value,
  onChange,
  className,
}: {
  schools: AdminSchoolStat[];
  value: string;
  onChange: (next: string) => void;
  className?: string;
}) {
  if (schools.length === 0) return null;

  return (
    <select
      aria-label="대학 필터"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-9 rounded-md border bg-transparent px-2 text-sm shadow-xs outline-none focus-visible:border-ring",
        className,
      )}
    >
      <option value={ALL_SCHOOLS}>전체 대학</option>
      {schools.map((s) => (
        <option key={s.code} value={s.code}>
          {s.name}
        </option>
      ))}
    </select>
  );
}
