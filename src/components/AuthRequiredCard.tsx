import { Lock, LogIn } from 'lucide-react';

interface AuthRequiredCardProps {
  title: string;
  description?: string;
  onOpenAuth: () => void;
}

export function AuthRequiredCard({
  title,
  description = 'רק משתמשים מחוברים יכולים לצפות במידע שהוזן במערכת.',
  onOpenAuth,
}: AuthRequiredCardProps) {
  return (
    <div className="bg-white border border-[#dadce0] rounded-2xl py-10 px-6 text-center space-y-3">
      <div className="w-11 h-11 rounded-full bg-[#f0f4f9] text-[#1a73e8] flex items-center justify-center mx-auto">
        <Lock className="w-5 h-5" />
      </div>
      <div className="space-y-1 max-w-sm mx-auto">
        <p className="text-sm font-semibold text-[#1f1f1f]">{title}</p>
        <p className="text-xs text-[#5f6368]">{description}</p>
      </div>
      <div className="pt-1">
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] rounded-lg transition-colors inline-flex items-center gap-1.5"
        >
          <LogIn className="w-4 h-4" />
          <span>התחברות</span>
        </button>
      </div>
    </div>
  );
}
