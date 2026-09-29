import { useCallback, useEffect, useState } from "react";
import { MainScreen } from "@/components/public-survey/main-screen";
import { RecommendationLoading } from "@/components/public-survey/recommendation-loading";
import { ResultScreen } from "@/components/public-survey/result-screen";
import { SurveyCanvas } from "@/components/public-survey/survey-canvas";
import { SurveyFlow } from "@/components/public-survey/survey-flow";
import "@/components/public-survey/public-survey.css";
import { SURVEY_CONTENT, SurveyContentContext, type SurveyLang } from "@/lib/public-survey/content";
import type { ChoiceLabel } from "@/lib/public-survey/result";
import { submitPublicSurvey } from "@/lib/public-survey/submit";

type Screen = "main" | "quiz" | "loading" | "result";

/**
 * 공개 설문 — 학교 링크 코드 없이 누구나 모바일로 참여한다. 키오스크의 메인 → 설문 → 로딩 → 결과
 * 흐름을 그대로 옮겼고, 응답은 익명으로 public_survey_responses 에 한 건씩 쌓는다(중복 제한 없음).
 *
 * 언어별로 주소가 따로다 (/public-survey, /public-survey/en). 저장 데이터는 언어와 무관하게
 * 선택지 라벨(A~D)이라 영어 응답도 한국어 응답과 똑같은 형식으로 쌓인다.
 */
export default function PublicSurveyPage({ lang }: { lang: SurveyLang }) {
  const content = SURVEY_CONTENT[lang];
  const [screen, setScreen] = useState<Screen>("main");
  const [answers, setAnswers] = useState<ChoiceLabel[]>([]);

  // 브라우저 번역 제안·스크린리더 발음이 페이지 언어를 따르도록 한다.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = lang;
    return () => {
      root.lang = previous;
    };
  }, [lang]);

  const handleComplete = useCallback((finalAnswers: ChoiceLabel[]) => {
    setAnswers(finalAnswers);
    setScreen("loading");
    // 저장은 화면 흐름과 무관하게 뒤에서 진행한다 — 결과는 기다리지 않는다.
    void submitPublicSurvey(finalAnswers);
  }, []);

  const handleLoadingDone = useCallback(() => setScreen("result"), []);
  const goMain = useCallback(() => setScreen("main"), []);

  return (
    <SurveyContentContext.Provider value={content}>
      <SurveyCanvas>
        {screen === "quiz" ? (
          <SurveyFlow questions={content.questions} onComplete={handleComplete} onExit={goMain} />
        ) : screen === "loading" ? (
          <RecommendationLoading onDone={handleLoadingDone} />
        ) : screen === "result" ? (
          <ResultScreen answers={answers} onReset={goMain} />
        ) : (
          <MainScreen onStart={() => setScreen("quiz")} />
        )}
      </SurveyCanvas>
    </SurveyContentContext.Provider>
  );
}
