import { CHOICE_LABELS, PUBLIC_SURVEY_QUESTION_COUNT, type ChoiceLabel } from "@/lib/public-survey/result";

/**
 * 공개 설문 결과(답변 라벨)를 브라우저에 남긴다.
 * 폰에서 다른 앱에 갔다 오면 브라우저가 탭을 버렸다가 새로 불러오는 일이 흔한데, 그때도
 * 본인 결과 화면이 그대로 보이게 하기 위함이다. 라벨만 저장하므로 언어를 바꿔도 같은 결과를 보여준다.
 *
 * 저장소가 막힌 환경(사생활 보호 모드 등)에서는 조용히 무시한다 — 그 경우 예전처럼 처음부터 시작한다.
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
    // 저장 실패는 무시 — 이번 방문 동안은 화면 상태로 유지된다.
  }
}

export function clearSavedAnswers() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 무시
  }
}
