/** QR 스캔 입장 결과 */
export type CheckInResult =
  | { status: "CHECKED_IN"; participantId: string; participantName: string }
  | {
      status: "ALREADY_CHECKED_IN";
      participantId: string;
      participantName: string;
      checkedInAt: string;
    }
  | { status: "INVALID_QR" }
  | { status: "WRONG_EVENT" };

/** 관리자 수동 입장 확인/취소 결과 */
export type AdminCheckInResult =
  | { status: "CHECKED_IN"; checkedInAt: string }
  | { status: "ALREADY_CHECKED_IN"; checkedInAt: string }
  | { status: "NOT_FOUND" };
