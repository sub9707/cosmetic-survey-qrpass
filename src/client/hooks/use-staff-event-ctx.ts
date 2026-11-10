import { useOutletContext } from "react-router-dom";
import type { AdminOutletContext } from "@/client/hooks/use-admin-event";

/** 관리자 컨텍스트에 오늘 입장 수를 더한 스태프 컨텍스트 */
export interface StaffOutletContext extends AdminOutletContext {
  todayCount: number;
}

/** StaffLayout 이 제공하는 현재 행사 정보 */
export function useStaffEventCtx(): StaffOutletContext {
  return useOutletContext<StaffOutletContext>();
}
