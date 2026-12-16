import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { BookOpen, Globe, History, Moon, QrCode, ScanLine, Sun, SunMoon, WifiOff } from 'lucide-react';
import { QrScannerPanel } from './components/QrScannerPanel.tsx';
import { AnalysisReport } from './components/AnalysisReport.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { useOnlineStatus } from './hooks/useOnlineStatus.ts';
import {
  LANGUAGE_META_MAP,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  detectSystemLanguage,
  isSupportedLanguage,
  loadTranslationBundle,
} from './i18n/translations.ts';
import type { Language, LanguagePreference, ThemeMode, TranslationBundle } from './i18n/translations.ts';
import type { AnalysisResult, SecurityCheck } from './types/analysis.ts';

const HistoryView = lazy(() =>
  import('./components/HistoryView.tsx').then((m) => ({ default: m.HistoryView }))
);
const SourcesView = lazy(() =>
  import('./components/SourcesView.tsx').then((m) => ({ default: m.SourcesView }))
);
const AboutModal = lazy(() =>
  import('./components/AboutSection.tsx').then((m) => ({ default: m.AboutModal }))
);

type ActiveTab = 'scanner' | 'history' | 'sources';

const STORAGE_KEY = 'qrsain_history_v1';
const LANG_PREF_KEY = 'qrsain_lang_pref';
const LEGACY_LANG_KEY = 'qrsain_lang';
const THEME_KEY = 'qrsain_theme';
const READING_COMFORT_KEY = 'qrsain_reading_comfort';

function loadHistory(): AnalysisResult[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialLangPref(): LanguagePreference {
  try {
    const savedPref = localStorage.getItem(LANG_PREF_KEY);
    if (savedPref === 'auto' || isSupportedLanguage(savedPref)) {
      return savedPref;
    }
    const legacy = localStorage.getItem(LEGACY_LANG_KEY);
    if (isSupportedLanguage(legacy)) {
      return legacy;
    }
  } catch {
    // Storage unavailable
  }
  return 'auto';
}

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'auto' || saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Storage unavailable
  }
  return 'auto';
}

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('scanner');
  const [currentResult, setCurrentResult] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzingPayload, setAnalyzingPayload] = useState<string | null>(null);
  const [partialChecks, setPartialChecks] = useState<SecurityCheck[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AnalysisResult[]>(loadHistory);
  const [langPref, setLangPref] = useState<LanguagePreference>(loadInitialLangPref);
  const [systemLang, setSystemLang] = useState<Language>(detectSystemLanguage);
  const resolvedLang: Language = langPref === 'auto' ? systemLang : langPref;
  const [copy, setCopy] = useState<TranslationBundle>(() =>
    resolvedLang === 'fr' ? TRANSLATIONS.fr : TRANSLATIONS.en
  );
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const [systemDark, setSystemDark] = useState<boolean>(getSystemPrefersDark);
  const [readingComfort, setReadingComfort] = useState<boolean>(() => {
    try {
      return localStorage.getItem(READING_COMFORT_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const isOnline = useOnlineStatus();

  const reportAnchorRef = useRef<HTMLDivElement | null>(null);
  const analysisAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 30)));
    } catch {
      // Storage quota full or unavailable
    }
  }, [history]);

  useEffect(() => {
    const onLanguageChange = () => setSystemLang(detectSystemLanguage());
    window.addEventListener('languagechange', onLanguageChange);
    return () => window.removeEventListener('languagechange', onLanguageChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const meta = LANGUAGE_META_MAP[resolvedLang];
    document.documentElement.lang = resolvedLang;
    document.documentElement.dir = meta.dir;
    try {
      localStorage.setItem(LANG_PREF_KEY, langPref);
    } catch {
      // Storage unavailable
    }

    loadTranslationBundle(resolvedLang)
      .then((bundle) => {
        if (!cancelled) {
          setCopy(bundle);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCopy(resolvedLang === 'fr' ? TRANSLATIONS.fr : TRANSLATIONS.en);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [langPref, resolvedLang]);

  const effectiveDark = theme === 'dark' || (theme === 'auto' && systemDark);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (effectiveDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.colorScheme = effectiveDark ? 'dark' : 'light';
    const metaScheme = document.querySelector('meta[name="color-scheme"]');
    if (metaScheme) {
      metaScheme.setAttribute('content', effectiveDark ? 'dark' : 'light');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', effectiveDark ? '#0B111A' : '#34D399');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Storage unavailable
    }
  }, [theme, effectiveDark]);

  useEffect(() => {
    document.documentElement.classList.toggle('reading-comfort', readingComfort);
    try {
      localStorage.setItem(READING_COMFORT_KEY, readingComfort ? '1' : '0');
    } catch {
      // Storage unavailable
    }
  }, [readingComfort]);

  const cycleTheme = () => {
    setTheme((prev) => (prev === 'auto' ? 'light' : prev === 'light' ? 'dark' : 'auto'));
  };

  const handleCancelAnalysis = () => {
    analysisAbortRef.current?.abort();
    analysisAbortRef.current = null;
    setIsAnalyzing(false);
    setAnalyzingPayload(null);
    setPartialChecks([]);
    setError(null);
  };

  const handleAnalyzePayload = async (rawContent: string) => {
    analysisAbortRef.current?.abort();
    const controller = new AbortController();
    analysisAbortRef.current = controller;

    setActiveTab('scanner');
    setAnalyzingPayload(rawContent);
    setPartialChecks([]);
    setIsAnalyzing(true);
    setError(null);

    try {
      const response = await fetch('/api/analyze-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: rawContent, lang: resolvedLang }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.error || copy.errors.genericAnalysis);
      }

      let analyzed: AnalysisResult | null = null;
      const reader = response.body?.getReader();

      if (reader) {
        const decoder = new TextDecoder();
        let buffer = '';

        const handleLine = (line: string) => {
          const trimmed = line.trim();
          if (!trimmed) return;
          const event = JSON.parse(trimmed) as
            | { type: 'checks'; checks: SecurityCheck[] }
            | { type: 'result'; result: AnalysisResult }
            | { type: 'error'; error: string };
          if (event.type === 'checks' && Array.isArray(event.checks)) {
            setPartialChecks(event.checks);
          } else if (event.type === 'result' && event.result) {
            analyzed = event.result;
          } else if (event.type === 'error') {
            throw new Error(event.error || copy.errors.genericAnalysis);
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (controller.signal.aborted) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            handleLine(line);
          }
        }
        if (buffer.trim()) {
          handleLine(buffer);
        }
      } else {
        analyzed = (await response.json()) as AnalysisResult;
      }

      if (controller.signal.aborted) return;
      if (!analyzed) {
        throw new Error(copy.errors.genericAnalysis);
      }

      setCurrentResult(analyzed);
      setHistory((prev) => [analyzed!, ...prev.filter((item) => item.id !== analyzed!.id)].slice(0, 30));

      if (window.innerWidth < 1024) {
        setTimeout(() => {
          reportAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        return;
      }
      setError(err instanceof Error ? err.message : copy.errors.networkAnalysis);
      if (window.innerWidth < 1024) {
        setTimeout(() => {
          reportAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    } finally {
      if (analysisAbortRef.current === controller) {
        analysisAbortRef.current = null;
        setIsAnalyzing(false);
        setAnalyzingPayload(null);
        setPartialChecks([]);
      }
    }
  };

  const handleSelectHistoryItem = (item: AnalysisResult) => {
    setCurrentResult(item);
    setError(null);
    setActiveTab('scanner');
    if (window.innerWidth < 1024) {
      setTimeout(() => {
        reportAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  };

  const handleReset = () => {
    setCurrentResult(null);
    setError(null);
    setActiveTab('scanner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F4F6] dark:bg-[#0B111A] text-slate-900 dark:text-slate-100 transition-colors duration-150">
      {/* Top Bar: Clean 3-zone contract using background tone separation */}
      <header className="sticky top-0 z-30 h-12 lg:h-14 bg-[#FFFFFF] dark:bg-[#121A26] border-b border-slate-200/75 dark:border-white/[0.06] pt-safe">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark with 4px logo mark */}
          <button
            type="button"
            onClick={() => setActiveTab('scanner')}
            className="inline-flex items-center gap-2.5 px-1.5 py-1 -ml-1.5 rounded-[6px] bg-transparent text-base font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <svg width="22" height="22" viewBox="0 0 108 108" fill="none" aria-hidden="true" className="shrink-0">
              <rect width="108" height="108" rx="20" fill="#34D399" />
              <g transform="translate(54 54) scale(1.06) translate(-54 -56)">
                <path
                  fill="#064E3B"
                  d="M54,22L28,33v21c0,16.5 11.1,31.9 26,36c14.9,-4.1 26,-19.5 26,-36V33L54,22z"
                />
                <path
                  fill="#D1FAE5"
                  d="M43,43h9v9h-9zM56,43h9v9h-9zM43,56h9v9h-9zM58,58h5v5h-5z"
                />
              </g>
            </svg>
            <span className="text-[#0F172A] dark:text-[#F1F5F9]">QR Sain</span>
          </button>

          {/* Zone 2: Desktop nav links */}
          <nav aria-label={copy.nav.mainNavLabel} className="hidden lg:flex items-center gap-7 h-full text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setActiveTab('scanner')}
              aria-current={activeTab === 'scanner' ? 'page' : undefined}
              className={`h-full inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'scanner'
                  ? 'border-[#34D399] text-slate-900 dark:text-slate-100 font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {copy.nav.scanner}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              aria-current={activeTab === 'history' ? 'page' : undefined}
              className={`h-full inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                activeTab === 'history'
                  ? 'border-[#34D399] text-slate-900 dark:text-slate-100 font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {copy.nav.history} ({history.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sources')}
              aria-current={activeTab === 'sources' ? 'page' : undefined}
              className={`h-full inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'sources'
                  ? 'border-[#34D399] text-slate-900 dark:text-slate-100 font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {copy.nav.sources}
            </button>
          </nav>

          {/* Zone 3: Single primary contextual action */}
          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton variant="compact" copy={copy.pwa} />
            {currentResult && activeTab === 'scanner' && (
              <button
                type="button"
                onClick={handleReset}
                className="hidden lg:inline-flex items-center justify-center min-h-[36px] px-3.5 py-1.5 rounded-[6px] bg-[#34D399] text-[#022C22] text-xs font-semibold hover:bg-[#2EC48D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.nav.newScan}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 lg:pb-12">
        {/* Quiet typographic utility strip */}
        <div className="mb-5 flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
              <Globe className="w-3.5 h-3.5 text-emerald-700 dark:text-[#34D399] shrink-0" aria-hidden="true" />
              <select
                aria-label={copy.toolbar.languageLabel}
                value={langPref}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'auto' || isSupportedLanguage(val)) {
                    setLangPref(val);
                  }
                }}
                className="min-h-[40px] px-1.5 rounded-[4px] bg-transparent font-semibold text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#34D399] cursor-pointer"
              >
                <option value="auto" className="bg-white dark:bg-[#121A26] text-slate-900 dark:text-slate-100">
                  {copy.toolbar.languageAuto} ({LANGUAGE_META_MAP[systemLang].shortCode})
                </option>
                {SUPPORTED_LANGUAGES.map((meta) => (
                  <option
                    key={meta.code}
                    value={meta.code}
                    className="bg-white dark:bg-[#121A26] text-slate-900 dark:text-slate-100"
                  >
                    {meta.shortCode} · {meta.nativeName}
                  </option>
                ))}
              </select>
            </div>

            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>

            <button
              type="button"
              onClick={() => setReadingComfort((prev) => !prev)}
              aria-pressed={readingComfort}
              aria-label={copy.toolbar.readingComfortAria}
              title={copy.toolbar.readingComfortAria}
              className={`min-h-[40px] px-2.5 rounded-[4px] inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                readingComfort
                  ? 'bg-[#D1FAE5] text-[#064E3B] dark:bg-emerald-950/70 dark:text-[#34D399]'
                  : 'bg-transparent text-[#1E293B] dark:text-[#F1F5F9] hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <BookOpen className={`w-3.5 h-3.5 shrink-0 ${readingComfort ? 'text-[#065F46] dark:text-[#34D399]' : 'text-emerald-700 dark:text-[#34D399]'}`} aria-hidden="true" />
              <span className="hidden sm:inline">{copy.toolbar.readingComfort}</span>
            </button>

            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>

            <button
              type="button"
              onClick={cycleTheme}
              aria-label={copy.toolbar.themeAria}
              title={copy.toolbar.themeAria}
              className="min-h-[40px] px-1.5 rounded-[4px] bg-transparent inline-flex items-center gap-1.5 font-medium text-[#1E293B] dark:text-[#F1F5F9] hover:text-[#0F172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'auto' ? (
                <SunMoon className="w-3.5 h-3.5 text-emerald-700 dark:text-[#34D399] shrink-0" aria-hidden="true" />
              ) : theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5 text-[#34D399] shrink-0" aria-hidden="true" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              )}
              <span>
                {theme === 'auto'
                  ? copy.toolbar.autoMode
                  : theme === 'dark'
                    ? copy.toolbar.darkMode
                    : copy.toolbar.lightMode}
              </span>
            </button>
          </div>
        </div>

        {!isOnline && (
          <div role="status" aria-live="polite" className="mb-6 rounded-[6px] bg-amber-100/80 dark:bg-amber-950/50 px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-amber-900 dark:text-amber-200">
            <WifiOff className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span>{copy.offlineBanner}</span>
          </div>
        )}

        {activeTab === 'scanner' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6">
              <QrScannerPanel
                onDecoded={handleAnalyzePayload}
                isAnalyzing={isAnalyzing}
                analyzingPayload={analyzingPayload}
                onCancel={handleCancelAnalysis}
                copy={copy.scanner}
              />
            </div>
            <div ref={reportAnchorRef} className="lg:col-span-6 scroll-mt-16">
              <AnalysisReport
                result={currentResult}
                isAnalyzing={isAnalyzing}
                analyzingPayload={analyzingPayload}
                partialChecks={partialChecks}
                onCancel={handleCancelAnalysis}
                error={error}
                onReset={handleReset}
                copy={copy.report}
                intlLocale={LANGUAGE_META_MAP[resolvedLang].intlLocale}
              />
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="max-w-3xl mx-auto">
            <Suspense fallback={<div className="h-48 rounded-[6px] bg-white dark:bg-[#121A26] animate-pulse" />}>
              <HistoryView
                items={history}
                onSelect={handleSelectHistoryItem}
                onDelete={(id) => setHistory((prev) => prev.filter((item) => item.id !== id))}
                onClear={() => setHistory([])}
                copy={copy.history}
                lang={resolvedLang}
              />
            </Suspense>
          </div>
        )}

        {activeTab === 'sources' && (
          <Suspense fallback={<div className="h-64 rounded-[6px] bg-white dark:bg-[#121A26] animate-pulse" />}>
            <SourcesView
              copy={copy.sources}
              pwaCopy={copy.pwa}
              aboutCopy={copy.about}
              lang={resolvedLang}
              onTestPayload={handleAnalyzePayload}
            />
          </Suspense>
        )}

        <footer className="mt-14 pt-5 border-t border-slate-200/80 dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p className="text-center sm:text-left">{copy.about.footerNote}</p>
          <div className="flex items-center gap-4 shrink-0">
            <a
              href="/privacy"
              className="min-h-[40px] inline-flex items-center font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              {copy.about.privacyLabel}
            </a>
            <button
              type="button"
              onClick={() => setIsAboutOpen(true)}
              className="min-h-[40px] inline-flex items-center font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copy.about.buttonLabel}
            </button>
          </div>
        </footer>
      </main>

      {/* Mobile Bottom Thumb-Zone Tab Bar */}
      <nav
        aria-label={copy.nav.mobileNavLabel}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 min-h-[58px] py-1 bg-[#FFFFFF] dark:bg-[#121A26] border-t border-slate-200/75 dark:border-white/[0.06] pb-safe"
      >
        <div className="grid grid-cols-3 h-full max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => setActiveTab('scanner')}
            aria-current={activeTab === 'scanner' ? 'page' : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              activeTab === 'scanner'
                ? 'text-emerald-700 dark:text-[#34D399]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <ScanLine className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold tracking-tight">{copy.nav.scanner}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            aria-current={activeTab === 'history' ? 'page' : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              activeTab === 'history'
                ? 'text-emerald-700 dark:text-[#34D399]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <History className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold tracking-tight tabular-nums">
              {copy.nav.history}
              {history.length > 0 ? ` (${history.length})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sources')}
            aria-current={activeTab === 'sources' ? 'page' : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              activeTab === 'sources'
                ? 'text-emerald-700 dark:text-[#34D399]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <QrCode className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold tracking-tight">{copy.nav.sources}</span>
          </button>
        </div>
      </nav>

      {isAboutOpen && (
        <Suspense fallback={null}>
          <AboutModal
            isOpen={isAboutOpen}
            onClose={() => setIsAboutOpen(false)}
            copy={copy.about}
          />
        </Suspense>
      )}
    </div>
  );
}

