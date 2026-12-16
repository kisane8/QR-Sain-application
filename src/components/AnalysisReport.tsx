import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  HelpCircle,
  Loader2,
  RotateCcw,
  Share2,
  ShieldAlert,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { AnalysisResult, CheckStatus, SecurityCheck } from '../types/analysis.ts';
import type { TranslationBundle } from '../i18n/translations.ts';

interface AnalysisReportProps {
  result: AnalysisResult | null;
  isAnalyzing: boolean;
  analyzingPayload?: string | null;
  partialChecks?: SecurityCheck[];
  onCancel?: () => void;
  error: string | null;
  onReset: () => void;
  copy: TranslationBundle['report'];
  intlLocale?: string;
}

const STEP_CHECK_IDS: Array<readonly string[]> = [
  ['urlhaus'],
  ['phishstats'],
  ['cloudflare-sec-dns', 'dns4eu-dns'],
  ['quad9-dns', 'controld-dns'],
  ['rdap'],
];

function defangUrlText(value: string): string {
  return value
    .replace(/^https:\/\//i, 'hxxps://')
    .replace(/^http:\/\//i, 'hxxp://')
    .replace(/\./g, '[.]');
}

function getStatusDisplay(status: CheckStatus, copy: TranslationBundle['report']) {
  switch (status) {
    case 'pass':
      return {
        label: copy.statusPass,
        textClass: 'text-emerald-700 dark:text-[#34D399]',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#34D399] shrink-0" aria-hidden="true" />,
      };
    case 'warn':
      return {
        label: copy.statusWarn,
        textClass: 'text-amber-700 dark:text-amber-400',
        icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />,
      };
    case 'fail':
      return {
        label: copy.statusFail,
        textClass: 'text-rose-700 dark:text-rose-400',
        icon: <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />,
      };
    default:
      return {
        label: copy.statusUnavailable,
        textClass: 'text-slate-500 dark:text-slate-400',
        icon: <HelpCircle className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />,
      };
  }
}

export const AnalysisReport: React.FC<AnalysisReportProps> = ({
  result,
  isAnalyzing,
  analyzingPayload,
  partialChecks = [],
  onCancel,
  error,
  onReset,
  copy,
  intlLocale = 'fr-FR',
}) => {
  const [copied, setCopied] = useState(false);
  const [reportCopied, setReportCopied] = useState(false);
  const [confirmUnsafeOpen, setConfirmUnsafeOpen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const ttsSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  useEffect(() => {
    setIsSpeaking(false);
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    return () => {
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [result?.id, isAnalyzing, ttsSupported]);

  useEffect(() => {
    if (!confirmUnsafeOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmUnsafeOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmUnsafeOpen]);

  const renderCheckRow = (check: SecurityCheck) => {
    const st = getStatusDisplay(check.status, copy);
    return (
      <div key={check.id} className="px-5 py-3.5 sm:px-6 flex items-start gap-3">
        <div className="mt-0.5">{st.icon}</div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{check.title}</p>
            <span className={`text-xs font-semibold font-mono tabular-nums ${st.textClass}`}>
              {st.label}
              {typeof check.latencyMs === 'number' && check.latencyMs > 0
                ? ` · ${check.latencyMs} ms`
                : ''}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{check.detail}</p>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
            {copy.sourcePrefix}: {check.source}
          </p>
        </div>
      </div>
    );
  };

  if (isAnalyzing) {
    const visiblePartialChecks = partialChecks.filter(
      (c) => !(c.category === 'dns' && c.status === 'unavailable')
    );
    const checkById = new Map(visiblePartialChecks.map((c) => [c.id, c]));

    return (
      <section aria-live="polite" className="rounded-[6px] bg-white dark:bg-[#121A26] overflow-hidden">
        <div className="h-1 w-full bg-[#34D399]/25 overflow-hidden">
          <div className="h-full w-1/3 bg-[#34D399] animate-scan-progress" />
        </div>

        <div className="p-5 sm:p-6 bg-[#D1FAE5]/75 dark:bg-emerald-950/45">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold tracking-tight text-[#065F46] dark:text-[#34D399]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.analyzingBadge}</span>
              </div>
              <h2 className="mt-1.5 text-base sm:text-lg font-bold text-[#022C22] dark:text-slate-100">
                {copy.analyzingTitle}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#064E3B] dark:text-emerald-200/80">
                {copy.analyzingDesc}
              </p>
            </div>
            <Loader2 className="w-5 h-5 text-[#065F46] dark:text-[#34D399] animate-spin shrink-0 mt-0.5" aria-hidden="true" />
          </div>
        </div>

        {analyzingPayload && (
          <div className="px-5 py-3.5 sm:px-6 bg-slate-50/90 dark:bg-[#16202E]">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {copy.analyzingPayloadLabel}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-900 dark:text-slate-100 break-all">
              {analyzingPayload}
            </p>
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
          {copy.analyzingSteps.map((step, idx) => {
            const targetIds = STEP_CHECK_IDS[idx] ?? [];
            let finished: SecurityCheck | undefined;
            for (const candidateId of targetIds) {
              const found = checkById.get(candidateId);
              if (found) {
                finished = found;
                break;
              }
            }
            const st = finished ? getStatusDisplay(finished.status, copy) : null;

            return (
              <div key={step.source} className="px-5 py-3.5 sm:px-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {st ? (
                    st.icon
                  ) : (
                    <span className="relative flex h-2.5 w-2.5 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#34D399] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#34D399]" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug break-words">
                      {finished ? finished.title : step.label}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug break-words">
                      {finished ? finished.detail : step.source}
                    </p>
                  </div>
                </div>
                {st && finished ? (
                  <span className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${st.textClass}`}>
                    {st.label}
                    {typeof finished.latencyMs === 'number' && finished.latencyMs > 0
                      ? ` · ${finished.latencyMs} ms`
                      : ''}
                  </span>
                ) : (
                  <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-[#34D399] shrink-0 animate-pulse">
                    {copy.analyzingLiveLabel}…
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {visiblePartialChecks.length > 0 && (
          <div>
            <div className="px-5 py-2.5 sm:px-6 bg-slate-50/80 dark:bg-[#16202E] flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">{copy.checksHeading}</h3>
              <span className="text-xs text-emerald-700 dark:text-[#34D399] font-semibold tabular-nums">
                {copy.checksCount(visiblePartialChecks.length)}
              </span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {visiblePartialChecks.map((chk) => renderCheckRow(chk))}
            </div>
          </div>
        )}

        {onCancel && (
          <div className="px-5 py-3.5 sm:px-6 bg-slate-50/70 dark:bg-[#16202E] flex justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[40px] px-4 py-2 rounded-[6px] bg-[#E2E8F0] dark:bg-[#1E2B3D] text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold hover:bg-slate-300 dark:hover:bg-[#27384F] active:scale-[0.98] transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.cancelAnalyzeBtn}</span>
            </button>
          </div>
        )}
      </section>
    );
  }

  if (error) {
    return (
      <section role="alert" className="rounded-[6px] bg-white dark:bg-[#121A26] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{copy.errorTitle}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{error}</p>
            <button
              type="button"
              onClick={onReset}
              className="mt-4 min-h-[44px] px-4 py-2 rounded-[6px] bg-[#34D399] text-[#022C22] text-sm font-semibold hover:bg-[#2EC48D] cursor-pointer"
            >
              {copy.retry}
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!result) {
    return (
      <section className="rounded-[6px] bg-white dark:bg-[#121A26] overflow-hidden">
        <div className="p-5 sm:p-6">
          <h2 className="text-lg font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100 text-balance">
            {copy.idleTitle}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-prose">
            {copy.idleDesc}
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
          {copy.idleSteps.map((step) => (
            <div key={step.code} className="px-5 py-4 sm:px-6 flex items-baseline gap-4">
              <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-[#34D399] shrink-0">
                {step.code}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{step.title}</p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{step.detail}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-3 sm:px-6 bg-slate-50/80 dark:bg-[#16202E]">
          <p className="text-xs text-slate-600 dark:text-slate-300">{copy.idleSources}</p>
        </div>
      </section>
    );
  }

  const verdictConfig =
    result.verdict === 'malicious'
      ? {
          headerBg: 'bg-rose-50 dark:bg-rose-950/40',
          scoreColor: 'text-rose-700 dark:text-rose-300',
          titleClass: 'text-rose-800 dark:text-rose-300',
          label: copy.verdictMalicious,
          icon: <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />,
        }
      : result.verdict === 'suspicious'
        ? {
            headerBg: 'bg-amber-50 dark:bg-amber-950/35',
            scoreColor: 'text-amber-800 dark:text-amber-300',
            titleClass: 'text-amber-800 dark:text-amber-300',
            label: copy.verdictSuspicious,
            icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />,
          }
        : {
            headerBg: 'bg-[#D1FAE5]/65 dark:bg-emerald-950/40',
            scoreColor: 'text-[#064E3B] dark:text-[#34D399]',
            titleClass: 'text-[#065F46] dark:text-[#34D399]',
            label: copy.verdictSafe,
            icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-[#34D399] shrink-0" aria-hidden="true" />,
          };

  const canSafelyOpenUrl =
    result.payloadKind === 'url' &&
    result.finalUrl &&
    (result.finalUrl.startsWith('https://') || result.finalUrl.startsWith('http://'));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result.finalUrl ?? result.rawContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleShareReport = async () => {
    const rawTarget = result.finalUrl ?? result.rawContent;
    const safeTarget =
      result.verdict !== 'safe' && result.payloadKind === 'url'
        ? defangUrlText(rawTarget)
        : rawTarget;

    const reportText = [
      `QR Sain — ${verdictConfig.label} (${copy.riskLabel} ${result.riskScore}/100)`,
      result.summary,
      result.recommendation,
      `${copy.rawPayloadLabel}: ${safeTarget}`,
    ].join('\n');

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `QR Sain — ${verdictConfig.label}`,
          text: reportText,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(reportText);
      setReportCopied(true);
      setTimeout(() => setReportCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const openDestination = () => {
    if (!canSafelyOpenUrl || !result.finalUrl) return;
    window.open(result.finalUrl, '_blank', 'noopener,noreferrer');
    setConfirmUnsafeOpen(false);
  };

  const handleToggleSpeech = () => {
    if (!ttsSupported) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `${verdictConfig.label}. ${copy.riskLabel} ${result.riskScore}/100. ${result.summary}. ${result.recommendation}`
    );
    utterance.lang = intlLocale;
    utterance.rate = 0.96;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const formatAge = (days: number | null | undefined) => {
    if (days === null || days === undefined) return copy.unknownAge;
    if (days < 30) return copy.daysAge(days);
    if (days < 365) return copy.monthsAge(Math.floor(days / 30));
    return copy.yearsAge(Math.floor(days / 365));
  };

  const visibleChecks = result.checks.filter(
    (c) => !(c.category === 'dns' && c.status === 'unavailable')
  );

  const sortedChecks: SecurityCheck[] = [...visibleChecks].sort((a, b) => {
    const order: Record<CheckStatus, number> = { fail: 0, warn: 1, pass: 2, unavailable: 3 };
    return order[a.status] - order[b.status];
  });

  return (
    <section aria-live="polite" aria-atomic="false" className="rounded-[6px] bg-white dark:bg-[#121A26] overflow-hidden">
      {/* Verdict Header Band */}
      <div className={`p-5 sm:p-6 ${verdictConfig.headerBg}`}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className={`inline-flex items-center gap-1.5 text-xs font-bold tracking-tight ${verdictConfig.titleClass}`}>
              {verdictConfig.icon}
              <span>{verdictConfig.label}</span>
            </div>
            <h2 className="mt-1.5 text-lg sm:text-xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100 leading-snug text-balance">
              {result.summary}
            </h2>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300">{copy.riskLabel}</p>
            <p className={`text-2xl font-bold font-mono tabular-nums leading-none mt-0.5 ${verdictConfig.scoreColor}`}>
              {result.riskScore}
              <span className="text-xs font-normal text-slate-600 dark:text-slate-300">/100</span>
            </p>
          </div>
        </div>

        <p className="mt-2.5 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{result.recommendation}</p>
      </div>

      {/* Integrated Raw Payload & Metadata Section via tonal background step */}
      <div className="px-5 py-4 sm:px-6 bg-slate-50/90 dark:bg-[#16202E]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>{copy.rawPayloadLabel}</span>
          {result.registrableDomain && (
            <span className="font-mono tabular-nums">
              {result.registrableDomain} · {formatAge(result.domainAgeDays)}
            </span>
          )}
        </div>
        <p className="mt-1.5 font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100 break-all select-all">
          {result.rawContent}
        </p>

        {result.redirectChain.length > 1 && (
          <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-white/[0.06]">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {copy.redirectDetected(result.redirectChain.length - 1)}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-mono text-slate-700 dark:text-slate-300">
              {result.redirectChain.map((hop, idx) => (
                <React.Fragment key={`${hop.url}-${idx}`}>
                  {idx > 0 && <ArrowRight className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />}
                  <span className="break-all">
                    {hop.host} ({hop.statusCode})
                  </span>
                </React.Fragment>
              ))}
            </div>
            {result.finalUrl && result.finalUrl !== result.rawContent && (
              <p className="mt-2 text-xs font-mono text-slate-900 dark:text-slate-100 break-all">
                {copy.finalDestination}: {result.finalUrl}
              </p>
            )}
          </div>
        )}

        {result.wifiDetails && (
          <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-white/[0.06] text-xs text-slate-700 dark:text-slate-300">
            {copy.wifiNetwork}: <strong>{result.wifiDetails.ssid}</strong> · {copy.wifiSecurity}:{' '}
            <strong>{result.wifiDetails.encryption}</strong>
            {result.wifiDetails.hidden ? copy.wifiHidden : ''}
          </div>
        )}
      </div>

      {/* Action Row */}
      <div className="px-5 py-4 sm:px-6 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onReset}
          className="min-h-[40px] px-3.5 py-2 rounded-[6px] bg-[#0F172A] dark:bg-[#F1F5F9] text-[#FFFFFF] dark:text-[#0F172A] text-xs sm:text-sm font-semibold hover:bg-slate-800 dark:hover:bg-white active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1.5 text-center cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{copy.newScan}</span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="min-h-[40px] px-3.5 py-2 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] text-[#0F172A] dark:text-[#F1F5F9] text-xs sm:text-sm font-semibold hover:bg-slate-200 dark:hover:bg-[#1E2B3D] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1.5 text-center cursor-pointer"
        >
          {copied ? (
            <Check className="w-4 h-4 text-emerald-600 dark:text-[#34D399] shrink-0" aria-hidden="true" />
          ) : (
            <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{copied ? copy.copied : copy.copyText}</span>
        </button>

        <button
          type="button"
          onClick={handleShareReport}
          className="min-h-[40px] px-3.5 py-2 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] text-[#0F172A] dark:text-[#F1F5F9] text-xs sm:text-sm font-semibold hover:bg-slate-200 dark:hover:bg-[#1E2B3D] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1.5 text-center cursor-pointer"
        >
          {reportCopied ? (
            <Check className="w-4 h-4 text-emerald-600 dark:text-[#34D399] shrink-0" aria-hidden="true" />
          ) : (
            <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{reportCopied ? (copy.reportCopied ?? copy.copied) : (copy.shareReport ?? copy.copyText)}</span>
        </button>

        {ttsSupported && (
          <button
            type="button"
            onClick={handleToggleSpeech}
            aria-pressed={isSpeaking}
            className={`min-h-[40px] px-3.5 py-2 rounded-[6px] text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1.5 text-center cursor-pointer ${
              isSpeaking
                ? 'bg-[#D1FAE5] text-[#064E3B] dark:bg-emerald-950/70 dark:text-[#34D399]'
                : 'bg-[#F3F4F6] dark:bg-[#172130] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-200 dark:hover:bg-[#1E2B3D]'
            }`}
          >
            {isSpeaking ? (
              <Square className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{isSpeaking ? copy.stopListening : copy.listenVerdict}</span>
          </button>
        )}

        {canSafelyOpenUrl && result.verdict === 'safe' && (
          <button
            type="button"
            onClick={openDestination}
            className="min-h-[40px] px-4 py-2 rounded-[6px] bg-[#34D399] text-[#022C22] text-xs sm:text-sm font-semibold hover:bg-[#2EC48D] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1.5 text-center cursor-pointer"
          >
            <ExternalLink className="w-4 h-4 shrink-0 text-[#022C22]" aria-hidden="true" />
            <span className="text-[#022C22]">{copy.openLink}</span>
          </button>
        )}

        {canSafelyOpenUrl && result.verdict !== 'safe' && (
          <button
            type="button"
            onClick={() => setConfirmUnsafeOpen(true)}
            className="min-h-[40px] px-4 py-2 rounded-[6px] bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/80 transition-colors inline-flex items-center justify-center gap-1.5 text-center cursor-pointer"
          >
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.openDespiteAlert}</span>
          </button>
        )}
      </div>

      {/* Detailed Checks Breakdown */}
      <div>
        <div className="px-5 py-3 sm:px-6 bg-slate-50/80 dark:bg-[#16202E] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">{copy.checksHeading}</h3>
          <span className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {copy.checksCount(sortedChecks.length)}
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
          {sortedChecks.map((check) => renderCheckRow(check))}
        </div>
      </div>

      {/* Confirmation modal for risky URLs */}
      {confirmUnsafeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsafe-link-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmUnsafeOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111A]/75 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-[6px] bg-white dark:bg-[#121A26] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400">
                <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
                <h3 id="unsafe-link-modal-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {copy.modalTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmUnsafeOpen(false)}
                aria-label={copy.modalClose}
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-[4px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172130] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {copy.modalDescBefore} <strong className="tabular-nums">{result.riskScore}/100</strong>{copy.modalDescAfter}
            </p>
            <p className="mt-3 p-3 rounded-[4px] bg-[#F3F4F6] dark:bg-[#0B111A] font-mono text-xs text-slate-900 dark:text-slate-200 break-all">
              {result.finalUrl}
            </p>
            <div className="mt-5 flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmUnsafeOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-[6px] bg-[#34D399] text-[#022C22] text-sm font-semibold hover:bg-[#2EC48D] cursor-pointer"
              >
                {copy.stayProtected}
              </button>
              <button
                type="button"
                onClick={openDestination}
                className="min-h-[44px] px-4 py-2 rounded-[6px] bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-sm font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/80 cursor-pointer"
              >
                {copy.openAnyway}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
