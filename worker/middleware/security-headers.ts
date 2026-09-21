import type { MiddlewareHandler } from "hono";
import type { Env } from "../env";

/**
 * 전역 보안 헤더.
 *
 * - X-Frame-Options: 관리자/스태프 화면이 iframe 에 얹혀 클릭재킹당하는 것을 막는다.
 * - Permissions-Policy: camera 는 QR 스캐너가 쓰므로 self 만 허용하고 나머지는 차단.
 * - 캐시: API 응답에 개인정보가 섞이므로 중간 캐시에 절대 남지 않게 한다.
 *
 * CSP 는 넣지 않았다 — QR 이 data: URI 이고 Tailwind 가 인라인 스타일을 쓰기 때문에
 * 잘못 좁히면 화면이 깨진다. 넣는다면 report-only 로 먼저 관찰할 것.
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
