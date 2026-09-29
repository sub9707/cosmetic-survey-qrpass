import { useEffect, useState, type ReactNode } from "react";

/** 키오스크 디자인 기준 해상도(9:16). 모든 화면이 이 크기 기준 px 로 그려져 있어 바꾸면 안 된다. */
const DESIGN_WIDTH = 810;
const DESIGN_HEIGHT = 1440;

interface CanvasSize {
  scale: number;
  width: number;
  height: number;
}

function measure(): CanvasSize {
  const scale = Math.min(window.innerWidth / DESIGN_WIDTH, window.innerHeight / DESIGN_HEIGHT);
  return {
    scale,
    // 폰처럼 9:16 보다 길쭉하면 세로로만 늘려 화면을 꽉 채운다. 태블릿·데스크톱처럼 더 넓으면
    // 선택지 버튼이 옆으로 늘어나지 않게 폭은 디자인 폭에서 멈추고 좌우는 바깥 배경으로 둔다.
    width: Math.min(window.innerWidth / scale, DESIGN_WIDTH),
    height: window.innerHeight / scale,
  };
}

/**
 * 키오스크 화면(810x1440 기준)을 창 크기에 맞춰 통째로 확대/축소해 보여준다.
 * 기기마다 글자·이미지 비율이 달라지지 않고 키오스크와 같은 레이아웃이 유지된다.
 */
export function SurveyCanvas({ children }: { children: ReactNode }) {
  const [size, setSize] = useState<CanvasSize>(measure);

  useEffect(() => {
    function update() {
      setSize(measure());
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return (
    <div className="public-survey fixed inset-0 flex items-center justify-center overflow-hidden bg-(--event-backdrop)">
      <div
        className="relative shrink-0"
        style={{ width: size.width, height: size.height, transform: `scale(${size.scale})` }}
      >
        {children}
      </div>
    </div>
  );
}
