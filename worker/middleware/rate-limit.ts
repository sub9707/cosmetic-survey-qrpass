import type { Context, MiddlewareHandler } from "hono";
import type { Env } from "../env";

type Ctx = Context<{ Bindings: Env }>;

/**
 * 레이트 리밋 키로 쓸 클라이언트 IP.
 * Cloudflare 앞단이 항상 붙여주는 CF-Connecting-IP 를 쓴다 (X-Forwarded-For 는 위조 가능).
 * 로컬 dev 에는 헤더가 없으므로 고정 키로 떨어뜨린다.
 */
export function clientIp(c: Ctx): string {
  return c.req.header("CF-Connecting-IP") ?? c.req.header("X-Real-IP") ?? "local";
}

/**
 * Workers 내장 레이트 리미터를 거는 미들웨어.
 *
 * 리미터 자체가 실패(바인딩 누락 등)하면 요청을 막지 않고 통과시킨다 —
 * 보호장치 고장이 서비스 중단으로 번지면 안 되기 때문. 대신 에러 로그를 남긴다.
 */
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
