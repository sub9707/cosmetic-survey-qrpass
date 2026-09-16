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

/**
 * 설문 4지선다 옵션 하나. 시안처럼 라벨("A.")을 본문 첫 줄에 이어 붙이고 전체를
 * 가운데 정렬하며, 선택 시 이벤트 테마 색으로 가득 채워진다.
 *
 * 줄바꿈(\n)은 줄마다 block 으로 렌더링해서 데이터가 의도한 위치에서 정확히 끊기고,
 * 그중 한 줄만 굵게 강조한다 (어느 줄인지는 emphasis 가 결정).
 */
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
        // min-h: 선택지 텍스트 길이가 문항마다 달라도 버튼 높이를 일정하게 유지해서
        // 화면 내 4개 버튼의 위치가 문항이 바뀌어도 흔들리지 않게 한다.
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
