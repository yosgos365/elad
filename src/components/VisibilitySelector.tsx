import { Globe, Lock } from 'lucide-react';

interface VisibilitySelectorProps {
  value: boolean;
  onChange: (isPublic: boolean) => void;
  compact?: boolean;
}

export function VisibilitySelector({
  value,
  onChange,
  compact = false,
}: VisibilitySelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="הרשאת צפייה"
      className="inline-flex items-center gap-0.5 bg-white border border-[#dadce0] rounded-lg p-0.5 shrink-0"
    >
      <button
        type="button"
        role="radio"
        aria-checked={value}
        onClick={() => onChange(true)}
        className={`${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        } font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
          value
            ? 'bg-[#d3e3fd] text-[#041e49]'
            : 'text-[#5f6368] hover:text-[#1f1f1f]'
        }`}
      >
        <Globe className="w-3.5 h-3.5 shrink-0" />
        <span>ציבורי (לכולם)</span>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={!value}
        onClick={() => onChange(false)}
        className={`${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        } font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
          !value
            ? 'bg-[#d3e3fd] text-[#041e49]'
            : 'text-[#5f6368] hover:text-[#1f1f1f]'
        }`}
      >
        <Lock className="w-3.5 h-3.5 shrink-0" />
        <span>פרטי (רק לי)</span>
      </button>
    </div>
  );
}
