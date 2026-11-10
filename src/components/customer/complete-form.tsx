import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CompleteSuccessView } from "@/components/customer/complete-success-view";
import { ConsentDialog } from "@/components/customer/consent-dialog";
import { TurnstileWidget } from "@/components/customer/turnstile-widget";
import { EventCtaButton } from "@/components/customer/event-cta-button";
import { EventLogo } from "@/components/customer/event-logo";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROUTES } from "@/lib/constants";
import { useCustomerText, useLang } from "@/lib/i18n/customer";
import { cn } from "@/lib/utils";
import { formatPhone } from "@/lib/utils/phone";
import {
  clearSurveyAnswers,
  hasCompleteSurveyAnswers,
  loadSurveyAnswers,
} from "@/lib/utils/survey-storage";
import { participantFormSchema, type ParticipantFormInput } from "@/lib/validation/participant";
import type { EventCopy, EventSummary } from "@/types/event";

/** 라벨 열: 글자 수가 다른 라벨을 같은 폭에 양쪽 정렬한다. */
const LABEL_CLASS =
  "w-[4.75rem] shrink-0 gap-1.5 text-[clamp(15px,4.2cqw,21px)] font-bold text-event-primary short:text-[clamp(13.5px,3.8cqw,18px)]";
const FIELD_CLASS =
  "h-11 flex-1 rounded-md border-event-primary/60 text-[clamp(15px,4cqw,19px)] font-medium focus-visible:border-event-primary focus-visible:ring-event-primary/25 md:h-13 short:h-10 short:text-[clamp(14px,3.6cqw,17px)]";
/** 에러 문구를 입력칸 왼쪽 끝에 맞춘다. */
const FIELD_ERROR_CLASS =
  "pl-[5.375rem] text-[clamp(11px,2.9cqw,14px)] text-destructive short:text-[clamp(10px,2.6cqw,12.5px)]";

interface CompleteFormProps {
  eventSlug: string;
  /** 배포 링크 코드 */
  linkCode: string;
  eventName: string;
  eventLogo?: EventSummary["logo"];
  copy?: Partial<EventCopy>;
  /** 저장된 답변 검증용 문항 id 목록 */
  questionIds: string[];
  /** Turnstile 사이트 키. null 이면 위젯 없이 동작한다. */
  turnstileSiteKey?: string | null;
}

type ViewState = { kind: "form" } | { kind: "sent" };

export function CompleteForm({
  eventSlug,
  linkCode,
  eventName,
  eventLogo,
  copy,
  questionIds,
  turnstileSiteKey = null,
}: CompleteFormProps) {
  const navigate = useNavigate();
  const [lang] = useLang();
  const text = useCustomerText();
  const t = text.form;
  const ko = lang === "ko";
  const resultHeadline = (ko && copy?.resultHeadline) || t.headline;
  const resultSubline = (ko && copy?.resultSubline) || t.subline;
  const privacyConsentLabel = (ko && copy?.privacyConsentLabel) || t.privacyConsent;

  const [view, setView] = useState<ViewState>({ kind: "form" });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  // 답변이 없거나 불완전하면(직접 접근 등) 처음 페이지로 보낸다.
  useEffect(() => {
    if (!hasCompleteSurveyAnswers(eventSlug, linkCode, questionIds)) {
      toast.error(t.errors.surveyFirst);
      navigate(ROUTES.eventSchool(eventSlug, linkCode), { replace: true });
    }
  }, [eventSlug, linkCode, questionIds, navigate, t.errors.surveyFirst]);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ParticipantFormInput>({
    resolver: zodResolver(participantFormSchema),
    // 마케팅 동의는 화면에서 받지 않으므로 항상 false 로 보낸다.
    defaultValues: { name: "", phone: "", privacyAgreed: false, marketingAgreed: false },
  });

  async function onSubmit(values: ParticipantFormInput) {
    setSubmitError(null);
    if (!hasCompleteSurveyAnswers(eventSlug, linkCode, questionIds)) {
      setSubmitError(t.errors.surveyMissing);
      return;
    }
    const answers = loadSurveyAnswers(eventSlug, linkCode);

    const response = await fetch("/api/participants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...values, eventSlug, linkCode, answers, turnstileToken }),
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      if (data.status === "SCHOOL_FULL" || data.status === "EVENT_CLOSED") {
        // 설문 중 정원이 차거나 마감된 경우. 안내는 랜딩 화면이 담당한다.
        navigate(ROUTES.eventSchool(eventSlug, linkCode), { replace: true });
      } else if (data.status === "DUPLICATE_PHONE") {
        setSubmitError(t.errors.duplicate);
      } else if (data.status === "RATE_LIMITED") {
        setSubmitError(t.errors.rateLimited);
      } else if (data.status === "BOT_CHECK_FAILED") {
        setSubmitError(t.errors.botCheck);
      } else if (data.status === "INVALID_SCHOOL") {
        setSubmitError(t.errors.invalidLink);
      } else {
        setSubmitError(t.errors.generic);
      }
      // Turnstile 토큰은 1회용이므로 비워서 새로 발급받는다.
      setTurnstileToken(null);
      return;
    }

    clearSurveyAnswers(eventSlug, linkCode);

    // 제출 직후에는 QR 을 보여주지 않는다. QR 은 알림톡 링크의 패스 페이지에서만 보여준다.
    setView({ kind: "sent" });
  }

  if (view.kind === "sent") {
    return (
      <CompleteSuccessView
        eventName={eventName}
        eventLogo={eventLogo}
        qrImageUrl={null}
        participantId={null}
        customerNo={null}
        showQr={false}
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-1 flex-col justify-center gap-6 short:gap-3"
    >
      <div className="flex flex-col items-center gap-2 text-center short:gap-1">
        <EventLogo name={eventName} logo={eventLogo} />
        <p className="mt-4 text-[clamp(22px,6.6cqw,36px)] leading-none font-extrabold tracking-tight text-event-primary short:mt-2 short:text-[clamp(18px,5.6cqw,26px)]">
          {resultHeadline}
        </p>
        <p className="text-[clamp(14px,4cqw,21px)] font-semibold text-event-primary short:text-[clamp(12px,3.4cqw,16px)]">
          {resultSubline}
        </p>
      </div>

      <div className="rounded-2xl border border-event-primary/15 bg-event-primary-soft/50 p-5 short:p-3.5">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Label htmlFor="name" className={LABEL_CLASS}>
              <span className={cn("flex-1", ko && "label-spread")}>{t.name}</span>:
            </Label>
            <Input
              id="name"
              className={FIELD_CLASS}
              placeholder={t.namePlaceholder}
              {...register("name")}
            />
          </div>
          {/* 검증 메시지는 한국어이므로 화면에는 번역 문구를 보여준다. */}
          {errors.name && <p className={FIELD_ERROR_CLASS}>{t.errors.name}</p>}

          <div className="flex items-center gap-2.5">
            <Label htmlFor="phone" className={LABEL_CLASS}>
              <span className={cn("flex-1", ko && "label-spread")}>{t.phone}</span>:
            </Label>
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <Input
                  id="phone"
                  className={FIELD_CLASS}
                  inputMode="numeric"
                  placeholder="010-0000-0000"
                  value={field.value}
                  onChange={(e) => field.onChange(formatPhone(e.target.value))}
                />
              )}
            />
          </div>
          {errors.phone && <p className={FIELD_ERROR_CLASS}>{t.errors.phone}</p>}
        </div>
      </div>

      <p className="text-center text-[clamp(12.5px,3.2cqw,16px)] leading-relaxed font-medium text-event-primary short:text-[clamp(11px,2.8cqw,13.5px)] short:leading-snug">
        {t.fastEntry[0]}
        <br />
        {t.fastEntry[1]}
      </p>

      <div className="space-y-3 rounded-2xl border border-border p-4 short:space-y-2 short:p-3">
        <Controller
          control={control}
          name="privacyAgreed"
          render={({ field }) => (
            <div className="flex items-center justify-between gap-2">
              <Label className="gap-2 text-[clamp(12.5px,3.3cqw,17px)] font-medium short:text-[clamp(11.5px,3cqw,14.5px)]">
                <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                {privacyConsentLabel}
              </Label>
              <ConsentDialog doc={text.consent} triggerLabel={t.viewTerms} confirmLabel={t.confirm} />
            </div>
          )}
        />
        {errors.privacyAgreed && (
          <p className="text-[clamp(11.5px,2.9cqw,14px)] text-destructive short:text-[clamp(10px,2.6cqw,12.5px)]">
            {t.errors.privacy}
          </p>
        )}
      </div>

      <div className="space-y-2.5 short:space-y-1.5">
        <TurnstileWidget siteKey={turnstileSiteKey} onToken={setTurnstileToken} />
        {submitError && (
          <p className="text-center text-[clamp(12px,3.2cqw,16px)] leading-relaxed text-destructive short:text-[clamp(11px,2.8cqw,13.5px)]">
            {submitError}
          </p>
        )}
        <EventCtaButton type="submit" disabled={isSubmitting}>
          {isSubmitting ? t.submitting : t.submit}
        </EventCtaButton>
        {/* 응답이 알림톡 발송 후에 오므로 대기 중 새로고침하지 않도록 안내한다. */}
        <p className="text-center text-[clamp(11px,2.9cqw,15px)] font-medium text-event-primary short:text-[clamp(10px,2.6cqw,12.5px)]">
          {isSubmitting ? (
            <>
              {t.waitNote[0]}
              <br />
              {t.waitNote[1]}
            </>
          ) : (
            t.sentNote
          )}
        </p>
      </div>
    </form>
  );
}
