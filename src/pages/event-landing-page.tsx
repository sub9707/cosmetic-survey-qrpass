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
  // 잘못된/만료된 링크 코드는 안내 페이지로 (행사 자체가 없을 때도 마찬가지).
  if (state.status === "not-found") return <Navigate to={ROUTES.event(eventSlug)} replace />;

  const { event, school } = state;

  // 참여 불가 사유는 서버가 하나로 판정해 내려준다 (기간 > 정원 우선순위).
  // 기간 종료/정원 마감 모두 같은 안내 화면이 문구만 바꿔 책임진다.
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

  // 한국어는 행사 정의 문구를 그대로, 다른 언어는 번역 문구를 쓴다.
  const landingCta = (lang === "ko" && event.copy?.landingCta) || text.landingCta;

  return (
    <PageContainer footnote={school.name} bleed>
      {/* 로고 → 띠 배너 → 모델 컷. 세로로 남는 공간은 로고 블록이 흡수해서, 배너는
          항상 로고와 모델 사이에 놓인다. 좌우 여백(px-5)은 모든 화면 폭에서 유지된다. */}
      <div className="flex min-h-0 flex-1 flex-col">
        {/* 첫 화면에서 언어를 고른다 — 이후 설문·제출·패스 화면이 모두 이 언어로 보인다. */}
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
          // 자를 곳 없이 전신이 보여야 한다 — 세로가 모자란 기기에서는 상한에 걸려
          // 비율 그대로 작아지기만 한다(object-contain).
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
