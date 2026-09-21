import { Navigate, useParams } from "react-router-dom";
import { PageContainer } from "@/components/customer/page-container";
import { SurveyFlow } from "@/components/customer/survey-flow";
import { useEventSchool } from "@/client/hooks/use-event";
import { ROUTES } from "@/lib/constants";

export default function EventSurveyPage() {
  const { eventSlug = "", linkCode = "" } = useParams();
  const state = useEventSchool(eventSlug, linkCode);

  if (state.status === "loading") return null;
  if (state.status === "not-found") return <Navigate to={ROUTES.event(eventSlug)} replace />;

  const { event, school } = state;
  // 기간 종료든 정원 마감이든 랜딩으로 돌려보낸다 — 안내 문구는 랜딩 한 곳이 책임진다.
  if (school.availability !== "OPEN") {
    return <Navigate to={ROUTES.eventSchool(event.slug, linkCode)} replace />;
  }

  return (
    <PageContainer>
      <SurveyFlow
        eventSlug={event.slug}
        linkCode={linkCode}
        eventName={event.name}
        eventLogo={event.logo}
        questions={event.questions}
      />
    </PageContainer>
  );
}
