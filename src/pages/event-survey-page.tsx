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
  // 참여할 수 없으면 안내를 담당하는 랜딩으로 보낸다.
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
