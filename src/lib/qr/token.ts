/** QR에는 개인정보를 담지 않고 랜덤 토큰만 담는다. */
export function generateQrToken(): string {
  return crypto.randomUUID();
}

/** 원문 토큰은 저장하지 않고(또는 별도로) 스캔 조회는 이 해시로 한다. Web Crypto SHA-256. */
export async function hashQrToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  let hex = "";
  for (const b of new Uint8Array(digest)) hex += b.toString(16).padStart(2, "0");
  return hex;
}
