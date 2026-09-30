import type { PublicSurveyContent } from "@/lib/public-survey/content/types";
import { RESULT_NAMES } from "@/lib/public-survey/result";

/** 키오스크(biodance-kiosk-revised)와 같은 문항·결과 문구. */
export const KO_CONTENT: PublicSurveyContent = {
  lang: "ko",
  landingCta: "나에게 맞는 콜라겐 루틴 찾기",
  touchHint: "화면을 터치하면 시작합니다",
  wrapProductLabels: false,
  nav: { back: "이전", restart: "처음으로", retake: "루틴 다시 선택하기" },
  loading: "제품을 추천하고 있어요",
  restartConfirm: {
    message: "처음으로 돌아갈까요?",
    description: "지금 보고 있는 결과는 다시 볼 수 없어요.",
    confirm: "처음으로",
    cancel: "취소",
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
        A: "오늘은 쌩얼 DAY!\n메이크업 없이 기초 스킨케어만으로 편안하게 보내는 중이에요.",
        B: "가볍게 꾸미는 데일리 DAY!\n얇고 산뜻한 베이스로 자연스럽게 메이크업했어요.",
        C: "오늘은 제대로 FULL MAKE-UP DAY!\n오랫동안 메이크업을 유지해야 해서 수시로 피부 컨디션을 유지하고 싶어요.",
        D: "내일은 정말 중요한 D-DAY!\n내일 화장이 잘 먹도록 오늘 집중 관리할 예정이에요.",
      },
    },
    {
      id: "q5",
      order: 5,
      question: "바이오던스 콜라겐 라인 중\n가장 궁금하거나 써보고 싶은 제품은?",
      choices: {
        A: "메이크업 전 피부결을 쫀쫀하게 준비해주는\n콜라겐 세럼",
        B: "필요할 때 간편하게 수분을 채워주는\n콜라겐 젤리 미스트",
        C: "중요한 날 전 피부 컨디션을 집중 케어하는\n콜라겐 마스크팩",
        D: "다른 콜라겐 제품도 궁금해요!\n버블 부스터, 아이패치 등",
      },
    },
  ],
  /**
   * 선택 비율(최다 선택 라벨)에 따른 결과.
   *  A → 오늘은 쌩얼 DAY  / B → 가볍게 꾸미는 데일리 DAY
   *  C → FULL MAKE-UP DAY / D → 내일은 정말 중요한 D-DAY
   */
  routines: {
    A: {
      eyebrow: "오늘은 쌩얼 DAY!",
      // 헤드라인 = DB 에 저장되는 추천 루틴명 (한 곳에서만 관리)
      headline: RESULT_NAMES.A,
      products: [
        { key: "bubbleBooster", label: "버블부스터" },
        { key: "serum", label: "콜라겐 세럼" },
        { key: "cream", label: "콜라겐 크림" },
      ],
      description: [
        [{ text: "메이크업 없는 날엔 피부 자체 컨디션에 집중!" }],
        [{ text: "바르는 마스크팩 버블 부스터로 간편하게 케어", bold: true }, { text: "하고," }],
        [
          { text: "세럼과 크림으로 수분·보습을 채워", bold: true },
          { text: " 쫀쫀하고 촉촉한 피부로 마무리해보세요." },
        ],
      ],
      keyPoints: ["수분·보습", "데일리 케어", "쫀쫀한 피부"],
    },
    B: {
      eyebrow: "가볍게 꾸미는 데일리 DAY!",
      headline: RESULT_NAMES.B,
      products: [
        { key: "tonerPad", label: "콜라겐 토너패드" },
        { key: "serum", label: "콜라겐 세럼" },
        { key: "jellyMist", label: "콜라겐 젤리 미스트" },
      ],
      description: [
        [{ text: "가벼운 메이크업이어도 화잘먹 피부 준비는 필수!" }],
        [
          { text: "토너패드로 피부결을 정돈", bold: true },
          { text: "하고, " },
          { text: "세럼으로 쫀쫀하게 준비", bold: true },
          { text: "한 뒤" },
        ],
        [{ text: "미스트로 촉촉한 피부 컨디션을", bold: true }, { text: " 틈틈이 유지해 보세요" }],
      ],
      keyPoints: ["피부결 정돈", "데일리 화잘먹", "수분 충전"],
    },
    C: {
      eyebrow: "오늘은 제대로 FULL MAKE-UP DAY!",
      headline: RESULT_NAMES.C,
      products: [
        { key: "eyePatch", label: "콜라겐 아이패치" },
        { key: "serum", label: "콜라겐 세럼" },
        { key: "jellyMist", label: "콜라겐 젤리 미스트" },
      ],
      description: [
        [{ text: "풀메하는 날엔 디테일까지 빈틈없이 준비!" }],
        [
          { text: "아이패치로 눈가를 집중 케어", bold: true },
          { text: "하고 " },
          { text: "세럼으로 피부를 쫀쫀하게 준비", bold: true },
          { text: "한 뒤" },
        ],
        [
          { text: "외출 중에는 젤리 미스트로 언제 어디서나 촉촉하게 리프레시", bold: true },
          { text: "해 보세요" },
        ],
      ],
      keyPoints: ["눈가 집중 케어", "풀메 전 피부 준비", "수시 리프레시"],
    },
    D: {
      eyebrow: "내일은 정말 중요한 D-DAY!",
      headline: RESULT_NAMES.D,
      products: [
        { key: "tonerPad", label: "콜라겐 토너패드" },
        { key: "serum", label: "콜라겐 세럼" },
        { key: "maskPack", label: "콜라겐 마스크팩" },
      ],
      description: [
        [{ text: "내일 화잘먹은 오늘 밤부터!" }],
        [
          { text: "토너패드로 피부결을 정돈", bold: true },
          { text: "하고 " },
          { text: "세럼으로 쫀쫀하게 채운", bold: true },
          { text: " 뒤," },
        ],
        [{ text: "마스크팩으로 집중 케어해", bold: true }, { text: " 내일의 화잘먹 피부를 준비해보세요." }],
      ],
      keyPoints: ["전날 집중 관리", "피부결 정돈", "내일의 화잘먹"],
    },
  },
};
