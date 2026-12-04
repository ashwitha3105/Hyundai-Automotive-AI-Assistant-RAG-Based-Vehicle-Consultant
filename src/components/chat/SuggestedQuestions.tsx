const SUGGESTED_PROMPTS = [
  'List all features of the Hyundai Alcazar.',
  'Compare Hyundai Alcazar and Hyundai Creta.',
  'Compare the different Hyundai Alcazar variants.',
  'Which is better for my family, Hyundai i20 or Aura?',
  'Which Hyundai vehicle offers the safety features I need according to the uploaded brochures?',
  'Compare the engine specifications of two vehicles.',
];

export function SuggestedQuestions({
  onSelect,
  disabled = false,
}: {
  onSelect: (question: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-semibold text-slate-600">Suggested Assessment Prompts</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(prompt)}
            className="text-left rounded-xl border border-slate-200 bg-white hover:border-[#0057B8] hover:bg-slate-50 px-4 py-3 text-sm text-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
