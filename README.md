# qr-pass

행사 QR 입장·설문 플랫폼. **Cloudflare Workers** 한 개가 SPA(정적 자산) + API(`/api/*`, Hono)를
같은 오리진에서 서빙한다. DB는 **D1**(SQLite), 세션/개인정보는 Web Crypto.

## 구조

- `worker/` — Hono API (`/api/*`) + SPA fallback(`ASSETS` 바인딩). `worker/index.ts` 가 엔트리.
- `worker/routes/` — auth / events / participants / check-in / staff / admin 라우트.
- `src/` — React SPA (`main.tsx`, `pages/`, `components/`, `client/hooks`).
- `src/lib/` — 프레임워크 비종속 로직. Worker와 SPA가 공유:
  - `db/` — D1 리포지토리(`repositories/d1/`), 스키마(`schema.ts`), drizzle 클라이언트.
  - `security/pii.ts` — 이름/전화 AES-256-GCM 암호화 + 전화 HMAC 블라인드 인덱스 (Web Crypto).
  - `auth/` — JWT(jose) 세션, bcryptjs 비밀번호.
  - `qr/` — 토큰 생성/해시, SVG QR 렌더.
  - `data/event.ts` — 단일 행사 정의(문항/문구/로고).
- `migrations/` — D1 스키마(drizzle-kit 생성) + 손으로 쓴 시드(`0001_seed.sql`, `0004_seed_event_schools.sql`).

## 대학 커뮤니티별 배포 링크

참여 신청은 **대학 커뮤니티별 전용 링크로만** 받는다. 학교마다 선착순 정원과 모집 마감일이 따로 있고,
링크 코드 없이 `/event/:slug` 로 들어오면 안내 페이지만 보여주고 참여를 막는다.

```
/event/:eventSlug/u/:linkCode            # 랜딩
/event/:eventSlug/u/:linkCode/survey     # 설문
/event/:eventSlug/u/:linkCode/complete   # 정보 입력·제출
/event/:eventSlug/pass/:participantId    # 발급된 패스 (채널 무관)
```

`linkCode` 는 학교를 유추할 수 없는 무작위 코드이고(`event_schools.link_code`), 통계·CSV에 쓰는
내부 슬러그(`event_schools.code`, 예: `dongduk`)와는 다른 값이다. 공개 API는 링크 코드 하나당
그 학교 정보만 돌려주며, 학교 목록 전체를 내려주는 공개 엔드포인트는 없다.

**실제 배포할 링크는 관리자 통계 화면(`/admin/:eventId`)의 "배포 링크" 섹션에서 확인한다.**
링크만 봐서는 어느 대학용인지 알 수 없으므로 커뮤니티에 올리기 전 반드시 여기서 대조할 것.
(이 문서에는 링크 코드 값을 적지 않는다.)

### 운영

| 작업 | SQL |
| --- | --- |
| 학교 추가 | `INSERT INTO event_schools (event_id, code, link_code, name, capacity, issued_count, sort_order, active, created_at, updated_at) VALUES (...)` |
| 정원 변경 | `UPDATE event_schools SET capacity = ? WHERE event_id = ? AND code = ?` |
| 모집 중단 | `UPDATE event_schools SET active = 0 WHERE ...` — 해당 링크는 즉시 안내 페이지로 떨어진다 |
| 링크 유출 시 교체 | `UPDATE event_schools SET link_code = ? WHERE ...` — 기존 링크 즉시 무효화, 발급된 QR 패스에는 영향 없음 |

새 링크 코드 생성:

```bash
node -e "console.log([...crypto.getRandomValues(new Uint8Array(10))].map(b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join(''))"
```

학교 추가·정원 변경은 전부 데이터라서 **코드 재배포가 필요 없다.**

## 개발

```bash
npm install
cp .dev.vars.example .dev.vars   # JWT_SECRET / PII_ENCRYPTION_KEY 를 openssl rand -hex 32 로 채움
npm run db:migrate:local          # 로컬 D1 에 스키마 + 시드 적용 (.wrangler/state)
npm run dev                       # vite + @cloudflare/vite-plugin (Worker를 workerd로 실행)
```

브라우저는 Vite dev 서버 주소(기본 `http://localhost:5173`)로 접속. `/api/*` 는 같은 포트에서 Worker가 처리.

데모 로그인: 스태프 `staff1` / `staff1234`, 관리자 `admin1` / `admin12345` (로그인 화면에 자동 로그인 버튼).

## 배포 (Cloudflare Workers)

```bash
wrangler login
wrangler d1 create qr-pass                 # 출력된 database_id 를 wrangler.jsonc 에 기입
wrangler d1 migrations apply qr-pass --remote
wrangler secret put JWT_SECRET
wrangler secret put PII_ENCRYPTION_KEY
npm run deploy                             # vite build && wrangler deploy
```

### 알림톡(Solapi) 연동

`KAKAO_MODE` 를 `live` 로 바꾸면 Solapi 로 실제 발송한다. 키/시크릿/PFID/템플릿ID 중
하나라도 비면 발송을 건너뛰고 `notification_status` 를 `FAILED` 로 남긴다 —
mock 으로 폴백하면 보내지 않은 것을 `SENT` 로 기록하게 되어 재발송 대상을 놓치기 때문이다.
어느 경우든 참가자 등록과 QR 발급은 그대로 성공한다.

```bash
wrangler secret put SOLAPI_API_KEY         # Solapi 콘솔 → 개발/연동 → API Key
wrangler secret put SOLAPI_API_SECRET      # 발급 시 1회만 노출됨
```

나머지는 비밀이 아니므로 `wrangler.jsonc` 의 `vars` 에 채운다.

| 값 | 설명 |
| --- | --- |
| `SOLAPI_PFID` | 카카오 채널 연동 후 발급되는 발신프로필 ID (`KA01PF...`) |
| `SOLAPI_TEMPLATE_ID` | 승인된 알림톡 템플릿 ID (`KA01TP...`) |
| `SOLAPI_SENDER_PHONE` | 사전 등록·인증된 발신번호. SMS 대체발송용이라 안 쓰면 비워도 된다 |
| `SOLAPI_ENABLE_SMS` | `1` 이면 알림톡 실패 시 SMS/LMS 대체발송 (별도 과금). 기본 꺼짐 |
| `PUBLIC_BASE_URL` | 알림톡 버튼이 여는 절대 주소. **승인 템플릿에 등록한 도메인과 일치해야 한다** |

> 승인 템플릿("Digital Pass가 발급되었어요")의 치환변수는 `#{이름}` `#{고객번호}` `#{PASS_ID}` 셋이다
> (`src/lib/notify/solapi.ts` 의 `buildVariables()`). 버튼 URL 의 도메인은 템플릿에 박혀 있어
> 발송 시 바꿀 수 없으므로, 배포 도메인이 바뀌면 템플릿을 다시 승인받아야 한다.

알림톡은 QR 이미지가 아니라 **패스 페이지 링크**를 보낸다. QR 은 패스 페이지가
`qr_token` 으로 즉석 렌더하므로 이미지 호스팅(R2 등)이 필요 없다.

### 봇 방지 (Turnstile)

Cloudflare 대시보드에서 Turnstile 위젯을 만들고:

```bash
wrangler secret put TURNSTILE_SECRET_KEY   # 위젯 시크릿 키
```

사이트 키(공개값)는 `wrangler.jsonc` 의 `vars.TURNSTILE_SITE_KEY` 에 넣는다.
**둘 다 비어 있으면 검증과 위젯이 모두 비활성**이므로, 배포 시 반드시 채울 것.

### 레이트 리밋

`wrangler.jsonc` 의 `ratelimits` (Workers 내장 — 별도 리소스 생성 불필요).
`namespace_id` 는 한 번 정하면 바꾸지 말 것(바꾸면 카운터가 초기화된다).

**공개 퍼널(등록·조회)에는 IP 기준 제한을 두지 않는다.** 대학 와이파이나 통신사 NAT
뒤에서는 수백 명이 같은 IP 로 보여서, 정상 참가자끼리 서로를 차단하게 되기 때문이다.
그 자리를 Turnstile 이 대신한다 — 즉 **`TURNSTILE_SECRET_KEY` 가 봇 방어의 유일한 수단**이므로
배포 환경에서 절대 비워두지 말 것 (비면 등록 때마다 에러 로그가 찍힌다).

| 바인딩 | 대상 | 키 | 한도 |
| --- | --- | --- | --- |
| `RL_LOGIN` | `POST /api/auth/staff-login` | IP | 10회 / 60초 |
| `RL_STATUS` | 패스 상태 폴링 | participantId | 60회 / 60초 |

로그인은 Turnstile 이 없고 대상이 소수라 IP 제한을 유지한다 — 없으면 비밀번호 대입
공격을 막을 수단이 사라진다. 폴링은 IP 가 아니라 참가자 단위로 세므로 같은 망에
몇 명이 있든 서로 영향이 없다.

### 행사 기간과 정원

참여 가능 여부는 **기간과 정원을 함께** 보고 정한다 (`src/lib/utils/school-availability.ts`).
서버가 한 번만 판정해 `school.availability` 로 내려주고, 화면 세 곳(랜딩/설문/완료)과
등록 API 가 모두 그 값 하나를 쓴다.

| 상태 | 뜻 | 화면 | `POST /api/participants` |
| --- | --- | --- | --- |
| `OPEN` | 참여 가능 | 정상 퍼널 | `REGISTERED` 200 |
| `CLOSED_PERIOD` | 기간 종료(또는 시작 전) | 종료 안내 | `EVENT_CLOSED` 403 |
| `FULL` | 선착순 정원 소진 | 마감 안내 | `SCHOOL_FULL` 409 |

**기간이 정원보다 우선한다** — 마감일이 지났으면 정원이 남았든 찼든 "종료"만 보여준다.

- **대학별 마감일/정원**: `event_schools.end_at` / `capacity`. 관리자 대시보드 → **설정** 탭에서 수정.
  경계는 "미만"이라 10/3 마감이면 10/4 00:00 KST 부터 닫힌다.
- **행사 전체 기간**: `events.start_at` / `end_at`. 평소엔 비워두고, 행사 전체를 한 번에
  닫아야 할 때만 쓴다. 대학별 마감일보다 우선한다.

이미 발급된 패스 조회와 현장 스캔 입장 처리는 기간·정원과 무관하게 계속 동작한다.

## 계정

데모 자동 로그인은 제거했고 아이디/비밀번호로만 로그인한다
(`src/components/shared/staff-credentials-form.tsx`). 계정은 `staff` 테이블에 bcrypt 해시로
저장되며, 비밀번호 변경 UI 는 아직 없다 — 바꾸려면 해시를 만들어 직접 UPDATE 해야 한다.
