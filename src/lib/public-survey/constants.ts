/** public/public-survey-assets */
const ASSET_BASE = "/public-survey-assets";
export const asset = (path: string) => `${ASSET_BASE}/${path}`;

export const EVENT_NAME = "My First Collagen";
export const EVENT_LOGO = { src: "/MFC-logo.png", width: 1080, height: 524 };
/** 메인 화면 하단 모델 컷 */
export const EVENT_HERO = { src: asset("main-model.png"), width: 1019, height: 954 };

/** 선택지에서 첫 줄 대신 마지막 줄(제품명)을 강조할 문항 */
export type ChoiceEmphasis = "first" | "last";
export const CHOICE_EMPHASIS: Record<string, ChoiceEmphasis> = { q5: "last" };

/**
 * 제품 컷 이미지와 표시 높이(px, 810x1440 기준).
 * 높이는 원본 높이에 같은 배율(약 0.82)을 곱해 제품 간 크기 비율을 유지한다.
 */
export const PRODUCT_ASSETS = {
  bubbleBooster: { src: asset("assets/bubble-booster.png"), height: 124 },
  tonerPad: { src: asset("assets/toner-pad.png"), height: 110 },
  serum: { src: asset("assets/collagen-serum.png"), height: 163 },
  cream: { src: asset("assets/collagen-cream.png"), height: 149 },
  jellyMist: { src: asset("assets/collagen-mist.png"), height: 175 },
  eyePatch: { src: asset("assets/collagen-eye-patch.png"), height: 89 },
  maskPack: { src: asset("assets/collagen-mask-pack.png"), height: 166 },
} satisfies Record<string, { src: string; height: number }>;

export type ProductKey = keyof typeof PRODUCT_ASSETS;
