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

참여 신청은 **대학 커뮤니티별 전용 링크로만** 받는다. 학교마다 선착순 정원(기본 250명)이 따로 있고,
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

이후 커스텀 도메인을 연결(알림톡 버튼 URL 고정용). `KAKAO_MODE` 는 `wrangler.jsonc` 의 `vars` (현재 `mock`).

## DB 스키마 변경

```bash
npm run db:generate                        # schema.ts 변경분 → migrations/NNNN_*.sql
npm run db:migrate:local                   # 로컬 적용
npm run db:migrate                         # 원격(--remote) 적용
```

> drizzle-kit 은 자기 저널(`migrations/meta/_journal.json`) 기준으로 파일 번호를 매기는데,
> 손으로 쓴 시드 파일(`0001_seed.sql`, `0004_seed_event_schools.sql`)은 저널에 없어서 번호가 겹칠 수 있다.
> wrangler 는 **파일명 사전순**으로 적용하므로, 생성된 파일이 시드보다 앞 번호로 나오면
> 파일명을 다음 번호로 바꾸고 저널의 `tag` 도 같이 수정할 것.
>
> 테이블이 동시에 생성·삭제되면 drizzle-kit 이 "이름이 바뀐 건가?"를 되묻는 대화형 프롬프트를 띄운다.
> 비대화형 환경에서는 추가(생성)와 삭제를 두 번에 나눠 generate 하면 프롬프트 없이 지나간다.

## 검증

```bash
npm run typecheck   # tsconfig.json(SPA) + tsconfig.worker.json(Worker) 각각 tsc
npm run lint
```
