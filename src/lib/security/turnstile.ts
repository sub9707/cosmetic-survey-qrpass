const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type TurnstileResult =
  /** 검증 통과 */
  | { status: "OK" }
  /** 시크릿이 설정돼 있지 않아 검증을 건너뜀 (개발/테스트) */
  | { status: "SKIPPED" }
  /** 토큰이 없거나 유효하지 않음 */
  | { status: "FAILED" };

/**
 * Turnstile 토큰 검증 (Siteverify). 공개 등록 경로의 유일한 봇 방어 수단이다.
 * secret 이 비어 있으면 건너뛰고, 검증 요청 자체가 실패하면 등록을 막지 않는다(fail-open).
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
