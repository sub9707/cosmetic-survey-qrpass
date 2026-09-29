/** 공개 설문 전용 정적 자산 폴더 (public/public-survey-assets). */
const ASSET_BASE = "/public-survey-assets";
export const asset = (path: string) => `${ASSET_BASE}/${path}`;

export const EVENT_NAME = "My First Collagen";
export const EVENT_LOGO = { src: "/MFC-logo.png", width: 1080, height: 524 };
/** 메인 화면 하단 모델 컷 */
export const EVENT_HERO = { src: asset("main-model.png"), width: 1019, height: 954 };

/**
 * 선택지 여러 줄 중 굵게 강조할 줄. 기본은 첫 줄이고, 여기 적힌 문항만 마지막 줄을 강조한다.
 * q5 는 아래 줄이 제품명이라 그 줄을 굵게 한다. (언어와 무관 — 번역본도 같은 줄 구성을 따른다)
 */
export type ChoiceEmphasis = "first" | "last";
export const CHOICE_EMPHASIS: Record<string, ChoiceEmphasis> = { q5: "last" };

/**
 * 제품 키 → 컷 이미지 + 표시 높이(px, 810x1440 기준).
 * 높이는 각 에셋 원본 픽셀 높이에 동일 배율(≈0.82)을 곱해 산출 → 제품끼리 실제 크기 비율이 유지된다.
 * 화면에 보이는 제품명은 언어별 콘텐츠(content/*.ts)에 따로 있다.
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
