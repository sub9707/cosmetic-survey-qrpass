import { LangToggle } from "@/components/customer/lang-toggle";
import { FloatingBubbles } from "@/components/public-survey/floating-bubbles";
import { RESULT_BACKGROUND, ResultRoutineBody } from "@/components/public-survey/result-screen";
import { SurveyCanvas } from "@/components/public-survey/survey-canvas";
import type { ChoiceLabel } from "@/lib/constants";
import { resultRoutine, useCustomerText, useHtmlLang, useLang } from "@/lib/i18n/customer";
import "@/components/public-survey/public-survey.css";

/**
 * 입장 처리가 끝난 참가자의 패스 페이지. 더 보여줄 QR 이 없으므로 키오스크 결과 화면
 * ("OOO님에게 추천드리는 콜라겐 루틴은 …")으로 바꿔 보여준다.
 *
 * 키오스크와 달리 로딩·효과음·confetti·시간차 등장 연출은 모두 빼고, 배경 방울만 움직인다.
 */
export function PassResultScreen({
  name,
  recommendation,
}: {
  /** 참가자 이름. 없으면 이름 없는 머리말을 쓴다. */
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
        // 위쪽 여백(pt-20)은 우상단 언어 토글 자리 — 세로가 딱 맞는 화면에서 로고와 겹치지 않게 한다.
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
