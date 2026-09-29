import type { ReactNode } from "react";

/**
 * 메인/설문 화면 공통 레이아웃: 흰 바탕 + 상·하단 이벤트 핑크 띠.
 * 810x1440 캔버스 전체를 채운다.
 */
export function EventPageFrame({ children }: { children: ReactNode }) {
  return (
    // 띠 밑 바탕도 핑크로 깐다 — 캔버스를 소수 배율로 확대하면 좌우 경계 픽셀이 반투명으로 그려져서,
    // 띠 아래가 흰색이면 그 흰색이 비쳐 띠 양끝에 얇은 흰 선이 생긴다.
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
