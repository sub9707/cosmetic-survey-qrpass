import { Hono } from "hono";
import { getRepositories } from "@/lib/db/provider";
import { getEventBySlug } from "@/lib/events";
import { getNotificationSender, isLiveKakao } from "@/lib/notify";
import { CHOICE_LABELS, recommendChoice, type ChoiceLabel } from "@/lib/public-survey/result";
import { renderQrDataUri } from "@/lib/qr/render";
import { generateQrToken, hashQrToken } from "@/lib/qr/token";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { customerNoFromId } from "@/lib/utils/customer-no";
import { schoolAvailability } from "@/lib/utils/school-availability";
import { participantSubmitSchema } from "@/lib/validation/participant";
import type { Env } from "../env";
import { clientIp, rateLimit } from "../middleware/rate-limit";

export const participantRoutes = new Hono<{ Bindings: Env }>();

/** 알림톡 버튼이 여는 패스 페이지 절대 URL */
function passUrlFor(env: Env, requestUrl: string, eventSlug: string, participantId: string): string {
  // PUBLIC_BASE_URL 이 없으면(로컬) 요청 Origin 을 쓴다.
  const base = (env.PUBLIC_BASE_URL || new URL(requestUrl).origin).replace(/\/+$/, "");
  return `${base}/event/${encodeURIComponent(eventSlug)}/pass/${encodeURIComponent(participantId)}`;
}

// 참가자 패스 페이지(로그인 없음)의 상태 폴링. 이름은 입장 처리 후에만 내려준다.
// 같은 와이파이/NAT 뒤 참가자끼리 차단되지 않도록 한도는 참가자 단위로 센다.
participantRoutes.get(
  "/:participantId/status",
  rateLimit("RL_STATUS", (c) => c.req.param("participantId") ?? "unknown"),
  async (c) => {
    const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
    const status = await participants.getParticipantStatus(c.req.param("participantId"));
    if (!status) return c.json({ success: false, status: "NOT_FOUND" }, 404);

    // 추천 루틴은 설문 최다 선택 라벨. 답변이 없으면 null.
    const labels = status.answers.filter((a): a is ChoiceLabel =>
      (CHOICE_LABELS as readonly string[]).includes(a),
    );
    const recommendation = labels.length > 0 ? recommendChoice(labels) : null;

    // 입장 후에는 결과 화면을 보여주므로 QR 이 필요 없다. 추천이 없으면 QR 화면을 유지한다.
    const showsResult = status.checkedIn && recommendation !== null;
    let qrImageUrl: string | null = showsResult ? null : status.qrImageUrl;
    if (!showsResult && !qrImageUrl && status.qrToken) {
      qrImageUrl = await renderQrDataUri(status.qrToken).catch(() => null);
    }

    return c.json({
      success: true,
      checkedIn: status.checkedIn,
      recommendation,
      name: status.name,
      customerNo: customerNoFromId(c.req.param("participantId")),
      qrImageUrl,
    });
  },
);

// 봇 방어는 Turnstile 로만 한다. 중복 등록은 행사당 전화번호 유니크 제약이 막는다.
participantRoutes.post("/", async (c) => {
  const raw = (await c.req.json().catch(() => null)) as { turnstileToken?: unknown } | null;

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

  // 소속 대학은 클라이언트가 보낸 링크 코드로 서버가 해석한다.
  const school = await participants.findSchoolByLinkCode(event.id, input.linkCode);
  if (!school) {
    return c.json({ success: false, status: "INVALID_SCHOOL" }, 400);
  }

  // API 직접 호출에 대비해 기간·정원을 다시 판정한다. 기간이 정원보다 우선한다.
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

  const notifyResult = await getNotificationSender(c.env)
    .send({ participant, qrToken, passUrl, customerNo, eventName: event.name })
    .catch(() => ({ status: "FAILED" as const }));
  await participants.updateNotificationStatus(participant.id, notifyResult.status);

  return c.json({
    success: true,
    status: "REGISTERED",
    notificationStatus: notifyResult.status,
    participantId: participant.id,
    customerNo,
    qrImageUrl: await renderQrDataUri(qrToken).catch(() => null),
    // 원문 토큰은 스캐너 없이 테스트할 수 있도록 mock 모드에서만 노출한다.
    ...(isLiveKakao(c.env) ? {} : { debugToken: qrToken }),
  });
});
