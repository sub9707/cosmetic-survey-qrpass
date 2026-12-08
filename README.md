# 팝업 행사 디지털 패스

> 대학 4곳을 순회한 팝업 행사의 사전 설문, QR 입장 패스 발급, 현장 입장 처리

<p align="center">
  <img src="screenshots/00-cover.webp" width="820" alt="설문 화면과 디지털 패스 화면">
</p>

<p align="center">
  <a href="https://subdevpi.mywire.org:9000/qr-pass/event/my-first-collagen/u/HK7Q2M9X">참여자 데모</a>
  &nbsp;|&nbsp;
  <a href="https://subdevpi.mywire.org:9000/qr-pass/admin/mfc">관리자 데모</a>
  &nbsp;|&nbsp;
  <a href="https://subdevpi.mywire.org/portfolio/바이오던스-팝업-디지털-패스">상세 설명</a>
</p>

<p align="center"><sub>데모는 예시 데이터로 동작하며 실제 알림톡은 보내지 않습니다.</sub></p>

<br>

## 1. 개요

| 항목 | 내용 |
|---|---|
| 기간 | 개발 2026.09.20 ~ 09.27<br>운영 2026.09.29 ~ 10.13 (4회) |
| 형태 | 행사 대행사를 통한 브랜드 팝업 행사 외주 |
| 참여 | 기획 1명, 개발 1명 |
| 담당 | 프론트엔드, 백엔드, 배포 |

### 기술 스택

| 구분 | 기술 |
|---|---|
| 프론트엔드 | React 19, TypeScript, Vite, React Hook Form, Zod |
| 백엔드 | Hono, Cloudflare Workers, D1, Drizzle ORM |
| 보안 | JWT, Web Crypto, Turnstile |
| 외부 연동 | Solapi 알림톡 |

<br>

## 2. 화면

### 참여자

<table>
  <tr>
    <td align="center" width="33%"><img src="screenshots/01-landing.webp" width="220"><br><br><b>랜딩</b><br>대학별 링크로만 들어옴</td>
    <td align="center" width="33%"><img src="screenshots/02-survey.webp" width="220"><br><br><b>설문</b><br>4지선다 5문항</td>
    <td align="center" width="33%"><img src="screenshots/03-form.webp" width="220"><br><br><b>정보 입력</b><br>이름, 연락처, 동의, Turnstile</td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="33%"><img src="screenshots/04-alimtalk.webp" width="220"><br><br><b>알림톡</b><br>패스 링크를 담아 발송</td>
    <td align="center" width="33%"><img src="screenshots/05-pass.webp" width="220"><br><br><b>디지털 패스</b><br>QR과 고객번호 4자리</td>
    <td align="center" width="33%"><img src="screenshots/06-scanner.webp" width="200"><br><br><b>스태프 QR 스캐너</b><br>휴대폰 카메라로 입장 처리</td>
  </tr>
</table>

### 관리자

<table>
  <tr>
    <td align="center" width="33%"><img src="screenshots/07-admin-stats.webp" width="200"><br><br><b>통계</b><br>대학별 발급, 잔여, 입장 (수치는 가림)</td>
    <td align="center" width="33%"><img src="screenshots/09-admin-participants.webp" width="200"><br><br><b>참여자 관리</b><br>현장 검색과 직접 입장 처리 (개인정보는 가림)</td>
    <td align="center" width="33%"><img src="screenshots/08-admin-settings.webp" width="200"><br><br><b>설정</b><br>대학별 마감 시각과 정원</td>
  </tr>
</table>

<br>

## 3. 주요 기능

**참여자**
- 대학별 링크로 들어와 설문 5문항 응답
- 이름과 연락처 입력 후 QR 패스 발급
- 알림톡으로 패스 링크 수신
- 입장한 뒤 같은 패스 링크를 열면 QR 대신 설문 결과에 맞춘 추천 루틴 표시

**스태프**
- 휴대폰 카메라로 QR을 찍어 입장 처리
- 오늘 입장한 명단 확인

**관리자**
- 대학별 발급, 입장 통계
- 참여자 검색과 직접 입장 처리
- 대학별 마감 시각과 정원 설정
- CSV 내보내기

**현장 모바일 설문** (행사 측 추가 요청)
- 대기 줄에서 개인정보 없이 같은 설문에 참여

<br>

## 4. 구성

<p align="center">
  <img src="screenshots/architecture.webp" width="900" alt="시스템 구성도">
</p>

하나의 Worker에서 React 화면과 Hono API를 함께 제공합니다. `/api/*` 요청은 Worker가 먼저 받고, 나머지는 정적 파일(SPA)로 응답합니다.

```
worker/            Hono API (auth, events, participants, check-in, staff, admin)
src/
├── pages/         React 화면
├── components/
└── lib/           브라우저와 서버가 같이 쓰는 로직
    ├── db/        D1 스키마, 조회 함수
    ├── security/  이름, 연락처 암호화
    ├── qr/        QR 토큰 생성, SVG 렌더
    └── utils/     신청 가능 여부(기간, 정원) 판정
```

정원 계산과 입력값 검사는 `src/lib`에 두고 화면과 서버가 같은 코드를 씁니다. 화면에 보이는 신청 가능 여부와 서버의 실제 동작이 어긋나지 않게 하려는 목적입니다.

<br>

## 5. 기술 선택

**React + Vite**<br>
참여자는 대학 커뮤니티 링크로만 들어오고 검색에 노출될 필요가 없어서, Next.js 대신 가벼운 React 화면을 API와 함께 Worker 하나에 올렸습니다.

**Hono**<br>
Workers에서 바로 동작하는 라우터이고, 같은 Worker 안에서 `/api/*` 요청만 따로 처리하기 쉬웠습니다.

**Cloudflare D1**<br>
한 달 남짓 쓰고 끝나는 행사라 상시 서버 없이 쓴 만큼만 비용을 내는 구성이 맞았습니다.

**bcryptjs**<br>
흔히 쓰는 `bcrypt`는 네이티브 모듈이라 Workers에서 동작하지 않아 순수 JavaScript 구현을 썼습니다.

**Solapi**<br>
알림톡은 공식 대행사를 거쳐야 보낼 수 있는데, 월 기본료 없이 보낸 건수만큼만 비용을 내는 곳을 골랐습니다.

<br>

## 6. 구현하며 고려한 점

개발 전에 행사 당일 상황에 대비하여 생길 수 있는 문제를 먼저 정리하고, 코드로 처리할 것과 관리자 화면에서 처리할 것을 분리했습니다.

### 선착순 정원에 신청이 몰림

발급 수가 정원보다 적을 때만 1을 더하는 UPDATE 한 번으로 처리했습니다. 읽고 비교한 뒤 쓰면 그 사이 다른 요청 때문에 정원을 넘길 수 있습니다. 참여자 저장이 실패하면 별도 쿼리로 발급 수를 복구합니다.

### 같은 QR을 두 스태프가 동시에 찍음

입장 기록이 비어 있을 때만 기록해서 한 명만 성공하고, 다른 쪽에는 "이미 입장"으로 표시합니다.

### 같은 사람의 중복 신청

이름과 연락처는 AES-256-GCM으로 암호화합니다. 이 방식은 같은 번호도 매번 결과가 달라 비교가 안 되므로, 연락처의 HMAC 값을 따로 저장하고 행사별로 하나만 허용합니다.

### 같은 교내 와이파이로 수백 명 접속

신청에는 IP 제한을 두지 않고 Turnstile과 연락처 중복 검사로 막습니다. 로그인만 IP당 분당 10회로 제한합니다.

### 알림톡 발송 실패

발송 실패가 신청을 막지 않게 분리했습니다. 실패 건은 관리자 화면에서 확인하고 문자로 따로 안내합니다.

### 스태프 개인 휴대폰 분실, 공유

스태프는 QR 입장 처리와 오늘 입장한 명단만 볼 수 있습니다. 통계, 전체 명단, 기한과 정원 설정은 관리자만 허용하고 API에서도 역할을 다시 확인합니다.

### 대학별 링크 유출

링크에 무작위 10자리 코드를 붙이고, 잘못된 코드는 모두 404로 응답합니다. 코드만 바꾸면 기존 링크가 막히고 이미 발급된 패스는 그대로 사용할 수 있습니다.

> QR에는 개인정보 없이 무작위 UUID만 담았습니다.

### 쿼리 예시

구조만 보이도록 줄인 쿼리입니다.

```sql
-- 남은 자리가 있을 때만 대학별 발급 수 증가
UPDATE event_schools
   SET issued_count = issued_count + 1
 WHERE id = ?
   AND issued_count < capacity;
-- 바뀐 행이 없으면 마감으로 응답

-- 입장 기록이 없을 때만 저장
UPDATE participants
   SET checked_in_at = ?, checked_in_by = ?
 WHERE qr_token = ?
   AND checked_in_at IS NULL;
```

### 대학별 모집 마감 설정

대학마다 일정과 사은품 물량이 달라 마감 시각과 정원을 대학별로 두고 관리자 화면에서 바꿀 수 있게 했습니다.

행사 당일 사은품이 모자란다는 문의가 왔을 때 이 기능으로 해당 대학의 정원을 남은 사은품 수에 맞게 줄여 추가 신청을 막았고, 마감 화면이 뜨는 것까지 확인했습니다.

<br>

## 7. 결과

| 항목 | 수치 |
|---|---|
| 운영 | 4회 |
| 패스 발급 | 약 2,200건 |
| 현장 입장 | 약 1,900명 |
| 현장 모바일 설문 | 약 2,100건 |
| 키오스크 설문 (같은 행사) | 약 1,100건 |

<br>

## 8. 실행 방법

D1 마이그레이션 폴더(`migrations/`)는 저장소에 올리지 않아서, 로컬에서 실행하려면 따로 받아 넣어야 합니다.

```bash
npm install
cp .dev.vars.example .dev.vars   # JWT_SECRET, PII_ENCRYPTION_KEY는 openssl rand -hex 32로 생성
npm run db:migrate:local          # 로컬 D1에 스키마와 시드 적용
npm run dev                       # http://localhost:5173, /api/*는 같은 포트에서 Worker가 처리
```

### 환경 변수

| 이름 | 용도 |
|---|---|
| `JWT_SECRET` | 스태프, 관리자 로그인 토큰 서명 |
| `PII_ENCRYPTION_KEY` | 이름, 연락처 암호화 |
| `KAKAO_MODE` | `mock`이면 콘솔에만 출력, `live`면 Solapi로 실제 발송 |
| `SOLAPI_*` | 알림톡 키, 발신 프로필, 템플릿 ID |
| `TURNSTILE_SECRET_KEY`<br>`TURNSTILE_SITE_KEY` | 봇 방지. 운영 환경에서는 반드시 채움 |

배포는 `npm run deploy`(vite build 후 wrangler deploy)로 하고, 비밀 값은 `wrangler secret put`으로 넣습니다.

<br>

## 9. 회고

기능 목록보다 "행사 당일 무엇이 잘못될 수 있을까"를 먼저 적고 시작한 덕분에, 1주라는 일정 안에서 우선순위를 정하기 쉬웠습니다.

예전에 팝업 현장에서 입장 업무를 해 본 경험이 있어서, 입구에서 실제로 생기는 일(알림톡을 못 받은 사람, 배터리가 꺼진 휴대폰)을 화면 설계에 미리 반영할 수 있었습니다.
