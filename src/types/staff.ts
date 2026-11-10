import type { StaffRole } from "@/lib/constants";

export interface Staff {
  id: string;
  name: string;
  username: string;
  passwordHash: string;
  role: StaffRole;
}

/** 세션 JWT 페이로드 */
export interface StaffSession {
  staffId: string;
  name: string;
  role: StaffRole;
}
