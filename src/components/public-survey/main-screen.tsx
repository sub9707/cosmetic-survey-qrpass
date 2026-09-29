import { EventCtaBanner } from "@/components/public-survey/event-cta-banner";
import { EventLogo } from "@/components/public-survey/event-logo";
import { EventPageFrame } from "@/components/public-survey/event-page-frame";
import { LangToggle } from "@/components/public-survey/lang-toggle";
import { EVENT_HERO, EVENT_LOGO, EVENT_NAME } from "@/lib/public-survey/constants";
import { useSurveyContent } from "@/lib/public-survey/content";

/**
 * 공개 설문 초기 화면: 로고 → 띠 배너 → 모델 컷.
 * 배너만 정확히 누르는 사람보다 화면 아무 곳(특히 모델 컷)을 누르는 사람이 많으므로,
 * 화면 전체를 하나의 시작 버튼으로 만든다. 언어 토글은 이 버튼 바깥(형제)에 둬서
 * 눌러도 설문이 시작되지 않게 한다.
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
        {/* 배너 위아래를 같은 높이(basis-0 flex-1)로 나눠 배너가 항상 화면 세로 정중앙에 오게 한다. */}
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

          {/* 남는 높이에 맞춰 비율 그대로 줄어든다 — 잘리지 않고 하단 띠에 붙는다. */}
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
