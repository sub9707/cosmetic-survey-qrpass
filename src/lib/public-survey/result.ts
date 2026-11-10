/** 설문 추천 로직. 클라이언트와 Worker 가 함께 쓰므로 DOM/React 에 의존하지 않는다. */
export const CHOICE_LABELS = ["A", "B", "C", "D"] as const;
export type ChoiceLabel = (typeof CHOICE_LABELS)[number];

/** 문항 수. DB 컬럼(q1~q5)과 맞아야 한다. */
export const PUBLIC_SURVEY_QUESTION_COUNT = 5;

/** 최다 선택 라벨별 추천 루틴명. 응답 언어와 무관하게 이 값이 DB `result` 에 저장된다. */
export const RESULT_NAMES: Record<ChoiceLabel, string> = {
  A: "쌩얼도 빛나는 촉촉 콜라겐 루틴!",
  B: "매일 챙기는 화잘먹 콜라겐 루틴!",
  C: "풀메를 위한 쫀쫀 콜라겐 루틴",
  D: "집중 화잘먹 콜라겐 루틴!",
};

/** 최다 선택 라벨. 동률이면 CHOICE_LABELS 순서상 앞선 라벨. */
export function recommendChoice(answers: readonly ChoiceLabel[]): ChoiceLabel {
  const counts: Record<ChoiceLabel, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const choice of answers) {
    counts[choice]++;
  }

  return CHOICE_LABELS.reduce((best, label) => (counts[label] > counts[best] ? label : best), CHOICE_LABELS[0]);
}
