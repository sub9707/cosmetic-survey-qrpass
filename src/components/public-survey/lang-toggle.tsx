import { Link } from "react-router-dom";
import { SURVEY_PATHS, useSurveyContent, type SurveyLang } from "@/lib/public-survey/content";
import { cn } from "@/lib/utils";

// 각 언어 사용자가 자기 언어를 바로 알아보도록 그 언어로 적는다 (키오스크와 같다).
const OPTIONS: { lang: SurveyLang; label: string }[] = [
  { lang: "ko", label: "한국어" },
  { lang: "zh", label: "中文" },
  { lang: "ja", label: "日本語" },
  { lang: "en", label: "English" },
];

/** 한/중/일/영 페이지 전환 (810px 캔버스 기준 크기). 언어별로 주소가 따로라 링크로 옮겨 간다. */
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
