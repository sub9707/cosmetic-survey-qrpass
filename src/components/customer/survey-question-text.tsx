import type { EventSurveyQuestion } from "@/types/event";

/** 문항 번호("Q1.")와 질문 본문 */
export function SurveyQuestionText({ question }: { question: EventSurveyQuestion }) {
  return (
    <p className="text-center text-[clamp(15px,4.4cqw,23px)] leading-[1.65] font-bold tracking-tight text-balance whitespace-pre-line">
      {`Q${question.order}.\n${question.question}`}
    </p>
  );
}
