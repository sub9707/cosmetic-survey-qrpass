import { Navigate, useParams } from "react-router-dom";
import { EventCtaButton } from "@/components/customer/event-cta-button";
import { EventLogo } from "@/components/customer/event-logo";
import { PageContainer } from "@/components/customer/page-container";
import { useEventSchool } from "@/client/hooks/use-event";
import { ROUTES } from "@/lib/constants";

export default function EventLandingPage() {
  const { eventSlug = "", linkCode = "" } = useParams();
  const state = useEventSchool(eventSlug, linkCode);

  if (state.status === "loading") return null;
  // 잘못된/만료된 링크 코드는 안내 페이지로 (행사 자체가 없을 때도 마찬가지).
  if (state.status === "not-found") return <Navigate to={ROUTES.event(eventSlug)} replace />;

  const { event, school } = state;
  return (
    <PageContainer footnote={school.name}>
      <div className="flex flex-1 flex-col items-center justify-center gap-16">
        <EventLogo name={event.name} logo={event.logo} />
        <div className="flex w-full flex-col items-center gap-3">
          {school.isFull ? (
            <>
              <EventCtaButton href={ROUTES.eventSurvey(event.slug, linkCode)} disabled>
                선착순 모집이 마감되었습니다
              </EventCtaButton>
              <p className="text-center text-xs text-muted-foreground">
                {school.name} 배정 인원 {school.limit}명이 모두 마감되었어요. 다음 기회에 만나요!
              </p>
            </>
          ) : (
            <EventCtaButton href={ROUTES.eventSurvey(event.slug, linkCode)}>
              설문조사 시작하기
            </EventCtaButton>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
