import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import type { TranslationBundle } from '../i18n/translations.ts';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
  copy: TranslationBundle['pwa'];
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact', copy }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'full'
            ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 rounded-[6px] bg-[#34D399] text-[#022C22] text-sm font-semibold hover:bg-[#2EC48D] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-[6px] bg-[#34D399] text-[#022C22] text-xs font-semibold hover:bg-[#2EC48D] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="w-4 h-4 shrink-0 text-[#022C22]" aria-hidden="true" />
        <span className="text-[#022C22]">{copy.installAndroid}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold hover:bg-slate-200 dark:hover:bg-[#1E2B3D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="text-[#0F172A] dark:text-[#F1F5F9]">{copy.addToScreen}</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111A]/75 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-[6px] bg-white dark:bg-[#121A26] p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{copy.modalTitle}</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label={copy.close}
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-[4px] text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#172130] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside leading-relaxed">
                <li>{copy.iosStep1}</li>
                <li>{copy.iosStep2}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-[6px] bg-[#34D399] text-[#022C22] text-sm font-semibold hover:bg-[#2EC48D] transition-colors cursor-pointer"
              >
                {copy.understood}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
