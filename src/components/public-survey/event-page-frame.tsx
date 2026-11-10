import type { ReactNode } from "react";

/** 메인/설문 화면 공통 레이아웃 (상·하단 핑크 띠) */
export function EventPageFrame({ children }: { children: ReactNode }) {
  return (
    // 소수 배율 확대 시 띠 양끝에 흰 선이 비치지 않도록 바탕도 핑크로 깐다.
    <div
      className="event-screen relative flex h-full w-full flex-col overflow-hidden bg-background"
      style={{
        background:
          "linear-gradient(to bottom, var(--event-primary) 36px, var(--background) 36px, var(--background) calc(100% - 36px), var(--event-primary) calc(100% - 36px))",
      }}
    >
      <div className="h-9 shrink-0 bg-event-primary" />
      <main className="relative flex min-h-0 flex-1 flex-col">{children}</main>
      <div className="h-9 shrink-0 bg-event-primary" />
    </div>
  );
}
