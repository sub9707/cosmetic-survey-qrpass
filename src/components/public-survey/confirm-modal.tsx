interface ConfirmModalProps {
  message: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** 공개 설문 확인창. 캔버스와 함께 축소되므로 크기를 810px 기준으로 잡는다. */
export function ConfirmModal({
  message,
  description,
  confirmLabel = "확인",
  cancelLabel = "취소",
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <div
      className="absolute inset-0 z-[60] flex items-center justify-center bg-black/40 p-12"
      onClick={onCancel}
      role="presentation"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={message}
        className="flex w-full max-w-[600px] flex-col items-center gap-10 rounded-[40px] bg-background px-12 pt-14 pb-12 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="text-[34px] leading-tight font-bold text-foreground">{message}</p>
          {description && <p className="text-[24px] leading-snug text-muted-foreground">{description}</p>}
        </div>

        <div className="flex w-full gap-4">
          <button
            type="button"
            onClick={onCancel}
            className="h-[88px] flex-1 rounded-full bg-event-primary-soft text-[28px] font-semibold text-event-primary transition-transform active:scale-95"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-[88px] flex-1 rounded-full bg-event-primary text-[28px] font-semibold text-event-primary-foreground transition-transform active:scale-95"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
