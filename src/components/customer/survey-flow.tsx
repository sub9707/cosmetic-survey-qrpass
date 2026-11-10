import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { EventLogo } from "@/components/customer/event-logo";
import { SurveyChoiceList } from "@/components/customer/survey-choice-list";
import { SurveyProgressBar } from "@/components/customer/survey-progress-bar";
import { SurveyQuestionText } from "@/components/customer/survey-question-text";
import { ROUTES, type ChoiceLabel } from "@/lib/constants";
import { localizeQuestions, useCustomerText, useLang } from "@/lib/i18n/customer";
import { saveSurveyAnswers } from "@/lib/utils/survey-storage";
import type { EventSummary, EventSurveyQuestion } from "@/types/event";
import type { ParticipantAnswer } from "@/types/participant";

const AUTO_ADVANCE_DELAY_MS = 300;

export function SurveyFlow({
  eventSlug,
  linkCode,
  eventName,
  eventLogo,
  questions,
}: {
  eventSlug: string;
  /** 배포 링크 코드 */
  linkCode: string;
  eventName: string;
  eventLogo?: EventSummary["logo"];
  questions: EventSurveyQuestion[];
}) {
  const navigate = useNavigate();
  const [lang] = useLang();
  const text = useCustomerText();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, ChoiceLabel>>({});

  const question = localizeQuestions(questions, lang)[step];
  const isLastStep = step === questions.length - 1;

  function handleSelect(choice: ChoiceLabel) {
    const nextAnswers = { ...answers, [question.id]: choice };
    setAnswers(nextAnswers);

    setTimeout(() => {
      if (!isLastStep) {
        setStep((s) => s + 1);
        return;
      }
      const payload: ParticipantAnswer[] = questions.map((q) => ({
        questionId: q.id,
        choice: nextAnswers[q.id],
      }));
      saveSurveyAnswers(eventSlug, linkCode, payload);
      navigate(ROUTES.eventComplete(eventSlug, linkCode));
    }, AUTO_ADVANCE_DELAY_MS);
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-5 short:gap-3.5">
      <div className="flex flex-col items-center gap-3.5 short:gap-2.5">
        <EventLogo name={eventName} logo={eventLogo} size="sm" />
        <SurveyProgressBar total={questions.length} current={step} />
      </div>

      {/* 문항 길이와 무관하게 선택지 위치를 고정하도록 높이를 예약한다. */}
      <div className="flex min-h-24 flex-col items-center justify-center px-1 short:min-h-20">
        <SurveyQuestionText question={question} />
      </div>

      <SurveyChoiceList question={question} selected={answers[question.id]} onSelect={handleSelect} />

      {/* 이전 버튼이 없어도 자리를 예약해 높이를 유지한다. */}
      <div className="flex h-6 items-center justify-center">
        <button
          type="button"
          onClick={() => setStep((s) => s - 1)}
          disabled={step === 0}
          aria-hidden={step === 0}
          className="flex items-center gap-0.5 pr-1 text-[clamp(13px,3.4cqw,17px)] font-medium text-muted-foreground transition-colors hover:text-foreground disabled:invisible"
        >
          <ChevronLeft className="size-4" />
          {text.back}
        </button>
      </div>
    </div>
  );
}
