import { useOutletContext } from "react-router-dom";
import type { AdminSchoolStat } from "@/types/admin";
import type { EventSummary } from "@/types/event";

/** 참여자/입장관리 화면을 관리자·스태프가 같이 쓰므로, 호출할 API 묶음을 셸이 정해준다. */
export type ConsoleApiBase = "/api/admin" | "/api/staff";

export interface AdminOutletContext {
  event: EventSummary;
  /** 이 행사의 배포 채널(대학) 목록. 탭마다 다시 받아오지 않도록 셸에서 한 번만 조회한다. */
  schools: AdminSchoolStat[];
  apiBase: ConsoleApiBase;
}

/** 관리자 하위 페이지(통계/일자별/참여자/입장)에서 현재 행사 정보를 가져온다. AdminLayout·StaffLayout이 제공. */
export function useAdminEvent(): AdminOutletContext {
  return useOutletContext<AdminOutletContext>();
}
