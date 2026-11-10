import { Navigate, useParams } from "react-router-dom";
import { EventClosedView } from "@/components/customer/event-closed-view";
import { EventCtaButton } from "@/components/customer/event-cta-button";
import { EventLogo } from "@/components/customer/event-logo";
import { LangToggle } from "@/components/customer/lang-toggle";
import { PageContainer } from "@/components/customer/page-container";
import { useEventSchool } from "@/client/hooks/use-event";
import { ROUTES } from "@/lib/constants";
import { useCustomerText, useLang } from "@/lib/i18n/customer";

export default function EventLandingPage() {
  const { eventSlug = "", linkCode = "" } = useParams();
  const state = useEventSchool(eventSlug, linkCode);
  const [lang] = useLang();
  const text = useCustomerText();

  if (state.status === "loading") return null;
  // 잘못된 링크 코드나 없는 행사는 안내 페이지로 보낸다.
  if (state.status === "not-found") return <Navigate to={ROUTES.event(eventSlug)} replace />;

  const { event, school } = state;

  if (school.availability !== "OPEN") {
    return (
      <PageContainer footnote={school.name}>
        <LangToggle className="mx-auto" />
        <EventClosedView
          event={event}
          school={school}
          beforeStart={event.periodState === "BEFORE"}
        />
      </PageContainer>
    );
  }

  const landingCta = (lang === "ko" && event.copy?.landingCta) || text.landingCta;

  return (
    <PageContainer footnote={school.name} bleed>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex justify-center px-5 pt-4 md:pt-6 short:pt-3">
          <LangToggle />
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-6 md:px-8 md:py-9 short:py-4">
          <EventLogo name={event.name} logo={event.logo} />
        </div>

        <div className="px-5 md:px-8">
          <EventCtaButton href={ROUTES.eventSurvey(event.slug, linkCode)} variant="banner">
            {landingCta}
          </EventCtaButton>
        </div>

        {event.hero && (
          <img
            src={event.hero.src}
            alt=""
            width={event.hero.width}
            height={event.hero.height}
            className="mt-9 h-auto max-h-[46dvh] w-full shrink-0 md:max-h-[54dvh] object-contain object-bottom short:mt-6"
          />
        )}
      </div>
    </PageContainer>
  );
}
