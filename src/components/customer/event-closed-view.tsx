import { EventLogo } from "@/components/customer/event-logo";
import { DATE_LOCALE, useCustomerText, useLang } from "@/lib/i18n/customer";
import { formatKst, formatKstDeadlineDay } from "@/lib/utils/event-period";
import type { EventSummary, SchoolCapacity } from "@/types/event";

/**
 * 참여가 불가능할 때 고객이 보는 화면 — 기간 종료 / 시작 전 / 정원 마감.
 *
 * 404 로 숨기지 않는 이유: 커뮤니티에 이미 배포된 링크를 눌렀을 때 "없는 페이지"보다
 * 이유를 알려주는 편이 문의를 줄인다.
 *
 * 어느 화면을 보여줄지는 서버가 내려준 school.availability 하나로만 정한다
 * (기간이 정원보다 우선 — 둘 다 해당해도 기간 안내만 뜬다).
 */
export function EventClosedView({
  event,
  school,
  beforeStart = false,
}: {
  event: EventSummary;
  school: SchoolCapacity;
  /** 행사 시작 전인 경우 (관리자가 행사 전체 시작 시각을 미래로 잡아둔 상태) */
  beforeStart?: boolean;
}) {
  const [lang] = useLang();
  const text = useCustomerText().closed;
  const locale = DATE_LOCALE[lang];
  const full = school.availability === "FULL";

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <EventLogo name={event.name} logo={event.logo} />

      <p className="mt-3 text-[clamp(20px,5.4cqw,28px)] font-bold tracking-tight text-event-primary">
        {beforeStart ? text.beforeStartTitle : full ? text.fullTitle : text.closedTitle}
      </p>

      <p className="text-[clamp(13px,3.4cqw,17px)] leading-relaxed whitespace-pre-line text-muted-foreground">
        {beforeStart ? (
          <>
            {event.startAt ? (
              <>
                {text.startsAt(formatKst(event.startAt, locale))}
                <br />
              </>
            ) : null}
            {text.pleaseWait}
          </>
        ) : full ? (
          <>
            {text.full(school.name, school.limit.toLocaleString(locale))}
            <br />
            {text.seeYou}
          </>
        ) : (
          <>
            {text.closedAt(school.name, school.endAt ? formatKstDeadlineDay(school.endAt, locale) : null)}
            <br />
            {text.seeYou}
          </>
        )}
      </p>

      {!beforeStart && (
        <p className="mt-1 text-[clamp(12px,3.1cqw,15px)] leading-relaxed text-muted-foreground/80">
          {text.reopenPass}
        </p>
      )}
    </div>
  );
}
