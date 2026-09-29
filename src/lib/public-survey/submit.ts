import type { ChoiceLabel } from "@/lib/public-survey/result";

const RETRY_DELAYS_MS = [1000, 3000];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 익명 설문 응답 저장. 화면 흐름(로딩 → 결과)은 저장 결과를 기다리지 않으므로,
 * 실패해도 잠깐 뒤 두 번까지만 다시 시도하고 조용히 끝낸다.
 * keepalive — 결과 화면에서 바로 탭을 닫아도 요청이 끝까지 전송되게 한다.
 */
export async function submitPublicSurvey(answers: ChoiceLabel[]): Promise<void> {
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const res = await fetch("/api/public-survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
        keepalive: true,
      });
      // 400(형식 오류)은 다시 보내도 같으므로 재시도하지 않는다.
      if (res.ok || res.status === 400) return;
    } catch (err) {
      console.error("[public-survey] 저장 실패", err);
    }
    if (attempt < RETRY_DELAYS_MS.length) await wait(RETRY_DELAYS_MS[attempt]);
  }
}
