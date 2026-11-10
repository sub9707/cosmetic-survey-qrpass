import { RefreshCw } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** 새로고침 아이콘 회전 시간 */
const SPIN_MS = 600;

/** 탭 제목과 새로고침 버튼 */
export function AdminPageHeader({
  title,
  onRefresh,
  children,
}: {
  title: string;
  onRefresh: () => void;
  /** 새로고침 옆에 둘 추가 버튼 */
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
