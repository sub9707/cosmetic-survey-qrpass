import type { PublicSurveyQuestion } from "@/lib/public-survey/questions";

/** 문항 번호("Q1.")와 질문 본문 */
export function SurveyQuestionText({ question }: { question: PublicSurveyQuestion }) {
  return (
    <p className="text-center text-[38px] leading-[1.55] font-bold tracking-tight text-balance whitespace-pre-line text-foreground">
      {`Q${question.order}.\n${question.question}`}
    </p>
  );
}
