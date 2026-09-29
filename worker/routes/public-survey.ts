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

/** KST 기준 YYYY-MM-DD / HH:mm:ss — 같은 시각에서 뽑아 자정 경계에서도 서로 어긋나지 않게 한다. */
function kstDateTime(now = new Date()) {
  const timeZone = "Asia/Seoul";
  return {
    date: now.toLocaleDateString("en-CA", { timeZone }),
    time: now.toLocaleTimeString("en-GB", { timeZone, hourCycle: "h23" }),
  };
}

/**
 * 공개 설문 익명 응답 저장. 로그인·중복 제한 없음.
 * 결과(추천 루틴)는 클라이언트 값을 받지 않고 답변으로 서버에서 다시 계산한다.
 */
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
