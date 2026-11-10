/** 개인정보 수집·이용 동의 약관 본문 */

export interface ConsentDoc {
  title: string;
  intro: string;
  sections: { heading: string; lines: string[] }[];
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
