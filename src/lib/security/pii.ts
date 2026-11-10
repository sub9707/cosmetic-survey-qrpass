/**
 * 참가자 개인정보 암호화(AES-256-GCM)와 전화번호 블라인드 인덱스(HMAC-SHA256).
 * 키(`PII_ENCRYPTION_KEY`)를 교체하면 기존 데이터를 복호화할 수 없고 중복 확인도 깨진다.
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

/** 키 hex 별로 import 한 CryptoKey 를 재사용한다. */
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
  // Web Crypto 는 ciphertext 뒤에 16바이트 tag 를 붙여 반환한다.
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

/** 전화번호 중복 확인용 블라인드 인덱스. 암호문은 IV 가 매번 달라 조회에 쓸 수 없다. */
export async function hashPhoneForLookup(keyHex: string, normalizedPhone: string): Promise<string> {
  const { hmac } = await getKeys(keyHex);
  const sig = await crypto.subtle.sign("HMAC", hmac, new TextEncoder().encode(normalizedPhone));
  return bytesToHex(new Uint8Array(sig));
}

/** 검색 비교용 정규화 (공백 제거, NFC, 소문자) */
export function normalizeForSearch(text: string): string {
  return text.normalize("NFC").replace(/\s+/g, "").toLowerCase();
}
