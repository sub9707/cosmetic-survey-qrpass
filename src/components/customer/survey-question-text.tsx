import type { EventSurveyQuestion } from "@/types/event";

/**
 * 문항 머리("Q1.")와 질문 본문을 한 덩어리로 가운데 정렬해서 보여준다.
 * 시안처럼 같은 크기·굵기로 이어 붙이되, 줄 간격은 넉넉히 줘서 답답해 보이지 않게 한다.
 */
export function SurveyQuestionText({ question }: { question: EventSurveyQuestion }) {
  return (
    <p className="text-center text-[clamp(15px,4.4cqw,23px)] leading-[1.65] font-bold tracking-tight text-balance whitespace-pre-line">
      {`Q${question.order}.\n${question.question}`}
    </p>
  );
}
