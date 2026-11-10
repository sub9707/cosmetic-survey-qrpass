import { useOutletContext } from "react-router-dom";
import type { AdminSchoolStat } from "@/types/admin";
import type { EventSummary } from "@/types/event";

/** 관리자·스태프가 같은 화면을 쓰므로 호출할 API 는 셸이 정한다. */
export type ConsoleApiBase = "/api/admin" | "/api/staff";

export interface AdminOutletContext {
  event: EventSummary;
  /** 대학 목록. 셸에서 한 번만 조회한다. */
  schools: AdminSchoolStat[];
  apiBase: ConsoleApiBase;
}

/** AdminLayout·StaffLayout 이 제공하는 현재 행사 정보 */
export function useAdminEvent(): AdminOutletContext {
  return useOutletContext<AdminOutletContext>();
}
