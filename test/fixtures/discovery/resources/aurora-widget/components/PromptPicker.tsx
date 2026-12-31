import { useState } from 'react';

interface PromptPickerProps {
  prompts: string[];
  eyebrow: string;
  buttonLabel: string;
}

export function PromptPicker({ prompts, eyebrow, buttonLabel }: PromptPickerProps) {
  const [index, setIndex] = useState(0);
  const prompt = prompts[index] ?? prompts[0] ?? '';

  return (
    <div className="prompt-picker" data-testid="prompt-picker">
      <p className="prompt-picker__eyebrow">{eyebrow}</p>
      <p className="prompt-picker__value" data-testid="prompt-value" aria-live="polite">
        {prompt}
      </p>
      <button
        type="button"
        className="prompt-picker__button"
        data-testid="prompt-next"
        onClick={() => setIndex((current) => (current + 1) % prompts.length)}
      >
        {buttonLabel}
      </button>
    </div>
  );
}
