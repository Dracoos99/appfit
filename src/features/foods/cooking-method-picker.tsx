import { ChoiceList } from '@/components/choice-list';
import { SegmentedControl } from '@/components/segmented-control';

type Option = { value: string; label: string };

const MAX_SEGMENTS = 3;
const MAX_SEGMENT_LABEL = 12;

/**
 * TAFERA methods can be many or long ("Sancochado (cabello de ángel)"): a segmented
 * control only fits a few short ones on a phone, and its guide asks for a list beyond five.
 */
export function methodsFitSegments(labels: readonly string[]): boolean {
  return (
    labels.length <= MAX_SEGMENTS && labels.every((label) => label.length <= MAX_SEGMENT_LABEL)
  );
}

/** One cooking method among a food's TAFERA factors (and «Sin factor» in a recipe). */
export function CookingMethodPicker({
  accessibilityLabel,
  options,
  value,
  onChange,
}: {
  accessibilityLabel: string;
  options: readonly Option[];
  value: string | null;
  onChange: (value: string) => void;
}) {
  if (methodsFitSegments(options.map((option) => option.label))) {
    return (
      <SegmentedControl
        accessibilityLabel={accessibilityLabel}
        options={options}
        value={value}
        onChange={onChange}
      />
    );
  }
  return (
    <ChoiceList
      accessibilityLabel={accessibilityLabel}
      choices={options.map((option) => ({ value: option.value, title: option.label }))}
      value={value}
      onChange={onChange}
    />
  );
}
