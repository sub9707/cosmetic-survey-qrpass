import type { ReactNode } from "react";

/**
 * 고객용 화면 공통 레이아웃: 모바일 우선 폭 고정 + 상하단 브랜드 바.
 * 행사마다 반복 사용하므로 페이지 컴포넌트에서 이 하나만 감싸면 된다.
 *
 * footnote 는 본문이 아니라 화면 최하단(브랜드 바 바로 위)에 붙는 작은 부가 정보용 —
 * 지금은 어느 대학 커뮤니티 링크로 들어왔는지 표시하는 데 쓴다.
 */
export function PageContainer({
  children,
  footnote,
}: {
  children: ReactNode;
  footnote?: ReactNode;
}) {
  return (
    <div className="event-container">
      <div className="h-3 shrink-0 bg-event-primary" />
      <main className="flex flex-1 flex-col justify-center px-6 py-10">{children}</main>
      {footnote && (
        <p className="shrink-0 px-6 pb-3 text-center text-[10px] text-muted-foreground/60">
          {footnote}
        </p>
      )}
      <div className="h-3 shrink-0 bg-event-primary" />
    </div>
  );
}
