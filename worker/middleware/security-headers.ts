import type { MiddlewareHandler } from "hono";
import type { Env } from "../env";

/**
 * 전역 보안 헤더. API 응답에는 개인정보가 포함되므로 캐시를 막는다.
 * CSP 는 data: URI QR 과 인라인 스타일 때문에 아직 적용하지 않았다.
 */
export const securityHeaders: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header("Permissions-Policy", "camera=(self), microphone=(), geolocation=(), payment=()");
  if (c.req.path.startsWith("/api/")) {
    c.header("Cache-Control", "no-store");
  }
};
