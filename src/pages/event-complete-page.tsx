import { Navigate, useParams } from "react-router-dom";
import { CompleteForm } from "@/components/customer/complete-form";
import { PageContainer } from "@/components/customer/page-container";
import { useEventSchool } from "@/client/hooks/use-event";
import { ROUTES } from "@/lib/constants";

export default function EventCompletePage() {
  const { eventSlug = "", linkCode = "" } = useParams();
  const state = useEventSchool(eventSlug, linkCode);

  if (state.status === "loading") return null;
  if (state.status === "not-found") return <Navigate to={ROUTES.event(eventSlug)} replace />;

  const { event, school } = state;
  return (
    <PageContainer footnote={school.name}>
      <CompleteForm
        eventSlug={event.slug}
        linkCode={linkCode}
        schoolName={school.name}
        eventName={event.name}
        eventLogo={event.logo}
        copy={event.copy}
        questionIds={event.questions.map((q) => q.id)}
        initiallyFull={school.isFull}
      />
    </PageContainer>
  );
}
