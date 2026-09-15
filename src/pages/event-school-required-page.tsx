import { Navigate, useParams } from "react-router-dom";
import { EventLogo } from "@/components/customer/event-logo";
import { PageContainer } from "@/components/customer/page-container";
import { useEvent } from "@/client/hooks/use-event";

/**
 * 배포 링크 코드 없이 /event/:slug 로 들어온 사람에게 보여주는 안내(차단) 화면.
 *
 * 대학 커뮤니티별 정원이 링크로 나뉘어 있으므로, 코드 없는 진입은 참여를 막는다.
 * 여기에 대학 목록이나 링크를 노출하면 정원이 빠듯한 학교를 피해 우회할 수 있게 되므로
 * 어떤 대학이 있는지조차 알려주지 않는다.
 */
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
