import React, { useEffect } from 'react';
import { Code2, Coffee, ExternalLink, X } from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';

const KOFI_URL = 'https://ko-fi.com/denisret';
const GITHUB_URL = 'https://github.com/kisane8/QR-Sain-application';

interface AboutBodyProps {
  copy: TranslationBundle['about'];
}

const AboutBody: React.FC<AboutBodyProps> = ({ copy }) => (
  <div className="space-y-3">
    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{copy.paragraph1}</p>
    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{copy.paragraph2}</p>

    <div className="pt-2 flex flex-wrap items-center gap-3">
      <a
        href={KOFI_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="min-h-[40px] px-4 py-2 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] hover:bg-slate-200 dark:hover:bg-[#1E2B3D] text-slate-900 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
      >
        <Coffee className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
        <span>{copy.kofiCta}</span>
        <ExternalLink className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
      </a>
      <a
        href={GITHUB_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="min-h-[40px] px-3.5 py-2 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] hover:bg-slate-200 dark:hover:bg-[#1E2B3D] text-slate-900 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
      >
        <Code2 className="w-4 h-4 text-emerald-600 dark:text-[#34D399] shrink-0" aria-hidden="true" />
        <span>GitHub (GPL v3)</span>
        <ExternalLink className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
      </a>
    </div>
  </div>
);

interface AboutCardProps {
  copy: TranslationBundle['about'];
}

export const AboutCard: React.FC<AboutCardProps> = ({ copy }) => (
  <section className="rounded-[6px] bg-white dark:bg-[#121A26] p-5 sm:p-6">
    <h2 className="text-lg font-bold tracking-[-0.015em] text-slate-900 dark:text-slate-100 mb-2.5">{copy.title}</h2>
    <AboutBody copy={copy} />
  </section>
);

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  copy: TranslationBundle['about'];
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose, copy }) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B111A]/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg rounded-t-[6px] sm:rounded-[6px] bg-white dark:bg-[#121A26] p-5 sm:p-6 shadow-xl pb-safe">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 id="about-modal-title" className="text-lg font-bold tracking-[-0.015em] text-slate-900 dark:text-slate-100">
            {copy.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-[4px] text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#172130] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <AboutBody copy={copy} />
      </div>
    </div>
  );
};
