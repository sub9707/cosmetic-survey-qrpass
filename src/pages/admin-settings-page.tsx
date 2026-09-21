import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminEvent } from "@/client/hooks/use-admin-event";
import {
  type EventPeriodState,
  formatKst,
  isoToKstInput,
  kstInputToIso,
} from "@/lib/utils/event-period";
import { schoolAvailability } from "@/lib/utils/school-availability";
import { cn } from "@/lib/utils";
import type { AdminSchoolStat } from "@/types/admin";

type Period = { startAt: string | null; endAt: string | null; periodState: EventPeriodState };
type State = { status: "loading" } | { status: "error" } | { status: "ready"; period: Period };

const STATE_COPY: Record<EventPeriodState, { label: string; tone: string; hint: string }> = {
  OPEN: {
    label: "공개 중",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
    hint: "행사 전체는 열려 있어요. 실제 참여 가능 여부는 아래 대학별 마감일이 정합니다.",
  },
  BEFORE: {
    label: "시작 전",
    tone: "border-amber-200 bg-amber-50 text-amber-700",
    hint: "시작 시각 전까지 모든 대학의 참여 링크가 안내 화면만 보여줘요.",
  },
  AFTER: {
    label: "종료됨",
    tone: "border-border bg-muted text-muted-foreground",
    hint: "대학별 마감일과 무관하게 모든 참여가 막혀 있어요. 이미 발급된 패스와 스캔 입장은 그대로 됩니다.",
  },
};

const AVAILABILITY_COPY = {
  OPEN: { label: "모집 중", tone: "text-emerald-700" },
  CLOSED_PERIOD: { label: "기간 종료", tone: "text-muted-foreground" },
  FULL: { label: "정원 마감", tone: "text-destructive" },
} as const;

/**
 * 행사 설정: 전체 공개 기간 + 대학별 모집 마감일/정원.
 *
 * 입력은 모두 한국 시간(KST) 기준이고 저장은 ISO(UTC)다 — 변환은 lib/utils/event-period
 * 에서만 하며, 브라우저 타임존과 무관하게 동작한다(오프셋 +09:00 을 명시해 파싱).
 *
 * 대학별 마감은 분 단위 시각으로 받는다 — 현장 운영상 "행사 당일 18시 마감"처럼
 * 날짜 중간에 닫아야 하는 경우가 있다. 경계는 "그 시각이 되면 닫힘"(미만)이다.
 * 비워두면 기한 제한이 없다.
 */
export default function AdminSettingsPage() {
  const { event, schools: initialSchools } = useAdminEvent();
  const [state, setState] = useState<State>({ status: "loading" });
  const [startInput, setStartInput] = useState("");
  const [endInput, setEndInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [schools, setSchools] = useState<AdminSchoolStat[]>(initialSchools);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });

    fetch(`/api/admin/events/${encodeURIComponent(event.id)}/period`)
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) throw new Error("failed");
        const period = (await res.json()) as Period;
        setState({ status: "ready", period });
        setStartInput(isoToKstInput(period.startAt));
        setEndInput(isoToKstInput(period.endAt));
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [event.id]);

  async function savePeriod() {
    const startAt = kstInputToIso(startInput);
    const endAt = kstInputToIso(endInput);
    if (startAt && endAt && Date.parse(startAt) >= Date.parse(endAt)) {
      toast.error("종료 시각은 시작 시각보다 뒤여야 해요.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.id)}/period`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startAt, endAt }),
      });
      const data = (await res.json()) as Period & { success?: boolean };
      if (!res.ok || !data.success) {
        toast.error("저장하지 못했어요.");
        return;
      }
      setState({ status: "ready", period: data });
      toast.success("행사 기간을 저장했어요.");
    } catch {
      toast.error("저장하지 못했어요.");
    } finally {
      setSaving(false);
    }
  }

  if (state.status === "loading") {
    return <p className="py-10 text-center text-sm text-muted-foreground">불러오는 중…</p>;
  }
  if (state.status === "error") {
    return <p className="py-10 text-center text-sm text-destructive">불러오지 못했어요.</p>;
  }

  const { period } = state;
  const copy = STATE_COPY[period.periodState];
  const periodDirty =
    startInput !== isoToKstInput(period.startAt) || endInput !== isoToKstInput(period.endAt);

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="text-sm font-bold">행사 전체 기간</h2>
        <div className={cn("rounded-lg border px-3 py-2.5 text-xs", copy.tone)}>
          <p className="font-bold">{copy.label}</p>
          <p className="mt-0.5 leading-relaxed">{copy.hint}</p>
        </div>
        <p className="text-xs text-muted-foreground">
          {formatKst(period.startAt)} ~ {formatKst(period.endAt)} (KST)
        </p>

        <div className="space-y-3 rounded-lg border p-4">
          <div className="space-y-1.5">
            <Label htmlFor="startAt" className="text-xs font-bold">
              시작 시각 (KST)
            </Label>
            <Input
              id="startAt"
              type="datetime-local"
              value={startInput}
              onChange={(e) => setStartInput(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="endAt" className="text-xs font-bold">
              종료 시각 (KST)
            </Label>
            <Input
              id="endAt"
              type="datetime-local"
              value={endInput}
              onChange={(e) => setEndInput(e.target.value)}
            />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            비워두면 그 방향은 제한이 없어요. 평소에는 비워두고 대학별 마감일만 쓰시면 됩니다 —
            여기는 행사 전체를 한 번에 닫아야 할 때 씁니다.
          </p>
          <div className="flex gap-2 pt-1">
            <Button onClick={savePeriod} disabled={saving || !periodDirty} className="flex-1">
              {saving ? "저장 중…" : "저장"}
            </Button>
            <Button
              variant="outline"
              disabled={saving || !periodDirty}
              onClick={() => {
                setStartInput(isoToKstInput(period.startAt));
                setEndInput(isoToKstInput(period.endAt));
              }}
            >
              되돌리기
            </Button>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-bold">대학별 모집 마감</h2>
        <p className="text-xs leading-relaxed text-muted-foreground">
          모든 시각은 한국 시간(KST) 기준이고, <b className="font-semibold">그 시각이 되면 닫힙니다</b>.
          하루 종일 받으려면 다음 날 00:00 으로 지정하세요 (예: 9월 29일까지 → 9월 30일 00:00).
          마감 시각이 지나면 정원이 남아 있어도 참여가 막혀요(기간 우선).
        </p>
        {schools
          .filter((s) => s.active)
          .map((school) => (
            <SchoolRow
              key={school.code}
              eventId={event.id}
              school={school}
              eventPeriodState={period.periodState}
              onSaved={setSchools}
            />
          ))}
      </section>
    </div>
  );
}

/** 대학 한 곳의 마감일/정원 편집 행. 저장하면 서버가 돌려준 최신 목록으로 갈아끼운다. */
function SchoolRow({
  eventId,
  school,
  eventPeriodState,
  onSaved,
}: {
  eventId: string;
  school: AdminSchoolStat;
  eventPeriodState: EventPeriodState;
  onSaved: (schools: AdminSchoolStat[]) => void;
}) {
  const [endInput, setEndInput] = useState(isoToKstInput(school.endAt));
  const [capacity, setCapacity] = useState(String(school.capacity));
  const [saving, setSaving] = useState(false);

  const issued = school.capacity - school.remaining;
  const availability = schoolAvailability({
    eventPeriodState,
    endAt: school.endAt,
    capacity: school.capacity,
    issuedCount: issued,
  });
  const badge = AVAILABILITY_COPY[availability];
  const dirty = endInput !== isoToKstInput(school.endAt) || capacity !== String(school.capacity);

  async function save() {
    const parsedCapacity = Number(capacity);
    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 0) {
      toast.error("정원은 0 이상의 정수여야 해요.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(
        `/api/admin/events/${encodeURIComponent(eventId)}/schools/${encodeURIComponent(school.code)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endAt: kstInputToIso(endInput), capacity: parsedCapacity }),
        },
      );
      const data = (await res.json()) as { success?: boolean; schools?: AdminSchoolStat[] };
      if (!res.ok || !data.success || !data.schools) {
        toast.error("저장하지 못했어요.");
        return;
      }
      onSaved(data.schools);
      toast.success(`${school.name} 설정을 저장했어요.`);
    } catch {
      toast.error("저장하지 못했어요.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2.5 rounded-lg border p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate text-sm font-bold">{school.name}</p>
        <span className={cn("shrink-0 text-xs font-bold", badge.tone)}>{badge.label}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        {issued.toLocaleString()} / {school.capacity.toLocaleString()}명 발급 · 마감{" "}
        {formatKst(school.endAt)}
      </p>

      <div className="flex gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <Label htmlFor={`end-${school.code}`} className="text-xs font-bold">
            마감 시각 (KST)
          </Label>
          <Input
            id={`end-${school.code}`}
            type="datetime-local"
            value={endInput}
            onChange={(e) => setEndInput(e.target.value)}
          />
        </div>
        <div className="w-24 shrink-0 space-y-1">
          <Label htmlFor={`cap-${school.code}`} className="text-xs font-bold">
            정원
          </Label>
          <Input
            id={`cap-${school.code}`}
            type="number"
            inputMode="numeric"
            min={0}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
          />
        </div>
      </div>

      <Button size="sm" className="w-full" onClick={save} disabled={saving || !dirty}>
        {saving ? "저장 중…" : "저장"}
      </Button>
    </div>
  );
}
