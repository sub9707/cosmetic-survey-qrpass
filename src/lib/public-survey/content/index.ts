import { createContext, useContext } from "react";
import { JA_CONTENT, ZH_CONTENT } from "@/lib/public-survey/content/cjk";
import { EN_CONTENT } from "@/lib/public-survey/content/en";
import { KO_CONTENT } from "@/lib/public-survey/content/ko";
import type { PublicSurveyContent, SurveyLang } from "@/lib/public-survey/content/types";

export type { PublicSurveyContent, ResultRoutine, SurveyLang } from "@/lib/public-survey/content/types";

export const SURVEY_CONTENT: Record<SurveyLang, PublicSurveyContent> = {
  ko: KO_CONTENT,
  zh: ZH_CONTENT,
  ja: JA_CONTENT,
  en: EN_CONTENT,
};

/** 언어별 페이지 경로. 한국어가 기본 주소다. */
export const SURVEY_PATHS: Record<SurveyLang, string> = {
  ko: "/public-survey",
  zh: "/public-survey/zh",
  ja: "/public-survey/ja",
  en: "/public-survey/en",
};

export const SurveyContentContext = createContext<PublicSurveyContent>(KO_CONTENT);

/** 현재 페이지 언어의 화면 문구. PublicSurveyPage 가 제공한다. */
export function useSurveyContent(): PublicSurveyContent {
  return useContext(SurveyContentContext);
}
