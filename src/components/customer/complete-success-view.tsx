import { useEffect, useState } from "react";
import { EventLogo } from "@/components/customer/event-logo";
import type { ChoiceLabel } from "@/lib/constants";
import { resultRoutine, useCustomerText, useLang } from "@/lib/i18n/customer";
import { cn } from "@/lib/utils";
import type { EventSummary } from "@/types/event";

const POLL_INTERVAL_MS = 2000;
/** 방치된 탭이 계속 폴링하지 않도록 상한을 둔다. */
const POLL_MAX_MS = 10 * 60 * 1000;

interface Props {
  eventName: string;
  eventLogo?: EventSummary["logo"];
  qrImageUrl: string | null;
  participantId: string | null;
  customerNo: string | null;
  /** 진입 시 이미 입장 처리된 상태. alert 없이 오버레이만 표시한다. */
  initialCheckedIn?: boolean;
  /** QR 카드 표시 여부. 제출 직후 화면에서는 false. */
  showQr?: boolean;
  /** 추천 루틴 (최다 선택 라벨) */
  recommendation?: ChoiceLabel | null;
  /** 폴링 중 입장 처리를 감지하고 알림을 닫은 뒤 호출된다. */
  onCheckedIn?: (result: { name: string | null; recommendation: ChoiceLabel | null }) => void;
}

/** 입장용 QR 화면. 2초 간격으로 폴링해 입장 처리되면 알림과 오버레이를 띄운다. */
export function CompleteSuccessView({
  eventName,
  eventLogo,
  qrImageUrl,
  participantId,
  customerNo,
  initialCheckedIn = false,
  showQr = true,
  recommendation = null,
  onCheckedIn,
}: Props) {
  const [lang] = useLang();
  const t = useCustomerText().pass;
  const [checkedIn, setCheckedIn] = useState(initialCheckedIn);
  const checkedInAlert = t.checkedInAlert;

  useEffect(() => {
    if (!showQr || !participantId || checkedIn) return;
    let cancelled = false;
    const startedAt = Date.now();

    const id = window.setInterval(async () => {
      if (cancelled) return;
      if (Date.now() - startedAt > POLL_MAX_MS) {
        window.clearInterval(id);
        return;
      }
      try {
        const res = await fetch(`/api/participants/${encodeURIComponent(participantId)}/status`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          checkedIn?: boolean;
          name?: string | null;
          recommendation?: ChoiceLabel | null;
        };
        if (data.checkedIn && !cancelled) {
          window.clearInterval(id);
          setCheckedIn(true);
          window.alert(checkedInAlert);
          onCheckedIn?.({ name: data.name ?? null, recommendation: data.recommendation ?? null });
        }
      } catch {
        // 일시적 오류는 다음 주기에 재시도한다.
      }
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [showQr, participantId, checkedIn, checkedInAlert, onCheckedIn]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center short:gap-4">
      <EventLogo name={eventName} logo={eventLogo} />
      <div className="space-y-1.5 short:space-y-1">
        <p className="text-[clamp(22px,6.6cqw,36px)] leading-none font-extrabold tracking-tight text-event-primary">
          {t.issued[0]}
          <br />
          {t.issued[1]}
        </p>
        <p className="text-[clamp(14px,4cqw,21px)] font-semibold tracking-tight text-event-primary">
          {t.checkKakao}
        </p>
      </div>

      {recommendation && (
        // 헤드라인 끝 느낌표를 떼고 언어별 맺음말을 붙인다.
        <p className="text-[clamp(13px,3.6cqw,18px)] leading-relaxed font-medium text-foreground/80">
          {t.recommendation.lead}
          <br />
          <b className="font-extrabold text-event-primary">
            {resultRoutine(lang, recommendation).headline.replace(/[!！]+$/, "")}
          </b>
          {t.recommendation.after}
        </p>
      )}

      {showQr && qrImageUrl && (
        <div className="w-full overflow-hidden rounded-2xl border border-event-primary/15 bg-event-primary-soft/70">
          <div className="flex flex-col items-center gap-4 px-6 py-6 short:gap-3 short:py-4">
            <p className="text-[clamp(11.5px,3cqw,14px)] font-bold text-event-primary/80">
              {t.qrLabel}
            </p>

            <div className="rounded-xl bg-white p-3 shadow-[0_4px_16px_-6px_oklch(0_0_0/15%)] short:p-2.5">
              <div className="relative">
                <img
                  src={qrImageUrl}
                  alt={t.qrLabel}
                  width={204}
                  height={204}
                  className={cn(
                    "size-[clamp(148px,44cqw,204px)]",
                    checkedIn && "opacity-30",
                  )}
                />
                {checkedIn && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-white/85 leading-tight">
                    <span className="text-[clamp(17px,4.6cqw,24px)] font-extrabold text-destructive">
                      {t.checkedIn[0]}
                    </span>
                    <span className="text-[clamp(17px,4.6cqw,24px)] font-extrabold text-destructive">
                      {t.checkedIn[1]}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {customerNo && (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-[clamp(13px,3.6cqw,16px)] font-bold text-event-primary shadow-[0_1px_4px_-1px_oklch(0_0_0/10%)]">
                {t.customerNo} <span className="tracking-[0.14em]">{customerNo}</span>
              </p>
            )}

            {/* 입장 처리 후에는 안내를 감춘다. */}
            {!checkedIn && (
              <p className="text-[clamp(12px,3.2cqw,15px)] leading-relaxed font-bold text-event-primary">
                {t.showStaff[0]}
                <br />
                {t.showStaff[1]}
              </p>
            )}
          </div>

          <div className="border-t border-dashed border-event-primary/25 px-6 py-3 short:py-2.5">
            <p className="text-[clamp(10.5px,2.7cqw,13px)] leading-relaxed text-event-primary/70">
              {t.reopen}
            </p>
          </div>
        </div>
      )}

      <div className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-left">
        <p className="text-[clamp(11.5px,3cqw,14px)] font-bold text-foreground/80">
          {t.notReceivedTitle}
        </p>
        <p className="mt-1 text-[clamp(10.5px,2.7cqw,13px)] leading-relaxed text-muted-foreground">
          {t.notReceivedBody[0]}
          <b className="font-semibold text-foreground/70">{t.notReceivedBody[1]}</b>
          {t.notReceivedBody[2]}
        </p>
      </div>
    </div>
  );
}
