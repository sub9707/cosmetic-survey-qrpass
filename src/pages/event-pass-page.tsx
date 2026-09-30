import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { CompleteSuccessView } from "@/components/customer/complete-success-view";
import { LangToggle } from "@/components/customer/lang-toggle";
import { PassResultScreen } from "@/components/customer/pass-result-screen";
import { PageContainer } from "@/components/customer/page-container";
import { useEvent } from "@/client/hooks/use-event";
import type { ChoiceLabel } from "@/lib/constants";

type PassState =
  | { status: "loading" }
  | { status: "not-found" }
  | {
      status: "ready";
      checkedIn: boolean;
      qrImageUrl: string | null;
      customerNo: string | null;
      recommendation: ChoiceLabel | null;
      /** 입장 처리된 뒤에만 서버가 내려준다 */
      name: string | null;
    };

/**
 * 입장용 QR 확인 페이지. 설문 제출 후(개발/모의 단계) 이 URL로 바로 이동하며,
 * 새로고침·재방문으로도 QR과 현재 입장 상태를 다시 볼 수 있다.
 */
export default function EventPassPage() {
  const { eventSlug = "", participantId = "" } = useParams();
  const eventState = useEvent(eventSlug);
  const [pass, setPass] = useState<PassState>({ status: "loading" });

  useEffect(() => {
    if (!participantId) return;
    let cancelled = false;

    fetch(`/api/participants/${encodeURIComponent(participantId)}/status`)
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) {
          setPass({ status: "not-found" });
          return;
        }
        const data = (await res.json()) as {
          checkedIn?: boolean;
          qrImageUrl?: string | null;
          customerNo?: string | null;
          recommendation?: ChoiceLabel | null;
          name?: string | null;
        };
        setPass({
          status: "ready",
          checkedIn: Boolean(data.checkedIn),
          qrImageUrl: data.qrImageUrl ?? null,
          customerNo: data.customerNo ?? null,
          recommendation: data.recommendation ?? null,
          name: data.name ?? null,
        });
      })
      .catch(() => {
        if (!cancelled) setPass({ status: "not-found" });
      });

    return () => {
      cancelled = true;
    };
  }, [participantId]);

  // 스캔 직후(알림 확인) — QR 화면을 결과 화면으로 바꾼다.
  const handleCheckedIn = useCallback(
    ({ name, recommendation }: { name: string | null; recommendation: ChoiceLabel | null }) => {
      setPass((prev) =>
        prev.status === "ready" ? { ...prev, checkedIn: true, name, recommendation } : prev,
      );
    },
    [],
  );

  if (eventState.status === "loading" || pass.status === "loading") return null;
  if (eventState.status === "not-found" || pass.status === "not-found") {
    return <Navigate to="/not-found" replace />;
  }

  // 입장 처리된 참가자에게는 더 보여줄 QR 이 없다 — 스캔 직후든 나중에 다시 열든 결과 화면만 보여준다.
  // (추천을 못 낸 예외 상황만 기존 "입장 처리된 QR" 화면으로 남는다.)
  if (pass.checkedIn && pass.recommendation) {
    return <PassResultScreen name={pass.name} recommendation={pass.recommendation} />;
  }

  return (
    <PageContainer>
      {/* 알림톡 인앱 브라우저는 설문 때 고른 언어를 모를 수 있어(저장소가 다름) 여기서도 바꿀 수 있게 둔다. */}
      <LangToggle className="mx-auto mb-5 short:mb-3" />
      <CompleteSuccessView
        eventName={eventState.event.name}
        eventLogo={eventState.event.logo}
        qrImageUrl={pass.qrImageUrl}
        participantId={participantId}
        customerNo={pass.customerNo}
        initialCheckedIn={pass.checkedIn}
        recommendation={pass.recommendation}
        onCheckedIn={handleCheckedIn}
      />
    </PageContainer>
  );
}
