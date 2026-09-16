import type { EventDetail } from "@/types/event";

/**
 * 행사 정의(단일 행사). 설문 문항/문구/로고가 여기 있고, `lib/events.ts` 가 이걸 반환한다.
 * D1에는 FK 대상 + 문항 메타 조인용으로 같은 값이 시드된다 (migrations/0001_seed.sql).
 */
export const EVENT: EventDetail = {
  id: "mfc",
  slug: "my-first-collagen",
  name: "My First Collagen",
  status: "ACTIVE",
  logo: { src: "/MFC-logo.png", width: 1080, height: 524 },
  hero: { src: "/MFC-model.png", width: 1019, height: 968 },
  copy: {
    landingCta: "나에게 맞는 콜라겐 루틴 찾기",
    resultHeadline: "분석 완료!",
    resultSubline: "'나만의 첫 콜라겐 루틴이 준비되었어요!'",
    privacyConsentLabel: "[필수] 개인정보 수집 및 이용 동의 (디지털 패스 발송 목적)",
    marketingConsentLabel: "[선택] 바이오던스 마케팅 정보 수신 동의",
  },
  questions: [
    {
      id: "q1",
      order: 1,
      question: "'바이오던스(BIODANCE)'를\n평소에 알고 계셨나요?",
      choices: {
        A: "바이오던스 찐팬!\n이미 사용하고 있는 제품이 있어요.",
        B: "사용해본 적은 없지만,\n올리브영이나 SNS에서 자주 봤어요.",
        C: "이름은 들어봤지만,\n어떤 제품이 있는지는 잘 몰라요.",
        D: "이번 팝업을 통해\n처음 알게 되었어요!",
      },
    },
    {
      id: "q2",
      order: 2,
      question: "'콜라겐 스킨케어' 하면\n가장 먼저 어떤 생각이 드나요?",
      choices: {
        A: "아직은 나와 먼 이야기!\n나중에 피부 탄력이 고민될 때 시작하면 될 것 같아요.",
        B: "탄력·주름 관리가 먼저 떠올라요.\n피부 노화 관리에 필요한 스킨케어 같아요.",
        C: "쫀쫀하고 탱탱한 피부!\n피부 컨디션을 탄탄하게 관리해줄 것 같아요.",
        D: "매일 가볍게 시작하는 데일리 케어!\n지금부터 꾸준히 챙겨야 좋을 것 같아요.",
      },
    },
    {
      id: "q3",
      order: 3,
      question: "평소 나의 스킨케어 스타일에\n가장 가까운 것은?",
      choices: {
        A: "심플 이즈 베스트!\n꼭 필요한 제품만 가볍게 챙겨요.",
        B: "화잘먹이 제일 중요해!\n메이크업 전 피부 컨디션을 꼼꼼하게 챙겨요.",
        C: "수분·광채는 틈틈이!\n건조하거나 생기가 필요할 때 바로바로 채워줘요.",
        D: "스페셜 케어도 놓칠 수 없어!\n중요한 날에는 마스크팩까지 꼼꼼하게 챙겨요.",
      },
    },
    {
      id: "q4",
      order: 4,
      question: "오늘 나의 메이크업 상황에\n가장 가까운 것은?",
      choices: {
        A: "오늘은 쌩얼 DAY! 메이크업 없이\n기초 스킨케어만으로 편안하게 보내는 중이에요.",
        B: "가볍게 꾸미는 데일리 DAY!\n얇고 산뜻한 베이스로 자연스럽게 메이크업했어요.",
        C: "오랫동안 메이크업을 유지해야 해서\n수시로 피부 컨디션을 체크하고 싶어요.",
        D: "내일은 정말 중요한 D-DAY!\n내일 화장이 잘 먹도록 오늘 집중 관리할 예정이에요.",
      },
    },
    {
      id: "q5",
      order: 5,
      question: "바이오던스 콜라겐 라인 중\n가장 궁금하거나 써보고 싶은 제품은?",
      // 이 문항만 아래 줄(제품명)을 굵게 — 시안 기준.
      choiceEmphasis: "last",
      choices: {
        A: "메이크업 전 피부결을 쫀쫀하게 준비해주는\n콜라겐 세럼",
        B: "필요할 때 간편하게 수분을 채워주는\n콜라겐 젤리 미스트",
        C: "중요한 날 피부 컨디션을 집중 케어하는\n콜라겐 마스크팩",
        D: "다른 콜라겐 제품도 궁금해요!\n콜라겐 버블 부스터, 아이패치 등",
      },
    },
  ],
};
