import { Hono } from "hono";
import { getRepositories } from "@/lib/db/provider";
import { getEventBySlug } from "@/lib/events";
import { getNotificationSender } from "@/lib/notify";
import { renderQrDataUri } from "@/lib/qr/render";
import { generateQrToken, hashQrToken } from "@/lib/qr/token";
import { customerNoFromId } from "@/lib/utils/customer-no";
import { participantSubmitSchema } from "@/lib/validation/participant";
import type { Env } from "../env";

export const participantRoutes = new Hono<{ Bindings: Env }>();

const isMock = (env: Env) => (env.KAKAO_MODE ?? "mock") === "mock";

// 참가자 본인 QR 페이지(로그인 없음)가 조회한다.
// - checkedIn: 스태프가 스캔하면 채워지고, 2초 폴링으로 "입장 처리됨" 오버레이를 띄운다.
// - qrImageUrl: mock 단계에서는 저장된 qr_token 으로 SVG QR을 즉석 생성해 내려준다.
participantRoutes.get("/:participantId/status", async (c) => {
  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
  const status = await participants.getParticipantStatus(c.req.param("participantId"));
  if (!status) return c.json({ success: false, status: "NOT_FOUND" }, 404);

  let qrImageUrl: string | null = null;
  if (isMock(c.env) && status.qrToken) {
    qrImageUrl = await renderQrDataUri(status.qrToken).catch(() => null);
  }

  return c.json({
    success: true,
    checkedIn: status.checkedIn,
    customerNo: customerNoFromId(c.req.param("participantId")),
    qrImageUrl,
  });
});

participantRoutes.post("/", async (c) => {
  const parsed = participantSubmitSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ success: false, status: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }
  const input = parsed.data;

  const event = await getEventBySlug(input.eventSlug);
  if (!event || event.status !== "ACTIVE") {
    return c.json({ success: false, status: "INVALID_EVENT" }, 404);
  }

  const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);

  // 클라이언트는 불투명한 링크 코드만 보낸다 — 소속 대학은 서버가 해석한다.
  const school = await participants.findSchoolByLinkCode(event.id, input.linkCode);
  if (!school) {
    return c.json({ success: false, status: "INVALID_SCHOOL" }, 400);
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

  const notifyResult = await getNotificationSender()
    .send(participant, qrToken, null)
    .catch(() => ({ status: "FAILED" as const }));
  await participants.updateNotificationStatus(participant.id, notifyResult.status);

  const mock = isMock(c.env);
  return c.json({
    success: true,
    status: "REGISTERED",
    notificationStatus: notifyResult.status,
    participantId: participant.id,
    customerNo: customerNoFromId(participant.id),
    ...(mock ? { qrImageUrl: await renderQrDataUri(qrToken).catch(() => null), debugToken: qrToken } : {}),
  });
});
