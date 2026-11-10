import { cn } from "@/lib/utils";
import type { ChoiceLabel } from "@/lib/constants";
import type { ChoiceEmphasis } from "@/types/event";

interface ChoiceOptionProps {
  label: ChoiceLabel;
  text: string;
  emphasis?: ChoiceEmphasis;
  selected: boolean;
  onSelect: () => void;
}

/** 설문 선택지. 줄바꿈(\n) 단위로 렌더링하고 emphasis 로 지정한 줄을 강조한다. */
export function ChoiceOption({
  label,
  text,
  emphasis = "first",
  selected,
  onSelect,
}: ChoiceOptionProps) {
  const [firstLine, ...restLines] = text.split("\n");
  const lines = [`${label}. ${firstLine}`, ...restLines];
  const boldIndex = emphasis === "last" ? lines.length - 1 : 0;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        // 문항이 바뀌어도 버튼 위치가 흔들리지 않도록 최소 높이를 고정한다.
        "flex min-h-18 w-full items-center justify-center rounded-lg border px-4 py-3.5 md:min-h-23 md:px-6 md:py-4 short:min-h-15 short:py-2.5",
        "text-center text-[clamp(13px,3.7cqw,19px)] leading-[1.6] font-normal",
        "transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.99]",
        selected
          ? "border-event-primary bg-event-primary text-event-primary-foreground"
          : "border-event-primary/50 bg-background text-foreground hover:bg-event-primary-soft",
      )}
    >
      <span>
        {lines.map((line, i) => (
          <span key={line} className={cn("block", i === boldIndex && "font-bold")}>
            {line}
          </span>
        ))}
      </span>
    </button>
  );
}
