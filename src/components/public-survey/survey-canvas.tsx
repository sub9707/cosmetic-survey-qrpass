import { useEffect, useState, type ReactNode } from "react";

/** 디자인 기준 해상도 (9:16). 모든 화면이 이 크기 기준 px 로 그려져 있다. */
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
    // 9:16 보다 길면 세로로 늘리고, 더 넓으면 폭을 디자인 폭에서 멈춘다.
    width: Math.min(window.innerWidth / scale, DESIGN_WIDTH),
    height: window.innerHeight / scale,
  };
}

/** 810x1440 기준 화면을 창 크기에 맞춰 통째로 확대/축소한다. */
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
