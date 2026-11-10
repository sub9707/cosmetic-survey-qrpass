import { LangToggle } from "@/components/customer/lang-toggle";
import { FloatingBubbles } from "@/components/public-survey/floating-bubbles";
import { RESULT_BACKGROUND, ResultRoutineBody } from "@/components/public-survey/result-screen";
import { SurveyCanvas } from "@/components/public-survey/survey-canvas";
import type { ChoiceLabel } from "@/lib/constants";
import { resultRoutine, useCustomerText, useHtmlLang, useLang } from "@/lib/i18n/customer";
import "@/components/public-survey/public-survey.css";

/** 입장 처리 후 패스 페이지에 보여주는 추천 루틴 결과 화면 (등장 연출 없음) */
export function PassResultScreen({
  name,
  recommendation,
}: {
  /** 없으면 이름 없는 머리말을 쓴다. */
  name: string | null;
  recommendation: ChoiceLabel;
}) {
  const [lang] = useLang();
  useHtmlLang(lang);
  const t = useCustomerText().pass;
  const routine = resultRoutine(lang, recommendation);

  return (
    <SurveyCanvas>
      <div
        // pt-20: 우상단 언어 토글 자리
        className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden break-keep pt-20"
        style={{ background: RESULT_BACKGROUND }}
      >
        <FloatingBubbles />

        <LangToggle size="canvas" className="absolute top-8 right-8 z-30" />

        <ResultRoutineBody
          routine={routine}
          wrapProductLabels={lang !== "ko"}
          animated={false}
          intro={
            <p className="relative z-10 mt-4 px-10 text-center text-[32px] leading-snug font-bold text-balance text-event-primary">
              {name ? t.resultIntro(name) : t.recommendation.lead}
            </p>
          }
        />
      </div>
    </SurveyCanvas>
  );
}
