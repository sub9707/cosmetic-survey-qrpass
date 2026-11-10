import type { ParticipantAnswer } from "@/types/participant";

/**
 * 설문 단계에서 제출 단계까지 답변을 sessionStorage 로 넘긴다.
 * 다른 대학 링크의 답변이 섞이지 않도록 키에 링크 코드를 포함한다.
 */
const storageKey = (eventSlug: string, linkCode: string) =>
  `qr-pass:survey:${eventSlug}:${linkCode}`;

export function saveSurveyAnswers(
  eventSlug: string,
  linkCode: string,
  answers: ParticipantAnswer[],
) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(storageKey(eventSlug, linkCode), JSON.stringify(answers));
}

export function loadSurveyAnswers(eventSlug: string, linkCode: string): ParticipantAnswer[] {
  if (typeof window === "undefined") return [];
  const raw = sessionStorage.getItem(storageKey(eventSlug, linkCode));
  if (!raw) return [];
  try {
    return JSON.parse(raw) as ParticipantAnswer[];
  } catch {
    return [];
  }
}

export function clearSurveyAnswers(eventSlug: string, linkCode: string) {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(storageKey(eventSlug, linkCode));
}

/** 저장된 답변이 이 행사의 모든 문항을 유효하게 채웠는지 확인한다. */
export function hasCompleteSurveyAnswers(
  eventSlug: string,
  linkCode: string,
  questionIds: string[],
): boolean {
  const answers = loadSurveyAnswers(eventSlug, linkCode);
  if (answers.length !== questionIds.length) return false;
  const answeredIds = new Set(answers.map((a) => a.questionId));
  return questionIds.every((id) => answeredIds.has(id));
}
