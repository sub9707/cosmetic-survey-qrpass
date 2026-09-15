import { jwtVerify, SignJWT } from "jose";
import { STAFF_SESSION_TTL_SECONDS, type StaffRole } from "@/lib/constants";
import type { StaffSession } from "@/types/staff";

/** jose = Web Crypto 기반 → Cloudflare Workers에서 그대로 동작. 서명 키는 `JWT_SECRET`. */
function secretKey(secret: string): Uint8Array {
  if (!secret) throw new Error("JWT_SECRET이 비어 있습니다.");
  return new TextEncoder().encode(secret);
}

export async function signStaffToken(secret: string, session: StaffSession): Promise<string> {
  return new SignJWT({ staffId: session.staffId, name: session.name, role: session.role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${STAFF_SESSION_TTL_SECONDS}s`)
    .sign(secretKey(secret));
}

export async function verifyStaffToken(secret: string, token: string): Promise<StaffSession | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(secret));
    if (
      typeof payload.staffId !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }
    return { staffId: payload.staffId, name: payload.name, role: payload.role as StaffRole };
  } catch {
    return null;
  }
}
