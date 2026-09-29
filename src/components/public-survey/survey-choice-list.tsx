import { ChoiceOption } from "@/components/public-survey/choice-option";
import { CHOICE_EMPHASIS } from "@/lib/public-survey/constants";
import { CHOICE_LABELS, type ChoiceLabel } from "@/lib/public-survey/result";
import type { PublicSurveyQuestion } from "@/lib/public-survey/questions";

interface SurveyChoiceListProps {
  question: PublicSurveyQuestion;
  selected: ChoiceLabel | undefined;
  onSelect: (choice: ChoiceLabel) => void;
}

export function SurveyChoiceList({ question, selected, onSelect }: SurveyChoiceListProps) {
  return (
    <div className="flex w-full flex-col gap-[18px]">
      {CHOICE_LABELS.map((label) => (
        <ChoiceOption
          key={label}
          label={label}
          text={question.choices[label]}
          emphasis={CHOICE_EMPHASIS[question.id]}
          selected={selected === label}
          onSelect={() => onSelect(label)}
        />
      ))}
    </div>
  );
}
