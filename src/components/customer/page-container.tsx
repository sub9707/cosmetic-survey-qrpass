import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * 고객용 화면 공통 레이아웃: 모바일 우선 폭 고정 + 상하단 브랜드 바.
 * 행사마다 반복 사용하므로 페이지 컴포넌트에서 이 하나만 감싸면 된다.
 *
 * footnote 는 본문이 아니라 화면 최하단(브랜드 바 바로 위)에 붙는 작은 부가 정보용 —
 * 지금은 어느 대학 커뮤니티 링크로 들어왔는지 표시하는 데 쓴다.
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
  return (
    <div className="event-container">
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
        <p className="shrink-0 px-6 pt-3 pb-2.5 text-center text-[clamp(11px,2.9cqw,14px)] text-muted-foreground/70">
          {footnote}
        </p>
      )}
      <div className="h-5 shrink-0 bg-event-primary md:h-7" />
    </div>
  );
}
