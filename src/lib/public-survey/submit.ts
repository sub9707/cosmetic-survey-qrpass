import type { ChoiceLabel } from "@/lib/public-survey/result";

const RETRY_DELAYS_MS = [1000, 3000];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 익명 설문 응답 저장. 화면은 결과를 기다리지 않으며, 실패 시 두 번까지 재시도한다.
 * 탭을 바로 닫아도 전송되도록 keepalive 를 쓴다.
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
      // 400 은 재시도해도 결과가 같다.
      if (res.ok || res.status === 400) return;
    } catch (err) {
      console.error("[public-survey] 저장 실패", err);
    }
    if (attempt < RETRY_DELAYS_MS.length) await wait(RETRY_DELAYS_MS[attempt]);
  }
}
