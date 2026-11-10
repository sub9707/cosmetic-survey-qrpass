import { EventCtaBanner } from "@/components/public-survey/event-cta-banner";
import { EventLogo } from "@/components/public-survey/event-logo";
import { EventPageFrame } from "@/components/public-survey/event-page-frame";
import { LangToggle } from "@/components/public-survey/lang-toggle";
import { EVENT_HERO, EVENT_LOGO, EVENT_NAME } from "@/lib/public-survey/constants";
import { useSurveyContent } from "@/lib/public-survey/content";

/**
 * 공개 설문 시작 화면. 화면 전체가 시작 버튼이며,
 * 언어 토글은 눌러도 시작되지 않도록 버튼 밖에 둔다.
 */
export function MainScreen({ onStart }: { onStart: () => void }) {
  const t = useSurveyContent();

  return (
    <EventPageFrame>
      <button
        type="button"
        onClick={onStart}
        aria-label={t.landingCta}
        className="group flex min-h-0 flex-1 flex-col"
      >
        {/* 배너를 세로 중앙에 두도록 위아래 영역을 같은 비율로 나눈다. */}
        <div className="flex min-h-0 w-full flex-1 basis-0 items-center justify-center px-16 py-10">
          <EventLogo name={EVENT_NAME} logo={EVENT_LOGO} size="lg" />
        </div>

        <div className="w-full shrink-0 px-12">
          <EventCtaBanner>{t.landingCta}</EventCtaBanner>
        </div>

        <div className="flex min-h-0 w-full flex-1 basis-0 flex-col">
          <p className="touch-hint mt-6 w-full shrink-0 text-center text-[24px] font-semibold text-event-primary">
            {t.touchHint}
          </p>

          <img
            src={EVENT_HERO.src}
            alt=""
            width={EVENT_HERO.width}
            height={EVENT_HERO.height}
            className="mt-4 min-h-0 w-full flex-1 object-contain object-bottom"
            draggable={false}
          />
        </div>
      </button>

      <LangToggle className="absolute top-6 right-6 z-10" />
    </EventPageFrame>
  );
}
