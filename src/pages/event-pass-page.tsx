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
      /** 입장 처리 후에만 내려온다. */
      name: string | null;
    };

/** 알림톡 링크로 여는 입장 패스 페이지. 입장 처리 후에는 추천 결과 화면을 보여준다. */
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

  // 입장 처리 후에는 결과 화면을 보여준다. 추천이 없으면 QR 화면을 유지한다.
  if (pass.checkedIn && pass.recommendation) {
    return <PassResultScreen name={pass.name} recommendation={pass.recommendation} />;
  }

  return (
    <PageContainer>
      {/* 알림톡 인앱 브라우저는 저장된 언어를 모를 수 있어 여기서도 선택할 수 있게 한다. */}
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
