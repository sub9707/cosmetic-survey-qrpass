import { Link } from "react-router-dom";
import { SURVEY_PATHS, useSurveyContent, type SurveyLang } from "@/lib/public-survey/content";
import { cn } from "@/lib/utils";

const OPTIONS: { lang: SurveyLang; label: string }[] = [
  { lang: "ko", label: "KO" },
  { lang: "en", label: "EN" },
];

/** 한국어/영어 페이지 전환 (810px 캔버스 기준 크기). 언어별로 주소가 따로라 링크로 옮겨 간다. */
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
            "flex h-14 min-w-[84px] items-center justify-center rounded-full px-5 text-[24px] font-bold tracking-wide transition-colors",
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
