import type { ProductKey } from "@/lib/public-survey/constants";
import type { PublicSurveyQuestion } from "@/lib/public-survey/questions";
import type { ChoiceLabel } from "@/lib/public-survey/result";

export type SurveyLang = "ko" | "zh" | "ja" | "en";

/** 결과 설명 문구 조각. bold=true 인 조각만 강조 처리한다. */
export interface ResultTextRun {
  text: string;
  bold?: boolean;
}

/** 결과 화면에 노출되는 추천 루틴 3종 제품 하나. */
export interface ResultRoutineProduct {
  /** 제품 컷 이미지 키 (PRODUCT_ASSETS) */
  key: ProductKey;
  /** 화면에 보이는 제품명 */
  label: string;
}

/** 설문 최다 선택 라벨(A~D)에 대응하는 결과 루틴의 화면 문구. */
export interface ResultRoutine {
  /** 헤드라인 위 작은 소제목 (예: "오늘은 쌩얼 DAY!") */
  eyebrow: string;
  /** 회색 하이라이트가 깔린 큰 헤드라인 */
  headline: string;
  /** 좌 → 우 3단계 제품 (사이에 > 화살표) */
  products: ResultRoutineProduct[];
  /** 핑크 박스 안 설명 문구 (줄 = 문구 조각 배열) */
  description: ResultTextRun[][];
  /** KEY POINT 아래 키워드 3개 */
  keyPoints: string[];
}

/**
 * 공개 설문 한 언어분의 화면 문구.
 * 문항 id·선택지 라벨(A~D)·결과 매핑은 언어와 무관하게 같아야 한다 — DB 에는 라벨만 저장되므로
 * 번역본의 응답도 한국어 응답과 같은 데이터로 쌓인다.
 */
export interface PublicSurveyContent {
  lang: SurveyLang;
  landingCta: string;
  touchHint: string;
  questions: PublicSurveyQuestion[];
  /** retake: 결과 화면에서 설문을 바로 다시 하는 버튼 */
  nav: { back: string; restart: string; retake: string };
  loading: string;
  routines: Record<ChoiceLabel, ResultRoutine>;
  /** 영어 제품명처럼 한 줄에 안 들어가는 언어는 제품명을 두 줄까지 허용한다. */
  wrapProductLabels: boolean;
  restartConfirm: { message: string; description: string; confirm: string; cancel: string };
}
