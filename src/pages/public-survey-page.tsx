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

/** 공개 설문 (메인 → 설문 → 로딩 → 결과). 응답은 익명으로 저장한다. */
export default function PublicSurveyPage({ lang }: { lang: SurveyLang }) {
  const content = SURVEY_CONTENT[lang];
  // 저장된 결과가 있으면 결과 화면부터 연다.
  const [saved] = useState(loadSavedAnswers);
  const [screen, setScreen] = useState<Screen>(saved ? "result" : "main");
  const [answers, setAnswers] = useState<ChoiceLabel[]>(saved ?? []);
  const [restored, setRestored] = useState(saved !== null);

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
    // 로딩 중 이탈에 대비해 결과 화면 전에 저장한다.
    saveAnswers(finalAnswers);
    setScreen("loading");
    void submitPublicSurvey(finalAnswers);
  }, []);

  const handleLoadingDone = useCallback(() => setScreen("result"), []);
  const goMain = useCallback(() => setScreen("main"), []);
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
