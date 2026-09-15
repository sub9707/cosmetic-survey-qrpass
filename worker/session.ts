import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { signStaffToken, verifyStaffToken } from "@/lib/auth/jwt";
import { STAFF_SESSION_COOKIE, STAFF_SESSION_TTL_SECONDS } from "@/lib/constants";
import type { StaffSession } from "@/types/staff";
import type { Env } from "./env";

type Ctx = Context<{ Bindings: Env }>;

export async function createStaffSession(c: Ctx, session: StaffSession): Promise<void> {
  const token = await signStaffToken(c.env.JWT_SECRET, session);
  setCookie(c, STAFF_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true, // Workers는 항상 HTTPS
    sameSite: "Lax",
    path: "/",
    maxAge: STAFF_SESSION_TTL_SECONDS,
  });
}

export async function getStaffSession(c: Ctx): Promise<StaffSession | null> {
  const token = getCookie(c, STAFF_SESSION_COOKIE);
  if (!token) return null;
  return verifyStaffToken(c.env.JWT_SECRET, token);
}

export function clearStaffSession(c: Ctx): void {
  deleteCookie(c, STAFF_SESSION_COOKIE, { path: "/" });
}
