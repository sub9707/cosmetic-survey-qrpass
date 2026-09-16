import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CompleteSuccessView } from "@/components/customer/complete-success-view";
import { ConsentDialog } from "@/components/customer/consent-dialog";
import { EventCtaButton } from "@/components/customer/event-cta-button";
import { EventLogo } from "@/components/customer/event-logo";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MARKETING_CONSENT, PRIVACY_CONSENT, PRIVACY_POLICY_URL } from "@/lib/consent-terms";
import { ROUTES } from "@/lib/constants";
import { formatPhone } from "@/lib/utils/phone";
import {
  clearSurveyAnswers,
  hasCompleteSurveyAnswers,
  loadSurveyAnswers,
} from "@/lib/utils/survey-storage";
import { participantFormSchema, type ParticipantFormInput } from "@/lib/validation/participant";
import type { EventCopy, EventSummary } from "@/types/event";

/**
 * 라벨 열: 글자수가 다른 "이름"/"연락처"를 같은 폭 안에 양쪽 정렬로 펼쳐서,
 * 시안처럼 두 줄의 콜론 위치가 세로로 맞아떨어지게 한다.
 */
const LABEL_CLASS =
  "w-[4.75rem] shrink-0 gap-1.5 text-[clamp(15px,4.2cqw,21px)] font-bold text-event-primary short:text-[clamp(13.5px,3.8cqw,18px)]";
const FIELD_CLASS =
  "h-11 flex-1 rounded-md border-event-primary/60 text-[clamp(15px,4cqw,19px)] font-medium focus-visible:border-event-primary focus-visible:ring-event-primary/25 md:h-13 short:h-10 short:text-[clamp(14px,3.6cqw,17px)]";
/** 에러 문구는 라벨 폭(+gap)만큼 들여써서 입력칸 왼쪽 끝에 맞춘다. */
const FIELD_ERROR_CLASS =
  "pl-[5.375rem] text-[clamp(11px,2.9cqw,14px)] text-destructive short:text-[clamp(10px,2.6cqw,12.5px)]";

interface CompleteFormProps {
  eventSlug: string;
  /** 배포 링크의 불투명 코드. 소속 대학 해석은 서버가 한다. */
  linkCode: string;
  /** 화면 안내 문구에만 쓰는 대학명 (제출 payload에는 넣지 않는다). */
  schoolName: string;
  eventName: string;
  eventLogo?: EventSummary["logo"];
  copy?: Partial<EventCopy>;
  /** 이 행사 문항 id 목록. 저장된 답변이 이 문항들을 전부 채웠는지 확인하는 데 쓴다. */
  questionIds: string[];
  /**
   * 이 페이지가 열린 시점에 이미 이 대학 정원이 마감됐는지 (survey 페이지 진입 이후
   * 동시에 여러 명이 마지막 자리를 두고 경쟁하는 경우를 대비한 2차 필터링 — draft.md §10).
   * 최종 확정은 항상 제출 시 서버(POST /api/participants)의 원자적 재확인이다.
   */
  initiallyFull: boolean;
}

type ViewState =
  | { kind: "form" }
  | { kind: "full" }
  | {
      kind: "success";
      qrImageUrl: string | null;
      participantId: string | null;
      customerNo: string | null;
    };

export function CompleteForm({
  eventSlug,
  linkCode,
  schoolName,
  eventName,
  eventLogo,
  copy,
  questionIds,
  initiallyFull,
}: CompleteFormProps) {
  const navigate = useNavigate();
  const resultHeadline = copy?.resultHeadline ?? "설문이 완료되었어요!";
  const resultSubline = copy?.resultSubline ?? "입장권을 받기 위해 아래 정보를 입력해주세요.";
  const privacyConsentLabel = copy?.privacyConsentLabel ?? "[필수] 개인정보 수집 및 이용 동의";
  const marketingConsentLabel = copy?.marketingConsentLabel ?? "[선택] 마케팅 정보 수신 동의";

  const [view, setView] = useState<ViewState>(initiallyFull ? { kind: "full" } : { kind: "form" });
  const [submitError, setSubmitError] = useState<string | null>(null);

  // 설문을 다 안 채우고 이 페이지에 직접 접근했거나(URL 직접 입력, 새로고침, 뒤로가기 등)
  // 답변이 유실/불완전한 경우 처음 페이지로 돌려보낸다.
  useEffect(() => {
    if (!hasCompleteSurveyAnswers(eventSlug, linkCode, questionIds)) {
      toast.error("설문을 먼저 진행해주세요.");
      navigate(ROUTES.eventSchool(eventSlug, linkCode), { replace: true });
    }
  }, [eventSlug, linkCode, questionIds, navigate]);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ParticipantFormInput>({
    resolver: zodResolver(participantFormSchema),
    defaultValues: { name: "", phone: "", privacyAgreed: false, marketingAgreed: false },
  });

  async function onSubmit(values: ParticipantFormInput) {
    setSubmitError(null);
    if (!hasCompleteSurveyAnswers(eventSlug, linkCode, questionIds)) {
      setSubmitError("설문 응답을 찾을 수 없어요. 처음부터 다시 진행해주세요.");
      return;
    }
    const answers = loadSurveyAnswers(eventSlug, linkCode);

    const response = await fetch("/api/participants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...values, eventSlug, linkCode, answers }),
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      if (data.status === "SCHOOL_FULL") {
        // 설문 진행 중 같은 대학의 다른 사람들이 마지막 자리를 채운 경우 — 마감 안내로 전환한다.
        setView({ kind: "full" });
      } else if (data.status === "DUPLICATE_PHONE") {
        setSubmitError("이미 이 전화번호로 등록되어 있어요. 발급받은 카카오톡 패스를 확인해주세요.");
      } else if (data.status === "INVALID_SCHOOL") {
        setSubmitError("유효하지 않은 참여 링크예요. 커뮤니티에 안내된 링크로 다시 접속해주세요.");
      } else {
        setSubmitError("제출 중 문제가 발생했어요. 잠시 후 다시 시도해주세요.");
      }
      return;
    }

    clearSurveyAnswers(eventSlug, linkCode);

    // 원래는 카카오톡 알림톡으로 QR을 받는 흐름이지만, 개발/모의(mock) 단계에서는
    // 알림톡을 기다리지 않고 곧바로 QR 확인 페이지로 이동한다.
    if (data.participantId) {
      navigate(ROUTES.eventPass(eventSlug, data.participantId), { replace: true });
      return;
    }

    setView({
      kind: "success",
      qrImageUrl: data.qrImageUrl ?? null,
      participantId: data.participantId ?? null,
      customerNo: data.customerNo ?? null,
    });
  }

  if (view.kind === "full") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <EventLogo name={eventName} logo={eventLogo} />
        <p className="mt-3 text-[clamp(20px,5.4cqw,28px)] font-bold tracking-tight text-event-primary">
          선착순 모집이 마감되었어요
        </p>
        <p className="text-[clamp(13px,3.4cqw,17px)] leading-relaxed text-muted-foreground">
          아쉽게도 {schoolName} 배정 인원이 모두 찼습니다.
          <br />
          다음 기회에 만나요!
        </p>
      </div>
    );
  }

  if (view.kind === "success") {
    return (
      <CompleteSuccessView
        eventName={eventName}
        eventLogo={eventLogo}
        qrImageUrl={view.qrImageUrl}
        participantId={view.participantId}
        customerNo={view.customerNo}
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

      {/* 입력 카드: 필드를 개별 요소가 아니라 하나의 모듈로 묶어서, 좁은 화면에서도
          "빈틈없이 쌓인 목록"이 아니라 구획된 섹션으로 읽히게 한다. */}
      <div className="rounded-2xl border border-event-primary/15 bg-event-primary-soft/50 p-5 short:p-3.5">
        {/* 시안대로 라벨은 입력칸 왼쪽에 고정 폭으로 붙고, 두 줄의 콜론 위치가 맞춰진다. */}
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Label htmlFor="name" className={LABEL_CLASS}>
              <span className="label-spread flex-1">이름</span>:
            </Label>
            <Input
              id="name"
              className={FIELD_CLASS}
              placeholder="이름을 입력해주세요"
              {...register("name")}
            />
          </div>
          {errors.name && <p className={FIELD_ERROR_CLASS}>{errors.name.message}</p>}

          <div className="flex items-center gap-2.5">
            <Label htmlFor="phone" className={LABEL_CLASS}>
              <span className="label-spread flex-1">연락처</span>:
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
          {errors.phone && <p className={FIELD_ERROR_CLASS}>{errors.phone.message}</p>}
        </div>
      </div>

      <p className="text-center text-[clamp(12.5px,3.2cqw,16px)] leading-relaxed font-medium text-event-primary short:text-[clamp(11px,2.8cqw,13.5px)] short:leading-snug">
        현장에서 카카오톡 패스만 보여주시면
        <br />
        대기표 없이 즉시 입장 가능합니다.
      </p>

      {/* 약관 카드: 입력 카드와 톤을 구분해(테두리만) 정보 성격이 다름을 보여준다. */}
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
              <ConsentDialog doc={PRIVACY_CONSENT} />
            </div>
          )}
        />
        {errors.privacyAgreed && (
          <p className="text-[clamp(11.5px,2.9cqw,14px)] text-destructive short:text-[clamp(10px,2.6cqw,12.5px)]">
            {errors.privacyAgreed.message}
          </p>
        )}
        <Controller
          control={control}
          name="marketingAgreed"
          render={({ field }) => (
            <div className="flex items-center justify-between gap-2">
              <Label className="gap-2 text-[clamp(12.5px,3.3cqw,17px)] font-medium short:text-[clamp(11.5px,3cqw,14.5px)]">
                <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                {marketingConsentLabel}
              </Label>
              <ConsentDialog doc={MARKETING_CONSENT} />
            </div>
          )}
        />
        {/* TODO(consent-todo.md): 목업 링크 — 바이오던스 확인 전까지 미확정 */}
        <a
          href={PRIVACY_POLICY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-center text-[clamp(11.5px,2.9cqw,14px)] text-muted-foreground underline underline-offset-2 short:text-[clamp(10px,2.6cqw,12.5px)]"
        >
          개인정보처리방침 보기
        </a>
      </div>

      <div className="space-y-2.5 short:space-y-1.5">
        {submitError && (
          <p className="text-center text-[clamp(12px,3.2cqw,16px)] leading-relaxed text-destructive short:text-[clamp(11px,2.8cqw,13.5px)]">
            {submitError}
          </p>
        )}
        <EventCtaButton type="submit" disabled={isSubmitting}>
          {isSubmitting ? "처리 중..." : "카카오톡으로 Fast Track 패스 받기"}
        </EventCtaButton>
        <p className="text-center text-[clamp(11px,2.9cqw,15px)] font-medium text-event-primary short:text-[clamp(10px,2.6cqw,12.5px)]">
          *입장용 바코드가 포함된 카카오톡 알림톡이 즉시 발송됩니다.
        </p>
      </div>
    </form>
  );
}
