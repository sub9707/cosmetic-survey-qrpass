/**
 * 개인정보 동의 약관 본문.
 *
 * 2026-09-15 바이오던스 확정 반영 (회사명/보유기간/수탁자/마케팅 전송채널).
 * ⚠️ 마케팅 동의의 보유·이용 기간은 아직 "OOO" 로 미정 — docs/consent-todo.md 참고.
 */

/**
 * ⚠️ 목업 — 바이오던스에 아직 확인 요청 안 함.
 * biodance.co.kr 통합몰 "회원가입" 처리방침으로 보이는 URL을 임시로 걸어둔 것.
 * 이번 건(오프라인 팝업 행사 참가자 데이터, 하우두유두 위탁 운영)이 이 처리방침에
 * 반영돼 있는지 미확인 — 바이오던스 확인 후 그대로 쓸지/갱신할지/별도 고지로 뺄지 결정.
 * docs/consent-todo.md 참고.
 */
export const PRIVACY_POLICY_URL = "https://biodance.co.kr/member/privacy.html";

export interface ConsentDoc {
  title: string;
  /** 도입 문장 (처리 주체 + 목적 요약) */
  intro: string;
  sections: { heading: string; lines: string[] }[];
  /** 미동의 시 불이익 등 하단 안내 */
  footer: string;
}

export const PRIVACY_CONSENT: ConsentDoc = {
  title: "개인정보 수집 및 이용 동의 (필수)",
  intro:
    "바이오던스(이하 '회사')는 행사 참가 신청 및 현장 입장 관리를 위해 아래와 같이 개인정보를 수집·이용합니다.",
  sections: [
    {
      heading: "수집 항목",
      lines: ["이름, 휴대전화번호, 설문 응답 내용"],
    },
    {
      heading: "수집 및 이용 목적",
      lines: [
        "행사 참가 신청자 본인 확인 및 현장 입장(체크인) 관리",
        "입장권(카카오톡 알림톡·QR) 발송",
      ],
    },
    {
      heading: "보유 및 이용 기간",
      lines: ["행사 종료 후 90일까지 보관하며, 기간 경과 시 지체 없이 파기합니다."],
    },
    {
      heading: "처리 위탁",
      lines: [
        "수탁자: (주)하우두유두",
        "위탁 업무: 입장권 알림톡(SMS/카카오톡) 발송",
      ],
    },
  ],
  footer:
    "위 개인정보 수집·이용에 동의하지 않을 수 있으나, 동의하지 않을 경우 행사 참가 신청 및 입장권 발급이 제한됩니다.",
};

export const MARKETING_CONSENT: ConsentDoc = {
  title: "마케팅 정보 수신 동의 (선택)",
  intro:
    "바이오던스(이하 '회사')는 광고성 정보를 전송하기 위해 아래와 같이 개인정보를 수집·이용합니다.",
  sections: [
    {
      heading: "수집 항목",
      lines: ["이름, 휴대전화번호"],
    },
    {
      heading: "이용 목적",
      lines: ["신제품, 이벤트, 프로모션 등 광고성 정보 전송"],
    },
    {
      heading: "전송 채널",
      lines: ["카카오톡 알림톡·친구톡, 문자메시지(SMS/LMS)"],
    },
    {
      heading: "보유 및 이용 기간",
      lines: ["수신 동의 철회 시 또는 수집일로부터 OOO년 경과 시까지"],
    },
  ],
  footer:
    "본 동의는 선택 사항이며, 동의하지 않아도 행사 참가 및 입장권 발급에 제한이 없습니다. 동의 후에도 언제든지 무료로 수신을 거부할 수 있습니다.",
};
