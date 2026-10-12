import { useOutletContext } from "react-router-dom";
import type { AdminOutletContext } from "@/client/hooks/use-admin-event";

/** 참여자/입장관리 화면을 관리자와 공유하므로 관리자 컨텍스트에 오늘 입장 수만 더한다. */
export interface StaffOutletContext extends AdminOutletContext {
  todayCount: number;
}

/** 스태프 하위 페이지(참여자/입장관리/스캔)에서 현재 행사 정보를 가져온다. StaffLayout이 제공. */
export function useStaffEventCtx(): StaffOutletContext {
  return useOutletContext<StaffOutletContext>();
}
