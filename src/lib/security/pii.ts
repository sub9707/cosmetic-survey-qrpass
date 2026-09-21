/**
 * 참가자 이름/전화번호처럼 "다시 평문으로 보여줘야 하는" 개인정보의 양방향 암호화 (AES-256-GCM)
 * + 전화번호 중복확인용 블라인드 인덱스(HMAC-SHA256).
 *
 * Cloudflare Workers 런타임용 — Web Crypto(`crypto.subtle`)만 사용하며 모든 함수가 async.
 * 키는 `PII_ENCRYPTION_KEY`(64자리 hex = 32바이트) 를 인자로 받는다.
 *
 * ⚠️ 키를 분실/교체하면 그 전에 저장된 값은 복호화 불가 + 블라인드 인덱스도 값이 달라져 중복확인이 깨진다.
 */

const IV_LENGTH = 12; // GCM 권장 nonce 길이
const TAG_LENGTH_BITS = 128;

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) throw new Error("hex 문자열 길이가 홀수입니다.");
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += b.toString(16).padStart(2, "0");
  return s;
}

/** 같은 키 hex에 대해 import된 CryptoKey를 재사용한다. */
const keyCache = new Map<string, Promise<{ aes: CryptoKey; hmac: CryptoKey }>>();

function getKeys(keyHex: string): Promise<{ aes: CryptoKey; hmac: CryptoKey }> {
  let cached = keyCache.get(keyHex);
  if (!cached) {
    cached = (async () => {
      const raw = hexToBytes(keyHex);
      if (raw.length !== 32) {
        throw new Error("PII_ENCRYPTION_KEY는 32바이트(64자리 hex)여야 합니다.");
      }
      const [aes, hmac] = await Promise.all([
        crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]),
        crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]),
      ]);
      return { aes, hmac };
    })();
    keyCache.set(keyHex, cached);
  }
  return cached;
}

/** 저장 포맷: "<ivHex>:<authTagHex>:<cipherHex>" */
export async function encryptPii(keyHex: string, plain: string): Promise<string> {
  const { aes } = await getKeys(keyHex);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const data = new TextEncoder().encode(plain);
  const buf = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: TAG_LENGTH_BITS }, aes, data),
  );
  // Web Crypto는 ciphertext || tag(16B) 를 이어붙여 반환한다. 뒤 16바이트가 tag.
  const tag = buf.slice(buf.length - 16);
  const cipher = buf.slice(0, buf.length - 16);
  return `${bytesToHex(iv)}:${bytesToHex(tag)}:${bytesToHex(cipher)}`;
}

export async function decryptPii(keyHex: string, stored: string): Promise<string> {
  const [ivHex, tagHex, cipherHex] = stored.split(":");
  if (!ivHex || !tagHex || !cipherHex) {
    throw new Error("암호화된 값의 형식이 올바르지 않습니다.");
  }
  const { aes } = await getKeys(keyHex);
  const cipher = hexToBytes(cipherHex);
  const tag = hexToBytes(tagHex);
  const combined = new Uint8Array(cipher.length + tag.length);
  combined.set(cipher, 0);
  combined.set(tag, cipher.length);
  const plainBuf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: hexToBytes(ivHex), tagLength: TAG_LENGTH_BITS },
    aes,
    combined,
  );
  return new TextDecoder().decode(plainBuf);
}

/**
 * 전화번호 중복등록 확인용 블라인드 인덱스. 값이 같으면 항상 같은 해시가 나와야
 * DB에서 UNIQUE/WHERE로 조회할 수 있다 (encryptPii는 매번 IV가 달라 조회에 못 씀).
 */
export async function hashPhoneForLookup(keyHex: string, normalizedPhone: string): Promise<string> {
  const { hmac } = await getKeys(keyHex);
  const sig = await crypto.subtle.sign("HMAC", hmac, new TextEncoder().encode(normalizedPhone));
  return bytesToHex(new Uint8Array(sig));
}

/** 검색어/이름 비교용 정규화 — 공백을 없애고 유니코드 정규형과 대소문자를 맞춘다. */
export function normalizeForSearch(text: string): string {
  return text.normalize("NFC").replace(/\s+/g, "").toLowerCase();
}
