import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ConsentDoc } from "@/lib/consent-terms";

/** 체크박스 라벨 옆의 "보기" 링크. 누르면 약관 전문을 모달로 띄운다. */
export function ConsentDialog({
  doc,
  triggerLabel = "보기",
  confirmLabel = "확인",
}: {
  doc: ConsentDoc;
  triggerLabel?: string;
  confirmLabel?: string;
}) {
  return (
    <Dialog>
      <DialogTrigger
        type="button"
        className="shrink-0 text-xs text-muted-foreground underline underline-offset-2"
      >
        {triggerLabel}
      </DialogTrigger>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{doc.title}</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">{doc.intro}</p>
        <div className="space-y-3">
          {doc.sections.map((section) => (
            <div key={section.heading} className="space-y-1">
              <p className="text-xs font-semibold text-foreground">{section.heading}</p>
              <ul className="space-y-0.5">
                {section.lines.map((line) => (
                  <li key={line} className="text-xs text-muted-foreground">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="text-[11px] leading-relaxed text-muted-foreground">{doc.footer}</p>
        <DialogClose render={<Button variant="outline" size="sm" />}>{confirmLabel}</DialogClose>
      </DialogContent>
    </Dialog>
  );
}
