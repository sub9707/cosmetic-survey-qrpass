import { z } from "zod";
import { CHOICE_LABELS } from "@/lib/constants";
import { isValidKoreanMobile, normalizePhone } from "@/lib/utils/phone";

export const participantAnswerSchema = z.object({
  questionId: z.string().min(1),
  choice: z.enum(CHOICE_LABELS),
});

/** 제출 폼 입력 필드 */
export const participantFormSchema = z.object({
  name: z.string().trim().min(1, "이름을 입력해주세요.").max(50),
  phone: z.string().trim().refine(isValidKoreanMobile, "휴대폰 번호 형식을 확인해주세요."),
  privacyAgreed: z.boolean().refine((v) => v === true, {
    message: "개인정보 수집·이용에 동의해주세요.",
  }),
  marketingAgreed: z.boolean(),
});

/** 등록 요청 payload. 소속 대학은 linkCode 로 서버가 해석한다. */
export const participantSubmitSchema = participantFormSchema.extend({
  eventSlug: z.string().min(1),
  linkCode: z.string().trim().min(6).max(32).regex(/^[A-Za-z0-9]+$/),
  phone: participantFormSchema.shape.phone.transform(normalizePhone),
  answers: z.array(participantAnswerSchema).min(1),
});

/** 관리자 참여자 정보 수정 */
export const adminParticipantUpdateSchema = z.object({
  name: z.string().trim().min(1, "이름을 입력해주세요.").max(50),
  phone: z.string().trim().refine(isValidKoreanMobile, "휴대폰 번호 형식을 확인해주세요."),
});

export type ParticipantFormInput = z.infer<typeof participantFormSchema>;
export type ParticipantSubmitInput = z.infer<typeof participantSubmitSchema>;
export type AdminParticipantUpdateInput = z.infer<typeof adminParticipantUpdateSchema>;
