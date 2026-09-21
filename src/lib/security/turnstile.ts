const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type TurnstileResult =
  /** 검증 통과 */
  | { status: "OK" }
  /** 시크릿이 설정돼 있지 않아 검증을 건너뜀 (개발/테스트) */
  | { status: "SKIPPED" }
  /** 토큰이 없거나 유효하지 않음 */
  | { status: "FAILED" };

/**
 * Turnstile 토큰을 Cloudflare 에 확인한다 (Siteverify).
 *
 * ⚠️ 공개 등록 경로에는 IP 레이트 리밋이 없다 (같은 대학 와이파이의 정상 참가자들이
 * 서로를 차단하기 때문). 따라서 **이 검증이 봇 방어의 유일한 수단**이다.
 *
 * secret 이 비어 있으면 SKIPPED — 위젯을 아직 만들지 않은 개발 환경에서 폼이 막히지
 * 않게 하기 위함이다. 다만 그 상태는 등록이 무방비라는 뜻이라 에러 로그를 크게 남긴다.
 *
 * 네트워크 오류로 확인 자체가 실패하면 통과시킨다(fail-open). Cloudflare 일시 장애로
 * 행사 당일 등록이 전면 중단되는 쪽이 더 나쁘다는 판단이다.
 */
export async function verifyTurnstile(
  secret: string | undefined,
  token: string | undefined,
  remoteIp?: string,
): Promise<TurnstileResult> {
  if (!secret) {
    console.error(
      "[turnstile] TURNSTILE_SECRET_KEY 가 없어 봇 검증을 건너뛴다 — 등록이 무방비 상태다.",
    );
    return { status: "SKIPPED" };
  }
  if (!token) return { status: "FAILED" };

  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  if (remoteIp && remoteIp !== "local") form.append("remoteip", remoteIp);

  try {
    const res = await fetch(VERIFY_URL, { method: "POST", body: form });
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (data.success) return { status: "OK" };
    console.warn(`[turnstile] 검증 실패: ${(data["error-codes"] ?? []).join(",") || "unknown"}`);
    return { status: "FAILED" };
  } catch (err) {
    console.error("[turnstile] 확인 요청 실패 — 통과시킴:", err);
    return { status: "SKIPPED" };
  }
}
