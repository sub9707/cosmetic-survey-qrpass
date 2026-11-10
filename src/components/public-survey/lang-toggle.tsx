import { Link } from "react-router-dom";
import { SURVEY_PATHS, useSurveyContent, type SurveyLang } from "@/lib/public-survey/content";
import { cn } from "@/lib/utils";

// 언어 이름은 해당 언어로 표기한다.
const OPTIONS: { lang: SurveyLang; label: string }[] = [
  { lang: "ko", label: "한국어" },
  { lang: "zh", label: "中文" },
  { lang: "ja", label: "日本語" },
  { lang: "en", label: "English" },
];

/** 언어별 페이지로 이동하는 언어 선택 */
export function LangToggle({ className }: { className?: string }) {
  const { lang } = useSurveyContent();

  return (
    <nav
      aria-label="Language"
      className={cn(
        "flex rounded-full border-2 border-event-primary/30 bg-white/90 p-1 shadow-[0_6px_18px_-10px_var(--event-primary)]",
        className,
      )}
    >
      {OPTIONS.map((option) => (
        <Link
          key={option.lang}
          to={SURVEY_PATHS[option.lang]}
          replace
          aria-current={option.lang === lang ? "page" : undefined}
          className={cn(
            "flex h-12 items-center justify-center rounded-full px-4 text-[18px] font-semibold transition-colors",
            option.lang === lang
              ? "bg-event-primary text-event-primary-foreground"
              : "text-event-primary/60 active:bg-event-primary-soft",
          )}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}
