import type { Context, MiddlewareHandler } from "hono";
import type { Env } from "../env";

type Ctx = Context<{ Bindings: Env }>;

/** X-Forwarded-For 는 위조 가능하므로 CF-Connecting-IP 를 쓴다. 로컬에는 헤더가 없다. */
export function clientIp(c: Ctx): string {
  return c.req.header("CF-Connecting-IP") ?? c.req.header("X-Real-IP") ?? "local";
}

/** 리미터 자체가 실패하면(바인딩 누락 등) 요청을 막지 않고 로그만 남긴다. */
export function rateLimit(
  binding: "RL_LOGIN" | "RL_STATUS",
  keyOf: (c: Ctx) => string = clientIp,
): MiddlewareHandler<{ Bindings: Env }> {
  return async (c, next) => {
    const limiter = c.env[binding];
    if (limiter) {
      try {
        const { success } = await limiter.limit({ key: keyOf(c as Ctx) });
        if (!success) {
          return c.json({ success: false, status: "RATE_LIMITED" }, 429, {
            "Retry-After": "60",
          });
        }
      } catch (err) {
        console.error(`[rate-limit] ${binding} 확인 실패 — 통과시킴:`, err);
      }
    }
    await next();
  };
}
