import type { PublicSurveyContent } from "@/lib/public-survey/content/types";
import { CHOICE_LABELS, PUBLIC_SURVEY_QUESTION_COUNT } from "@/lib/public-survey/result";
import { QUESTION_TEXT, resultRoutine } from "@/lib/i18n/customer";

/** 중국어·일본어 콘텐츠. 문항·결과 번역은 lib/i18n/customer.ts 를 공유한다. */
function build(
  lang: "zh" | "ja",
  ui: Omit<PublicSurveyContent, "lang" | "questions" | "routines" | "wrapProductLabels">,
): PublicSurveyContent {
  const questions = Array.from({ length: PUBLIC_SURVEY_QUESTION_COUNT }, (_, i) => {
    const id = `q${i + 1}`;
    return { id, order: i + 1, ...QUESTION_TEXT[lang][id] };
  });
  const routines = Object.fromEntries(
    CHOICE_LABELS.map((label) => [label, resultRoutine(lang, label)]),
  ) as PublicSurveyContent["routines"];

  return { lang, questions, routines, wrapProductLabels: true, ...ui };
}

export const ZH_CONTENT = build("zh", {
  landingCta: "找到我的专属胶原蛋白护肤法",
  touchHint: "触摸屏幕即可开始",
  nav: { back: "上一步", restart: "返回首页", retake: "重新选择护肤法" },
  loading: "正在为您推荐产品",
  restartConfirm: {
    message: "要返回首页吗？",
    description: "返回后将无法再次查看当前结果。",
    confirm: "返回首页",
    cancel: "取消",
  },
});

export const JA_CONTENT = build("ja", {
  landingCta: "私に合うコラーゲンルーティン診断",
  touchHint: "画面をタッチしてスタート",
  nav: { back: "戻る", restart: "最初に戻る", retake: "ルーティンを選び直す" },
  loading: "おすすめ製品を選んでいます",
  restartConfirm: {
    message: "最初に戻りますか？",
    description: "今表示されている結果は、もう一度見ることができません。",
    confirm: "最初に戻る",
    cancel: "キャンセル",
  },
});
