import type { ParticipantAnswer } from "@/types/participant";

/**
 * 설문 응답을 브라우저 sessionStorage에 임시 보관한다.
 * 설문(survey) 단계와 제출 폼(complete) 단계가 서로 다른 라우트라서,
 * 마지막 제출 시점까지 답변을 들고 넘기는 용도로만 쓴다 (draft.md §15).
 *
 * 키에 배포 링크 코드까지 넣는 이유: 같은 탭에서 다른 대학 링크로 다시 들어왔을 때
 * 이전 링크에서 하다 만 답변이 새어 들어가지 않게 하기 위함.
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

/**
 * 저장된 답변이 "이번 행사의 문항을 전부 채운, 유효한" 상태인지 확인한다.
 * 단순히 "값이 하나라도 있는지"만 보면, 예전에(같은 브라우저 탭에서) 설문을 하다 만
 * 이전 흔적이 남아 있을 때도 통과해버리는 문제가 있어 문항 id 전체 일치까지 확인한다.
 */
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
