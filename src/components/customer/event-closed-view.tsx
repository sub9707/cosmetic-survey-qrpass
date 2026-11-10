import { EventLogo } from "@/components/customer/event-logo";
import { DATE_LOCALE, useCustomerText, useLang } from "@/lib/i18n/customer";
import { formatKst, formatKstDeadlineDay } from "@/lib/utils/event-period";
import type { EventSummary, SchoolCapacity } from "@/types/event";

/** 참여 불가 안내 화면 (기간 종료 / 시작 전 / 정원 마감). */
export function EventClosedView({
  event,
  school,
  beforeStart = false,
}: {
  event: EventSummary;
  school: SchoolCapacity;
  /** 행사 시작 전 */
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
