import type { ReactNode } from "react";
import { useHtmlLang, useLang } from "@/lib/i18n/customer";
import { cn } from "@/lib/utils";

/**
 * 고객용 화면 공통 레이아웃: 모바일 우선 폭 고정 + 상하단 브랜드 바.
 * 행사마다 반복 사용하므로 페이지 컴포넌트에서 이 하나만 감싸면 된다.
 *
 * footnote 는 어느 대학 커뮤니티 링크로 들어왔는지 표시하는 작은 부가 정보용.
 * 흐름에서 빼서 우측 하단 모서리에 겹쳐 놓는다 — 흐름에 두면 그만큼 본문이 위로
 * 밀려 랜딩의 모델 컷이 하단 브랜드 바에서 떨어져 보이기 때문이다.
 *
 * bleed 는 랜딩처럼 띠 배너·모델 컷이 좌우 끝까지 닿아야 하는 화면용 — 본문의
 * 가로 여백을 없애고, 여백은 각 블록이 직접 준다.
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
        // 겹쳐 놓는 만큼 존재만 알아볼 정도로 흐리게. 아래 CTA/이미지 탭을 막지 않도록
        // pointer-events 는 끈다.
        <p className="pointer-events-none absolute right-2.5 bottom-5 z-10 text-right text-[clamp(9px,2.2cqw,11px)] text-muted-foreground/35 md:right-3.5 md:bottom-7">
          {footnote}
        </p>
      )}
      <div className="h-5 shrink-0 bg-event-primary md:h-7" />
    </div>
  );
}
