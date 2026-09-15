import { Hono } from "hono";
import { getRepositories } from "@/lib/db/provider";
import { hashQrToken } from "@/lib/qr/token";
import { customerNoFromId } from "@/lib/utils/customer-no";
import { checkInSchema } from "@/lib/validation/staff";
import type { Env } from "../env";
import { getStaffSession } from "../session";

export const checkInRoutes = new Hono<{ Bindings: Env }>();

// QR check-in: 인증 → token 검증 → atomic check-in → 결과. 무거운 작업은 하지 않는다.
checkInRoutes.post("/", async (c) => {
  const session = await getStaffSession(c);
  if (!session) return c.json({ success: false, status: "UNAUTHORIZED" }, 401);

  const parsed = checkInSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, status: "INVALID_QR" }, 400);

  try {
    const qrTokenHash = await hashQrToken(parsed.data.token);
    const { participants } = getRepositories(c.env.DB, c.env.PII_ENCRYPTION_KEY);
    const result = await participants.atomicCheckIn({
      qrTokenHash,
      eventId: parsed.data.eventId,
      staffId: session.staffId,
    });

    if (result.status === "CHECKED_IN") {
      return c.json({
        success: true,
        status: "CHECKED_IN",
        customerNo: customerNoFromId(result.participantId),
        participant: { name: result.participantName },
      });
    }
    if (result.status === "ALREADY_CHECKED_IN") {
      return c.json({
        success: false,
        status: "ALREADY_CHECKED_IN",
        customerNo: customerNoFromId(result.participantId),
        participant: { name: result.participantName },
        checkedInAt: result.checkedInAt,
      });
    }
    return c.json({ success: false, status: result.status });
  } catch {
    return c.json({ success: false, status: "SERVER_ERROR" }, 500);
  }
});
