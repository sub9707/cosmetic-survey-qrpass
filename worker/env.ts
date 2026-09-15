/**
 * Worker 바인딩 + 환경변수. `wrangler.jsonc` 와 `.dev.vars` / `wrangler secret` 에 대응.
 * (원한다면 `wrangler types` 로 생성되는 타입으로 대체 가능)
 */
export interface Env {
  /** D1 데이터베이스 */
  DB: D1Database;
  /** SPA 정적 자산 (dist) — `not_found_handling: single-page-application` */
  ASSETS: Fetcher;

  /** 카카오 알림톡 모드. mock = 콘솔 로그만, live = 실제 발송 (추후 Solapi) */
  KAKAO_MODE: string;
  /** 스태프/관리자 세션 JWT 서명 키 (secret) */
  JWT_SECRET: string;
  /** 참가자 이름/전화번호 암호화 키 — 64자리 hex (32바이트) (secret) */
  PII_ENCRYPTION_KEY: string;
}
