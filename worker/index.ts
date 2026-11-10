import { Hono } from "hono";
import type { Env } from "./env";
import { securityHeaders } from "./middleware/security-headers";
import { adminRoutes } from "./routes/admin";
import { authRoutes } from "./routes/auth";
import { checkInRoutes } from "./routes/check-in";
import { eventRoutes } from "./routes/events";
import { participantRoutes } from "./routes/participants";
import { publicSurveyRoutes } from "./routes/public-survey";
import { staffRoutes } from "./routes/staff";

const app = new Hono<{ Bindings: Env }>();

app.use("*", securityHeaders);

app.route("/api/auth", authRoutes);
app.route("/api/check-in", checkInRoutes);
app.route("/api/participants", participantRoutes);
app.route("/api/events", eventRoutes);
app.route("/api/public-survey", publicSurveyRoutes);
app.route("/api/staff", staffRoutes);
app.route("/api/admin", adminRoutes);

app.notFound((c) => {
  // API 외 경로는 정적 자산으로 넘긴다. 없는 경로는 index.html 로 떨어진다 (SPA).
  if (c.req.path.startsWith("/api/")) {
    return c.json({ success: false, status: "NOT_FOUND" }, 404);
  }
  return c.env.ASSETS.fetch(c.req.raw);
});

app.onError((err, c) => {
  console.error("[worker] unhandled:", err);
  return c.json({ success: false, status: "SERVER_ERROR" }, 500);
});

export default app;
