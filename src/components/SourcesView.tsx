import React from 'react';
import { Download } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { AboutCard } from './AboutSection.tsx';
import { QrGeneratorCard } from './QrGeneratorCard.tsx';
import type { Language, TranslationBundle } from '../i18n/translations.ts';

interface SourcesViewProps {
  copy: TranslationBundle['sources'];
  pwaCopy: TranslationBundle['pwa'];
  aboutCopy: TranslationBundle['about'];
  lang: Language;
  onTestPayload?: (payload: string) => void;
}

export const SourcesView: React.FC<SourcesViewProps> = ({
  copy,
  pwaCopy,
  aboutCopy,
  lang,
  onTestPayload,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Free APIs & Android Install */}
      <section className="lg:col-span-6 rounded-[6px] bg-white dark:bg-[#121A26] overflow-hidden">
        <div className="p-5 sm:p-6">
          <h1 className="text-xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">{copy.title}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {copy.subtitle}
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
          {copy.list.map((src) => (
            <div key={src.name} className="px-5 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{src.name}</h2>
                <span className="text-xs font-medium text-emerald-700 dark:text-[#34D399]">{src.cost}</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{src.role}</p>
            </div>
          ))}
        </div>

        {/* Android PWA Installation */}
        <div className="p-5 sm:p-6 bg-slate-50/70 dark:bg-[#16202E]">
          <h2 className="text-base font-bold tracking-[-0.015em] text-slate-900 dark:text-slate-100">{copy.androidTitle}</h2>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {copy.androidDescBefore}
            <strong>{copy.androidDescBold}</strong>
            {copy.androidDescMiddle}
            <em>{copy.androidDescItalic}</em>
            {copy.androidDescAfter}
          </p>
          <div className="mt-3">
            <PWAInstallButton variant="full" copy={pwaCopy} />
          </div>
        </div>

        {/* 100% Native Android Studio Project Export */}
        <div className="p-5 sm:p-6 bg-slate-100/80 dark:bg-[#192536]">
          <h2 className="text-base font-bold tracking-[-0.015em] text-slate-900 dark:text-slate-100">{copy.nativeAndroidTitle}</h2>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {copy.nativeAndroidDesc}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <a
              href="/api/android-project.zip"
              download="qrsain-android-native.zip"
              className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-[6px] bg-[#34D399] hover:bg-[#2EC48D] text-[#022C22] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.nativeAndroidBtn}</span>
            </a>
            <a
              href="/api/opensource-project.zip"
              download="qrsain-opensource.zip"
              className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-[6px] bg-white dark:bg-[#121A26] hover:bg-slate-50 dark:hover:bg-[#1E2B3D] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.openSourceBtn ?? (lang === 'fr' ? 'Dépôt Git Open Source (.zip)' : 'Open Source Git Repo (.zip)')}</span>
            </a>
          </div>
        </div>
      </section>

      {/* QR Code Generator Studio & About */}
      <div className="lg:col-span-6 space-y-6">
        <QrGeneratorCard copy={copy} lang={lang} onTestPayload={onTestPayload} />
        <AboutCard copy={aboutCopy} />
      </div>
    </div>
  );
};
