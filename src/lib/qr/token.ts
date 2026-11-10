/** QR 에는 개인정보 없이 랜덤 토큰만 담는다. */
export function generateQrToken(): string {
  return crypto.randomUUID();
}

/** 스캔 조회용 SHA-256 해시 */
export async function hashQrToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  let hex = "";
  for (const b of new Uint8Array(digest)) hex += b.toString(16).padStart(2, "0");
  return hex;
}
