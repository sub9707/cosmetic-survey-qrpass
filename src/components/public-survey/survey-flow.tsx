import { ChevronLeft, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EventLogo } from "@/components/public-survey/event-logo";
import { EventPageFrame } from "@/components/public-survey/event-page-frame";
import { SurveyChoiceList } from "@/components/public-survey/survey-choice-list";
import { SurveyProgressBar } from "@/components/public-survey/survey-progress-bar";
import { SurveyQuestionText } from "@/components/public-survey/survey-question-text";
import { EVENT_LOGO, EVENT_NAME } from "@/lib/public-survey/constants";
import { useSurveyContent } from "@/lib/public-survey/content";
import type { PublicSurveyQuestion } from "@/lib/public-survey/questions";
import type { ChoiceLabel } from "@/lib/public-survey/result";

const AUTO_ADVANCE_DELAY_MS = 300;

const NAV_BUTTON_CLASS =
  "flex h-14 items-center gap-2 rounded-full border border-event-primary/25 bg-white px-7 text-[22px] font-semibold tracking-tight text-event-primary/80 shadow-[0_4px_14px_-6px_color-mix(in_oklch,var(--event-primary)_35%,transparent)] transition-all active:scale-95 active:bg-event-primary-soft active:text-event-primary disabled:invisible";

interface SurveyFlowProps {
  questions: PublicSurveyQuestion[];
  onComplete: (answers: ChoiceLabel[]) => void;
  onExit: () => void;
}

export function SurveyFlow({ questions, onComplete, onExit }: SurveyFlowProps) {
  const t = useSurveyContent();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, ChoiceLabel>>({});
  // 자동 넘김 대기 중 연타로 두 문항이 넘어가지 않도록 입력을 막는다.
  const advancingRef = useRef(false);
  // 대기 중 화면을 떠나면 반드시 취소해야 한다 (마지막 문항 뒤 결과가 저장되는 문제).
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
  }, []);

  // 문항이 바뀌면 스크롤을 맨 위로 되돌린다.
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [step]);

  const question = questions[step];
  const isLastStep = step === questions.length - 1;

  function handleSelect(choice: ChoiceLabel) {
    if (advancingRef.current) return;
    advancingRef.current = true;

    const nextAnswers = { ...answers, [question.id]: choice };
    setAnswers(nextAnswers);

    advanceTimerRef.current = setTimeout(() => {
      advanceTimerRef.current = null;
      advancingRef.current = false;
      if (!isLastStep) {
        setStep((s) => s + 1);
        return;
      }
      onComplete(questions.map((q) => nextAnswers[q.id]));
    }, AUTO_ADVANCE_DELAY_MS);
  }

  function handleBack() {
    if (advancingRef.current) return;
    setStep((s) => s - 1);
  }

  return (
    <EventPageFrame>
      {/* 내용이 넘치면 이 영역만 스크롤되고, 넘치지 않으면 세로 가운데 정렬된다. */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="flex min-h-full flex-col justify-center px-12 pt-4 pb-4">
          <div className="flex flex-col items-center gap-7">
            <EventLogo name={EVENT_NAME} logo={EVENT_LOGO} size="sm" />
            <SurveyProgressBar total={questions.length} current={step} />
          </div>

          {/* 문항마다 key 로 다시 마운트해 등장 애니메이션을 준다. */}
          <div key={question.id} className="question-enter mt-8 flex flex-col gap-9">
            {/* 선택지 위치가 흔들리지 않도록 문항 3줄 높이를 예약한다. */}
            <div className="flex min-h-[180px] items-center justify-center">
              <SurveyQuestionText question={question} />
            </div>

            <SurveyChoiceList question={question} selected={answers[question.id]} onSelect={handleSelect} />
          </div>
        </div>
      </div>

      {/* 이전 버튼은 첫 문항에서도 자리를 차지해 레이아웃을 유지한다. */}
      <nav className="flex h-28 shrink-0 items-center justify-between px-8">
        <button
          type="button"
          onClick={handleBack}
          disabled={step === 0}
          aria-hidden={step === 0}
          className={NAV_BUTTON_CLASS}
        >
          <ChevronLeft className="-ml-1 size-6" strokeWidth={2.25} />
          {t.nav.back}
        </button>
        <button type="button" onClick={onExit} className={NAV_BUTTON_CLASS}>
          <RotateCcw className="size-5" strokeWidth={2.25} />
          {t.nav.restart}
        </button>
      </nav>
    </EventPageFrame>
  );
}
