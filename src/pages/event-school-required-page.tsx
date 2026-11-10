import { Navigate, useParams } from "react-router-dom";
import { EventLogo } from "@/components/customer/event-logo";
import { PageContainer } from "@/components/customer/page-container";
import { useEvent } from "@/client/hooks/use-event";

/** 배포 링크 코드 없이 들어온 경우의 안내 화면. 우회를 막기 위해 대학 목록은 노출하지 않는다. */
export default function EventSchoolRequiredPage() {
  const { eventSlug = "" } = useParams();
  const state = useEvent(eventSlug);

  if (state.status === "loading") return null;
  if (state.status === "not-found") return <Navigate to="/not-found" replace />;

  const { event } = state;
  return (
    <PageContainer>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <EventLogo name={event.name} logo={event.logo} />
        <div className="space-y-2">
          <p className="text-xl font-bold text-event-primary">전용 링크로 접속해주세요</p>
          <p className="text-sm text-muted-foreground">
            각 대학 커뮤니티에 안내된 링크로만
            <br />
            참여 신청을 받고 있어요.
          </p>
        </div>
      </div>
    </PageContainer>
  );
}
