import { Hono } from "hono";
import { verifyPassword } from "@/lib/auth/password";
import { getRepositories } from "@/lib/db/provider";
import { staffLoginSchema } from "@/lib/validation/staff";
import type { Env } from "../env";
import { rateLimit } from "../middleware/rate-limit";
import { clearStaffSession, createStaffSession } from "../session";

export const authRoutes = new Hono<{ Bindings: Env }>();

// 비밀번호 대입 공격 방어. 사람이 로그인 폼을 쓰는 속도에는 영향이 없다.
authRoutes.post("/staff-login", rateLimit("RL_LOGIN"), async (c) => {
  const parsed = staffLoginSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ success: false, status: "INVALID_INPUT" }, 400);
  }

  const { staff } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const found = await staff.findByUsername(parsed.data.username);
  if (!found || !(await verifyPassword(parsed.data.password, found.passwordHash))) {
    return c.json({ success: false, status: "INVALID_CREDENTIALS" }, 401);
  }

  await createStaffSession(c, { staffId: found.id, name: found.name, role: found.role });
  return c.json({ success: true, staff: { name: found.name, role: found.role } });
});

authRoutes.post("/staff-logout", (c) => {
  clearStaffSession(c);
  return c.json({ success: true });
});
