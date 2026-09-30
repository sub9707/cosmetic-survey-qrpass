import { LANG_LABELS, LANGS, useCustomerText, useLang } from "@/lib/i18n/customer";
import { cn } from "@/lib/utils";

/**
 * default — 모바일 고객 화면(PageContainer) 크기
 * canvas  — 810x1440 캔버스 기준 크기 (입장 후 결과 화면)
 */
type ToggleSize = "default" | "canvas";

const BUTTON_SIZE: Record<ToggleSize, string> = {
  default: "h-8 px-[clamp(8px,2.6cqw,14px)] text-[clamp(11.5px,3.1cqw,15px)]",
  canvas: "h-14 px-5 text-[22px]",
};

/** 고객 화면 언어 선택 (한/중/일/영). 고른 언어는 설문 → 제출 → 패스 화면까지 이어진다. */
export function LangToggle({ className, size = "default" }: { className?: string; size?: ToggleSize }) {
  const [lang, setLang] = useLang();
  const text = useCustomerText();

  return (
    <div
      role="group"
      aria-label={text.languageLabel}
      className={cn(
        "flex gap-0.5 rounded-full bg-white/90 p-1 shadow-[0_4px_14px_-6px_var(--event-primary)] ring-1 ring-event-primary/20 backdrop-blur-sm",
        className,
      )}
    >
      {LANGS.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
          className={cn(
            "flex items-center rounded-full font-semibold transition-colors active:scale-95",
            BUTTON_SIZE[size],
            lang === code
              ? "bg-event-primary text-event-primary-foreground"
              : "text-event-primary/70 hover:bg-event-primary-soft",
          )}
        >
          {LANG_LABELS[code]}
        </button>
      ))}
    </div>
  );
}
