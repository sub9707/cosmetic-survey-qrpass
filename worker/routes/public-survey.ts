import { Hono } from "hono";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { publicSurveyResponses } from "@/lib/db/schema";
import {
  CHOICE_LABELS,
  PUBLIC_SURVEY_QUESTION_COUNT,
  RESULT_NAMES,
  recommendChoice,
} from "@/lib/public-survey/result";
import type { Env } from "../env";

export const publicSurveyRoutes = new Hono<{ Bindings: Env }>();

const submitSchema = z.object({
  answers: z.array(z.enum(CHOICE_LABELS)).length(PUBLIC_SURVEY_QUESTION_COUNT),
});

/** KST 날짜/시각. 자정 경계에서 어긋나지 않도록 같은 시점에서 함께 뽑는다. */
function kstDateTime(now = new Date()) {
  const timeZone = "Asia/Seoul";
  return {
    date: now.toLocaleDateString("en-CA", { timeZone }),
    time: now.toLocaleTimeString("en-GB", { timeZone, hourCycle: "h23" }),
  };
}

/** 공개 설문 익명 응답 저장. 결과는 클라이언트 값을 믿지 않고 서버에서 다시 계산한다. */
publicSurveyRoutes.post("/", async (c) => {
  const parsed = submitSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ success: false, status: "BAD_REQUEST" }, 400);
  }

  const [q1, q2, q3, q4, q5] = parsed.data.answers;
  const { date, time } = kstDateTime();

  const [row] = await getDb(c.env.DB)
    .insert(publicSurveyResponses)
    .values({
      q1,
      q2,
      q3,
      q4,
      q5,
      result: RESULT_NAMES[recommendChoice(parsed.data.answers)],
      surveyDate: date,
      surveyTime: time,
    })
    .returning({ idx: publicSurveyResponses.idx });

  return c.json({ success: true, idx: row.idx });
});
