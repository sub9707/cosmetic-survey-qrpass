import { CHOICE_LABELS, PUBLIC_SURVEY_QUESTION_COUNT, type ChoiceLabel } from "@/lib/public-survey/result";

/**
 * 공개 설문 답변을 브라우저에 저장해, 탭이 다시 로드돼도 결과 화면을 복원한다.
 * 저장소를 쓸 수 없는 환경에서는 무시한다.
 */
const STORAGE_KEY = "qr-pass:public-survey:answers";

export function loadSavedAnswers(): ChoiceLabel[] | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const valid =
      Array.isArray(parsed) &&
      parsed.length === PUBLIC_SURVEY_QUESTION_COUNT &&
      parsed.every((a) => (CHOICE_LABELS as readonly unknown[]).includes(a));
    return valid ? (parsed as ChoiceLabel[]) : null;
  } catch {
    return null;
  }
}

export function saveAnswers(answers: ChoiceLabel[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
  } catch {
    // 저장 실패는 무시한다.
  }
}

export function clearSavedAnswers() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 무시한다.
  }
}
