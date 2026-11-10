/** Worker 바인딩과 환경변수 (`wrangler.jsonc`, `.dev.vars`, `wrangler secret`). */
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;

  /** 스태프/관리자 로그인 제한 (IP 기준) */
  RL_LOGIN: RateLimit;
  /** 패스 상태 폴링 제한 (participantId 기준) */
  RL_STATUS: RateLimit;

  /** 알림톡 모드. mock: 콘솔 로그만, live: Solapi 발송 */
  KAKAO_MODE: string;
  /** 세션 JWT 서명 키 (secret) */
  JWT_SECRET: string;
  /** 참가자 개인정보 암호화 키. 64자리 hex (secret) */
  PII_ENCRYPTION_KEY: string;

  // Solapi 알림톡 (KAKAO_MODE=live). 필수 값이 하나라도 비면 발송하지 않고 FAILED 로 기록한다.
  SOLAPI_API_KEY?: string;
  SOLAPI_API_SECRET?: string;
  /** 발신프로필 ID (`KA01PF...`) */
  SOLAPI_PFID?: string;
  /** 알림톡 템플릿 ID (`KA01TP...`) */
  SOLAPI_TEMPLATE_ID?: string;
  /** SMS/LMS 대체발송용 발신번호 */
  SOLAPI_SENDER_PHONE?: string;
  /** "1" 이면 알림톡 실패 시 SMS/LMS 대체발송 (별도 과금) */
  SOLAPI_ENABLE_SMS?: string;

  /** 패스 페이지 절대 URL 의 베이스. 알림톡 템플릿에 승인된 도메인과 같아야 한다. */
  PUBLIC_BASE_URL?: string;

  /** 비어 있으면 등록 시 Turnstile 검증을 건너뛴다 (로컬 개발용). */
  TURNSTILE_SECRET_KEY?: string;
  /** 공개값. 비어 있으면 폼에 위젯을 렌더하지 않는다. */
  TURNSTILE_SITE_KEY?: string;
}
