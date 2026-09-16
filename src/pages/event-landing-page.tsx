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
  const landingCta = event.copy?.landingCta ?? "설문조사 시작하기";

  return (
    <PageContainer footnote={school.name} bleed>
      {/* 로고 → 띠 배너 → 모델 컷. 세로로 남는 공간은 로고 블록이 흡수해서, 배너는
          항상 로고와 모델 사이에 놓인다. 좌우 여백(px-5)은 모든 화면 폭에서 유지된다. */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 items-center justify-center px-5 py-6 md:px-8 md:py-9 short:py-4">
          <EventLogo name={event.name} logo={event.logo} />
        </div>

        <div className="px-5 md:px-8">
          {school.isFull ? (
            <div className="flex flex-col items-center gap-2.5">
              <EventCtaButton
                href={ROUTES.eventSurvey(event.slug, linkCode)}
                variant="banner"
                disabled
              >
                선착순 모집이 마감되었습니다
              </EventCtaButton>
              <p className="text-center text-[clamp(13px,3.4cqw,17px)] leading-relaxed text-muted-foreground">
                {school.name} 배정 인원 {school.limit}명이 모두 마감되었어요.
                <br />
                다음 기회에 만나요!
              </p>
            </div>
          ) : (
            <EventCtaButton href={ROUTES.eventSurvey(event.slug, linkCode)} variant="banner">
              {landingCta}
            </EventCtaButton>
          )}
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
