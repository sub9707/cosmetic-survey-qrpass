/**
 * Worker 바인딩 + 환경변수. `wrangler.jsonc` 와 `.dev.vars` / `wrangler secret` 에 대응.
 * (원한다면 `wrangler types` 로 생성되는 타입으로 대체 가능)
 */
export interface Env {
  /** D1 데이터베이스 */
  DB: D1Database;
  /** SPA 정적 자산 (dist) — `not_found_handling: single-page-application` */
  ASSETS: Fetcher;

  // ---- 레이트 리밋 (wrangler.jsonc `ratelimits`) ----
  // Workers 내장 레이트 리미터. 대시보드 리소스가 아니라 Worker 로컬 네임스페이스라
  // namespace_id 는 이 Worker 안에서만 유일하면 된다. period 는 10 또는 60만 가능.
  //
  // 공개 퍼널(등록/조회)에는 IP 제한을 두지 않는다 — 같은 대학 와이파이·통신사 NAT 뒤의
  // 정상 참가자들이 서로를 차단하기 때문이며, 봇 방어는 Turnstile 이 맡는다.
  /** 스태프/관리자 로그인 (브루트포스) — IP 기준 */
  RL_LOGIN: RateLimit;
  /** 패스 상태 폴링 — participantId 기준이라 같은 망의 다른 사람에게 영향이 없다 */
  RL_STATUS: RateLimit;

  /** 카카오 알림톡 모드. mock = 콘솔 로그만, live = Solapi 실발송 */
  KAKAO_MODE: string;
  /** 스태프/관리자 세션 JWT 서명 키 (secret) */
  JWT_SECRET: string;
  /** 참가자 이름/전화번호 암호화 키 — 64자리 hex (32바이트) (secret) */
  PII_ENCRYPTION_KEY: string;

  // ---- Solapi 알림톡 (KAKAO_MODE=live 일 때만 사용) ----
  // API 키/시크릿/PFID/템플릿ID 가 하나라도 비면 발송을 시도하지 않고 FAILED 로 기록한다
  // (mock 으로 폴백하면 안 보낸 걸 SENT 로 기록하게 된다 — getNotificationSender 참고).
  /** Solapi 콘솔 → 개발/연동 → API Key (secret) */
  SOLAPI_API_KEY?: string;
  /** 같은 화면의 API Secret — 발급 시 1회만 노출된다 (secret) */
  SOLAPI_API_SECRET?: string;
  /** 카카오 채널 연동 후 발급되는 발신프로필 ID (`KA01PF...`) */
  SOLAPI_PFID?: string;
  /** 승인된 알림톡 템플릿 ID (`KA01TP...`) */
  SOLAPI_TEMPLATE_ID?: string;
  /**
   * Solapi 에 사전 등록·인증된 발신번호. SMS/LMS 대체발송에만 쓰이므로,
   * 대체발송을 안 쓰면(기본값) 없어도 된다.
   */
  SOLAPI_SENDER_PHONE?: string;
  /**
   * "1" 이면 알림톡 실패 시 SMS/LMS 로 대체발송한다. 별도 과금이라 기본은 꺼짐.
   * 켜려면 SOLAPI_SENDER_PHONE 도 함께 있어야 한다.
   */
  SOLAPI_ENABLE_SMS?: string;

  /**
   * 패스 페이지 절대 주소의 베이스 (예: https://xxx.workers.dev).
   *
   * 알림톡 버튼 URL 의 도메인은 승인 템플릿에 박혀 있어 여기서 못 바꾼다 —
   * 이 값은 로그/디버깅용 패스 URL 을 만드는 데 쓰이며, 승인 도메인과 같게 유지해야
   * 로그에 찍힌 주소와 실제 발송 링크가 어긋나지 않는다.
   */
  PUBLIC_BASE_URL?: string;

  /**
   * Turnstile 위젯 시크릿 키 (secret). 설정돼 있으면 공개 등록 POST 에서 토큰 검증을
   * 강제하고, 비어 있으면 검증을 건너뛴다(개발/테스트). 배포 시 반드시 설정할 것.
   */
  TURNSTILE_SECRET_KEY?: string;
  /**
   * Turnstile 위젯 사이트 키 (공개값 — 브라우저에 그대로 노출된다).
   * 비어 있으면 폼에 위젯을 렌더하지 않는다. 시크릿과 반드시 같은 위젯의 것이어야 한다.
   */
  TURNSTILE_SITE_KEY?: string;
}
