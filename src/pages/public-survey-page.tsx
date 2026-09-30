import { useCallback, useEffect, useState } from "react";
import { MainScreen } from "@/components/public-survey/main-screen";
import { RecommendationLoading } from "@/components/public-survey/recommendation-loading";
import { ResultScreen } from "@/components/public-survey/result-screen";
import { SurveyCanvas } from "@/components/public-survey/survey-canvas";
import { SurveyFlow } from "@/components/public-survey/survey-flow";
import "@/components/public-survey/public-survey.css";
import { SURVEY_CONTENT, SurveyContentContext, type SurveyLang } from "@/lib/public-survey/content";
import type { ChoiceLabel } from "@/lib/public-survey/result";
import { clearSavedAnswers, loadSavedAnswers, saveAnswers } from "@/lib/public-survey/saved-result";
import { submitPublicSurvey } from "@/lib/public-survey/submit";

type Screen = "main" | "quiz" | "loading" | "result";

/**
 * 공개 설문 — 학교 링크 코드 없이 누구나 모바일로 참여한다. 키오스크의 메인 → 설문 → 로딩 → 결과
 * 흐름을 그대로 옮겼고, 응답은 익명으로 public_survey_responses 에 한 건씩 쌓는다(중복 제한 없음).
 *
 * 언어별로 주소가 따로다 (/public-survey, /public-survey/zh, /ja, /en). 저장 데이터는 언어와 무관하게
 * 선택지 라벨(A~D)이라 어느 언어로 참여해도 한국어 응답과 똑같은 형식으로 쌓인다.
 */
export default function PublicSurveyPage({ lang }: { lang: SurveyLang }) {
  const content = SURVEY_CONTENT[lang];
  // 폰에서 다른 앱에 갔다 오면 탭이 새로 불러와지는 경우가 많다 — 저장된 결과가 있으면 결과 화면부터 연다.
  const [saved] = useState(loadSavedAnswers);
  const [screen, setScreen] = useState<Screen>(saved ? "result" : "main");
  const [answers, setAnswers] = useState<ChoiceLabel[]>(saved ?? []);
  // 저장된 결과로 연 화면인지 — 결과 연출(confetti 등)을 다시 틀지 않는다. 새로 설문을 마치면 false.
  const [restored, setRestored] = useState(saved !== null);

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
    setRestored(false);
    // 로딩 중에 나갔다 와도 결과가 남도록 결과 화면 전에 먼저 저장한다.
    saveAnswers(finalAnswers);
    setScreen("loading");
    // 저장은 화면 흐름과 무관하게 뒤에서 진행한다 — 결과는 기다리지 않는다.
    void submitPublicSurvey(finalAnswers);
  }, []);

  const handleLoadingDone = useCallback(() => setScreen("result"), []);
  const goMain = useCallback(() => setScreen("main"), []);
  // 결과를 버리는 두 경로 — 처음으로 / 루틴 다시 선택하기. 저장된 결과도 지운다.
  const resetToMain = useCallback(() => {
    clearSavedAnswers();
    setScreen("main");
  }, []);
  const retake = useCallback(() => {
    clearSavedAnswers();
    setScreen("quiz");
  }, []);

  return (
    <SurveyContentContext.Provider value={content}>
      <SurveyCanvas>
        {screen === "quiz" ? (
          <SurveyFlow questions={content.questions} onComplete={handleComplete} onExit={goMain} />
        ) : screen === "loading" ? (
          <RecommendationLoading onDone={handleLoadingDone} />
        ) : screen === "result" ? (
          <ResultScreen answers={answers} onReset={resetToMain} onRetake={retake} restored={restored} />
        ) : (
          <MainScreen onStart={() => setScreen("quiz")} />
        )}
      </SurveyCanvas>
    </SurveyContentContext.Provider>
  );
}
