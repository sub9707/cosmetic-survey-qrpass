import { RefreshCw } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** 눌렀다는 걸 알 수 있을 만큼만 아이콘을 돌린다 — 목록은 이전 값을 유지한 채 조용히 다시 받는다. */
const SPIN_MS = 600;

/** 탭 상단 제목 + 새로고침 버튼. 필터·검색어는 그대로 두고 같은 조건으로 다시 받아온다. */
export function AdminPageHeader({
  title,
  onRefresh,
  children,
}: {
  title: string;
  onRefresh: () => void;
  /** 새로고침 옆에 둘 추가 버튼 (엑셀 다운로드 등) */
  children?: ReactNode;
}) {
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    if (!spinning) return;
    const timer = window.setTimeout(() => setSpinning(false), SPIN_MS);
    return () => window.clearTimeout(timer);
  }, [spinning]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-bold">{title}</h2>
      <div className="flex shrink-0 items-center gap-2">
        {children}
        <Button
          variant="outline"
          size="sm"
          disabled={spinning}
          onClick={() => {
            setSpinning(true);
            onRefresh();
          }}
        >
          <RefreshCw className={cn(spinning && "animate-spin")} />
          새로고침
        </Button>
      </div>
    </div>
  );
}
