import type { ChoiceLabel } from "@/lib/public-survey/result";

export interface PublicSurveyQuestion {
  id: string;
  order: number;
  question: string;
  choices: Record<ChoiceLabel, string>;
}
