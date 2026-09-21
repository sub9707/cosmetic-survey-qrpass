import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * 현장 검색 입력. 행사 전체에서 찾으므로 날짜/대학 필터와 무관하게 동작한다.
 *
 * 이름/전화번호는 일부만 입력해도 찾는다. 동명이인이 여럿 나와도 스태프가
 * 눈으로 고르는 편이 빠르므로, 결과를 좁히기보다 넉넉히 보여준다.
 */
export function AdminSearchBox({
  id,
  value,
  onChange,
  onClear,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>현장 검색</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="이름 · 전화번호 · 고객번호"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="pl-9"
        />
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="검색어 지우기"
            className="absolute top-1/2 right-1 size-8 -translate-y-1/2"
            onClick={onClear}
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        전체 기간에서 찾아요. 이름이나 전화번호는 일부만 입력해도 됩니다 (예: 김서, 5500).
      </p>
    </div>
  );
}
