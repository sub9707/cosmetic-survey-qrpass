import type { ProductKey } from "@/lib/public-survey/constants";
import type { PublicSurveyQuestion } from "@/lib/public-survey/questions";
import type { ChoiceLabel } from "@/lib/public-survey/result";

export type SurveyLang = "ko" | "zh" | "ja" | "en";

/** 결과 설명 문구 조각 */
export interface ResultTextRun {
  text: string;
  bold?: boolean;
}

/** 추천 루틴 제품 */
export interface ResultRoutineProduct {
  /** PRODUCT_ASSETS 키 */
  key: ProductKey;
  label: string;
}

/** 최다 선택 라벨(A~D)별 결과 화면 문구 */
export interface ResultRoutine {
  /** 헤드라인 위 소제목 */
  eyebrow: string;
  headline: string;
  /** 3단계 제품 (왼쪽부터) */
  products: ResultRoutineProduct[];
  /** 설명 박스 문구. 줄마다 조각 배열 */
  description: ResultTextRun[][];
  /** KEY POINT 키워드 */
  keyPoints: string[];
}

/** 공개 설문 언어별 화면 문구. 문항 id 와 선택지 라벨은 모든 언어에서 같아야 한다. */
export interface PublicSurveyContent {
  lang: SurveyLang;
  landingCta: string;
  touchHint: string;
  questions: PublicSurveyQuestion[];
  nav: { back: string; restart: string; retake: string };
  loading: string;
  routines: Record<ChoiceLabel, ResultRoutine>;
  /** 제품명 두 줄 허용 여부 */
  wrapProductLabels: boolean;
  restartConfirm: { message: string; description: string; confirm: string; cancel: string };
}
