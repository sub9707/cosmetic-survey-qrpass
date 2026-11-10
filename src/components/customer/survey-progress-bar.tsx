import { cn } from "@/lib/utils";

/** 문항 진행률 (current 는 0부터) */
export function SurveyProgressBar({ total, current }: { total: number; current: number }) {
  return (
    <div
      className="flex w-full gap-1"
      role="progressbar"
      aria-valuenow={current + 1}
      aria-valuemax={total}
    >
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          className={cn(
            "h-1 flex-1 rounded-full transition-colors duration-300",
            i <= current ? "bg-event-primary" : "bg-event-primary-soft",
          )}
        />
      ))}
    </div>
  );
}
