import { useEffect, useState } from "react";
import { EventLogo } from "@/components/customer/event-logo";
import type { ChoiceLabel } from "@/lib/constants";
import { resultRoutine, useCustomerText, useLang } from "@/lib/i18n/customer";
import { cn } from "@/lib/utils";
import type { EventSummary } from "@/types/event";

const POLL_INTERVAL_MS = 2000;
/** 문 앞에서 QR을 보여주는 시간을 넉넉히 잡되, 방치된 탭이 무한 폴링하지 않도록 상한을 둔다. */
const POLL_MAX_MS = 10 * 60 * 1000;

interface Props {
  eventName: string;
  eventLogo?: EventSummary["logo"];
  qrImageUrl: string | null;
  participantId: string | null;
  customerNo: string | null;
  /** 페이지 진입 시점에 이미 입장 처리된 경우 (새로고침·URL 직접 접근) — 오버레이만 즉시 표시하고 alert는 띄우지 않는다. */
  initialCheckedIn?: boolean;
  /**
   * QR 카드를 보여줄지. 설문 제출 직후 화면에서는 false —
   * 참가자가 이 페이지를 캡처해 쓰지 않고 카카오톡 알림톡을 열도록 유도한다.
   * (패스는 알림톡 링크로 들어온 페이지에서만 보여준다.)
   */
  showQr?: boolean;
  /** 설문 답변으로 산출한 추천 루틴(최다 선택 라벨). 패스 페이지에서만 내려온다. */
  recommendation?: ChoiceLabel | null;
  /**
   * 폴링 중 입장 처리를 감지해 알림을 닫은 직후 호출된다. 패스 페이지는 이걸 받아
   * QR 대신 결과 화면(추천 루틴)으로 바꾼다. 응답의 이름·추천을 그대로 넘긴다.
   */
  onCheckedIn?: (result: { name: string | null; recommendation: ChoiceLabel | null }) => void;
}

/**
 * 설문 완료 후 입장용 QR을 보여주는 화면.
 * 스태프가 이 QR을 스캔하면 서버 checked_in_at이 채워지고, 여기서 2초 간격 폴링으로
 * 그 사실을 감지해 alert + QR 위 "입장 처리된 QR 코드입니다" 오버레이를 띄운다.
 */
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
    // QR 을 안 보여주는 화면에서는 입장 여부를 감시할 이유가 없다.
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
        // 순간적인 네트워크 오류는 무시하고 다음 주기에 재시도한다.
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
      {/* 제출 직후에도, 알림톡 링크로 다시 들어와도 같은 화면이다 —
          "보냈다"가 아니라 "발급됐다"로 말해야 두 경우 모두 자연스럽다. */}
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
        // 설문 결과 한 줄. 헤드라인 끝 느낌표는 떼고 언어별 맺음말("입니다!" 등)을 붙인다.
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
        // 탑승권 스타일 패스 카드: 연한 브랜드 배경 위에 QR을 흰색 "칩"으로 띄우고,
        // 점선 스텁 아래에 미리보기 안내를 부차 정보로 둔다 (전체 위계: 로고 > QR > 고객번호 > 안내문).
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

            {/* 이 패스로 무엇을 해야 하는지가 화면의 핵심 행동이다. 입장 처리가 끝난
                뒤에는 할 일이 없으므로 감춘다. */}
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
