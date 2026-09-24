import { Hono } from "hono";
import { getRepositories } from "@/lib/db/provider";
import { getEventBySlug } from "@/lib/events";
import { getNotificationSender, isLiveKakao } from "@/lib/notify";
import { renderQrDataUri } from "@/lib/qr/render";
import { generateQrToken, hashQrToken } from "@/lib/qr/token";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { customerNoFromId } from "@/lib/utils/customer-no";
import { schoolAvailability } from "@/lib/utils/school-availability";
import { participantSubmitSchema } from "@/lib/validation/participant";
import type { Env } from "../env";
import { clientIp, rateLimit } from "../middleware/rate-limit";

export const participantRoutes = new Hono<{ Bindings: Env }>();

/** 패스 페이지의 절대 URL. 알림톡 버튼이 이 주소를 연다. */
function passUrlFor(env: Env, requestUrl: string, eventSlug: string, participantId: string): string {
  // 배포에서는 PUBLIC_BASE_URL 이 원본 — 템플릿 승인 도메인과 일치해야 하기 때문.
  // 비어 있으면(로컬) 요청 Origin 으로 대체한다.
  const base = (env.PUBLIC_BASE_URL || new URL(requestUrl).origin).replace(/\/+$/, "");
  return `${base}/event/${encodeURIComponent(eventSlug)}/pass/${encodeURIComponent(participantId)}`;
}

// 참가자 본인 QR 페이지(로그인 없음)가 조회한다.
// - checkedIn: 스태프가 스캔하면 채워지고, 2초 폴링으로 "입장 처리됨" 오버레이를 띄운다.
// - qrImageUrl: 저장된 이미지 URL이 있으면 그것을, 없으면 qr_token 으로 SVG QR을 즉석 생성해 내려준다.
//   (mock/live 와 무관하게 항상 QR이 나와야 한다 — 알림톡은 '이 페이지로 가는 링크'만 보낸다.)
// 폴링 한도는 IP 가 아니라 참가자 단위로 센다 — 행사장 와이파이/통신사 NAT 뒤에서는
// 수십 명이 같은 IP 라서, IP 기준이면 대기줄에 선 사람들이 서로를 차단한다.
participantRoutes.get(
  "/:participantId/status",
  rateLimit("RL_STATUS", (c) => c.req.param("participantId") ?? "unknown"),
  async (c) => {
    const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
    const status = await participants.getParticipantStatus(c.req.param("participantId"));
    if (!status) return c.json({ success: false, status: "NOT_FOUND" }, 404);

    let qrImageUrl: string | null = status.qrImageUrl;
    if (!qrImageUrl && status.qrToken) {
      qrImageUrl = await renderQrDataUri(status.qrToken).catch(() => null);
    }

    return c.json({
      success: true,
      checkedIn: status.checkedIn,
      customerNo: customerNoFromId(c.req.param("participantId")),
      qrImageUrl,
    });
  },
);

// IP 제한 없이 Turnstile 로만 막는다 — 같은 캠퍼스에서 수백 명이 동시에 제출해도
// 서로를 차단하지 않아야 하기 때문. 중복 등록은 "행사당 전화번호 1회" 유니크 제약이 막는다.
participantRoutes.post("/", async (c) => {
  const raw = (await c.req.json().catch(() => null)) as { turnstileToken?: unknown } | null;

  // 봇 방지 — TURNSTILE_SECRET_KEY 가 설정된 환경에서만 강제된다.
  const turnstile = await verifyTurnstile(
    c.env.TURNSTILE_SECRET_KEY,
    typeof raw?.turnstileToken === "string" ? raw.turnstileToken : undefined,
    clientIp(c),
  );
  if (turnstile.status === "FAILED") {
    return c.json({ success: false, status: "BOT_CHECK_FAILED" }, 403);
  }

  const parsed = participantSubmitSchema.safeParse(raw);
  if (!parsed.success) {
    return c.json({ success: false, status: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }
  const input = parsed.data;

  const { participants, events } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);

  const event = await getEventBySlug(input.eventSlug, events);
  if (!event || event.status !== "ACTIVE") {
    return c.json({ success: false, status: "INVALID_EVENT" }, 404);
  }

  // 클라이언트는 불투명한 링크 코드만 보낸다 — 소속 대학은 서버가 해석한다.
  const school = await participants.findSchoolByLinkCode(event.id, input.linkCode);
  if (!school) {
    return c.json({ success: false, status: "INVALID_SCHOOL" }, 400);
  }

  // 기간·정원 최종 판정. 화면이 막혀 있어도 API 는 직접 호출될 수 있으므로 여기서 다시 본다.
  // 기간이 정원보다 우선이라 마감일이 지났으면 정원과 무관하게 EVENT_CLOSED 다.
  const availability = schoolAvailability({
    eventPeriodState: event.periodState,
    endAt: school.endAt,
    capacity: school.capacity,
    issuedCount: school.issuedCount,
  });
  if (availability === "CLOSED_PERIOD") {
    return c.json(
      {
        success: false,
        status: "EVENT_CLOSED",
        periodState: event.periodState,
        endAt: school.endAt ?? event.endAt ?? null,
      },
      403,
    );
  }
  if (availability === "FULL") {
    return c.json({ success: false, status: "SCHOOL_FULL" }, 409);
  }

  const qrToken = generateQrToken();
  const qrTokenHash = await hashQrToken(qrToken);

  const result = await participants.createIfCapacityAvailable(
    {
      eventId: event.id,
      schoolCode: school.code,
      name: input.name,
      phone: input.phone,
      privacyAgreed: input.privacyAgreed,
      marketingAgreed: input.marketingAgreed,
      answers: input.answers,
    },
    qrToken,
    qrTokenHash,
  );

  if (result.status === "FULL") {
    return c.json({ success: false, status: "SCHOOL_FULL" }, 409);
  }
  if (result.status === "INVALID_SCHOOL") {
    return c.json({ success: false, status: "INVALID_SCHOOL" }, 400);
  }
  if (result.status === "DUPLICATE_PHONE") {
    return c.json({ success: false, status: "DUPLICATE_PHONE" }, 409);
  }

  const { participant } = result;
  const customerNo = customerNoFromId(participant.id);
  const passUrl = passUrlFor(c.env, c.req.url, event.slug, participant.id);

  // 알림톡은 응답 뒤에 보낸다. Solapi 는 CF 밖 서버라 isolate 첫 요청에서 연결 수립 비용이
  // 크게 붙는데, 이를 기다리면 참가자가 "처리 중..."에서 알림톡 도착 때까지 멈춰 있게 된다.
  // 등록은 위에서 이미 커밋됐고(상태 PENDING), 발송 결과는 끝나는 대로 SENT/FAILED 로 갱신한다.
  c.executionCtx.waitUntil(
    getNotificationSender(c.env)
      .send({ participant, qrToken, passUrl, customerNo, eventName: event.name })
      .catch(() => ({ status: "FAILED" as const }))
      .then((r) => participants.updateNotificationStatus(participant.id, r.status))
      .catch((err) => {
        console.error(
          `[notify] 발송 상태 기록 실패 (participant=${participant.id}):`,
          err instanceof Error ? err.message : err,
        );
      }),
  );

  return c.json({
    success: true,
    status: "REGISTERED",
    // 발송은 응답 이후에 끝나므로 이 시점에는 항상 PENDING 이다.
    notificationStatus: "PENDING" as const,
    participantId: participant.id,
    customerNo,
    // QR 은 모드와 무관하게 항상 내려준다 (제출 직후 화면이 곧바로 패스를 보여준다).
    qrImageUrl: await renderQrDataUri(qrToken).catch(() => null),
    // 원문 토큰은 스캐너 없이 입장 처리를 시험할 때만 필요하므로 mock 에서만 노출한다.
    ...(isLiveKakao(c.env) ? {} : { debugToken: qrToken }),
  });
});
