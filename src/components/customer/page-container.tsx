import type { ReactNode } from "react";
import { useHtmlLang, useLang } from "@/lib/i18n/customer";
import { cn } from "@/lib/utils";

/**
 * 고객 화면 공통 레이아웃 (모바일 폭 + 상하단 브랜드 바).
 * - footnote: 유입 대학 표시. 본문을 밀지 않도록 우측 하단에 겹쳐 놓는다.
 * - bleed: 본문 가로 여백을 없앤다.
 */
export function PageContainer({
  children,
  footnote,
  bleed = false,
}: {
  children: ReactNode;
  footnote?: ReactNode;
  bleed?: boolean;
}) {
  const [lang] = useLang();
  useHtmlLang(lang);

  return (
    <div className="event-container relative">
      <div className="h-5 shrink-0 bg-event-primary md:h-7" />
      <main
        className={cn(
          "flex min-h-0 flex-1 flex-col justify-center",
          bleed ? "py-0" : "px-6 py-8 md:px-10 md:py-12 short:py-5",
        )}
      >
        {children}
      </main>
      {footnote && (
        // 아래 요소의 탭을 막지 않도록 pointer-events 를 끈다.
        <p className="pointer-events-none absolute right-2.5 bottom-5 z-10 text-right text-[clamp(9px,2.2cqw,11px)] text-muted-foreground/35 md:right-3.5 md:bottom-7">
          {footnote}
        </p>
      )}
      <div className="h-5 shrink-0 bg-event-primary md:h-7" />
    </div>
  );
}
