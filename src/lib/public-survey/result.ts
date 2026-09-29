/**
 * 공개 설문(/public-survey) 추천 로직 — 클라이언트(결과 화면)와 워커(저장 시 결과 산출)가 함께 쓴다.
 * 워커 쪽에서도 import 하므로 DOM/React 의존성을 두지 않는다.
 */
export const CHOICE_LABELS = ["A", "B", "C", "D"] as const;
export type ChoiceLabel = (typeof CHOICE_LABELS)[number];

/** 문항 수 — 문항 목록(questions.ts)과 DB 컬럼(q1~q5)이 이 값에 맞춰져 있다. */
export const PUBLIC_SURVEY_QUESTION_COUNT = 5;

/**
 * 최다 선택 라벨별 추천 루틴명 — 결과 화면(한국어) 헤드라인과 같은 문구다.
 * DB `result` 컬럼에 이 문자열이 그대로 저장되며, 영어로 참여해도 이 한국어 값이 저장된다.
 */
export const RESULT_NAMES: Record<ChoiceLabel, string> = {
  A: "쌩얼도 빛나는 촉촉 콜라겐 루틴!",
  B: "매일 챙기는 화잘먹 콜라겐 루틴!",
  C: "풀메를 위한 쫀쫀 콜라겐 루틴",
  D: "집중 화잘먹 콜라겐 루틴!",
};

/** 최다 선택된 라벨을 반환한다. 동률이면 CHOICE_LABELS 순서상 먼저 나온 라벨을 우선한다. */
export function recommendChoice(answers: readonly ChoiceLabel[]): ChoiceLabel {
  const counts: Record<ChoiceLabel, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const choice of answers) {
    counts[choice]++;
  }

  return CHOICE_LABELS.reduce((best, label) => (counts[label] > counts[best] ? label : best), CHOICE_LABELS[0]);
}
