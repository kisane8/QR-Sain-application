import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Download,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { AnalysisResult, VerdictLevel } from '../types/analysis.ts';
import { LANGUAGE_META_MAP } from '../i18n/translations.ts';
import type { Language, TranslationBundle } from '../i18n/translations.ts';

interface HistoryViewProps {
  items: AnalysisResult[];
  onSelect: (item: AnalysisResult) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  copy: TranslationBundle['history'];
  lang: Language;
}

type FilterOption = 'all' | VerdictLevel;

export const HistoryView: React.FC<HistoryViewProps> = ({
  items,
  onSelect,
  onDelete,
  onClear,
  copy,
  lang,
}) => {
  const [filter, setFilter] = useState<FilterOption>('all');

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.verdict === filter);
  }, [items, filter]);

  const counts = useMemo(() => {
    return {
      all: items.length,
      malicious: items.filter((i) => i.verdict === 'malicious').length,
      suspicious: items.filter((i) => i.verdict === 'suspicious').length,
      safe: items.filter((i) => i.verdict === 'safe').length,
    };
  }, [items]);

  const formatTime = (iso: string) => {
    try {
      const intlLocale = LANGUAGE_META_MAP[lang]?.intlLocale ?? 'en-US';
      return new Date(iso).toLocaleString(intlLocale, {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const escapeCsvCell = (value: string | number | null | undefined) => {
    const raw = value === null || value === undefined ? '' : String(value);
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const handleExportCsv = () => {
    if (filteredItems.length === 0) return;

    const verdictLabel = (verdict: VerdictLevel) => {
      if (verdict === 'malicious') return copy.verdictMalicious;
      if (verdict === 'suspicious') return copy.verdictSuspicious;
      return copy.verdictSafe;
    };

    const rows = filteredItems.map((item) =>
      [
        item.analyzedAt,
        item.payloadKind,
        verdictLabel(item.verdict),
        item.riskScore,
        item.finalHost ?? '',
        item.finalUrl ?? '',
        item.rawContent,
        item.summary,
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    const csvContent = `\uFEFF${[copy.csvHeaders.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);

    link.href = url;
    link.download = `${copy.csvFilenamePrefix}-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-[6px] bg-white dark:bg-[#121A26] overflow-hidden">
      <div className="p-5 sm:p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">{copy.title}</h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {copy.subtitle(items.length)}
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredItems.length === 0}
              className="min-h-[40px] px-3.5 py-2 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] text-slate-800 dark:text-slate-100 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-[#1E2B3D] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={onClear}
              className="min-h-[40px] px-3.5 py-2 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-[#1E2B3D] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.clearHistory}</span>
            </button>
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div role="tablist" className="px-5 sm:px-6 flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-slate-200/80 dark:border-white/[0.08]">
          {(
            [
              { id: 'all', label: copy.filterAll(counts.all) },
              { id: 'malicious', label: copy.filterMalicious(counts.malicious) },
              { id: 'suspicious', label: copy.filterSuspicious(counts.suspicious) },
              { id: 'safe', label: copy.filterSafe(counts.safe) },
            ] as Array<{ id: FilterOption; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[44px] pb-2.5 -mb-px text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                filter === tab.id
                  ? 'border-[#34D399] text-slate-900 dark:text-slate-100'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <div className="bg-slate-50/70 dark:bg-[#16202E] px-6 py-12 text-center">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{copy.emptyTitle}</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
            {copy.emptyDesc}
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-slate-600 dark:text-slate-300">
          {copy.emptyFilter}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
          {filteredItems.map((item) => {
            const iconColor =
              item.verdict === 'malicious'
                ? 'text-rose-600 dark:text-rose-400'
                : item.verdict === 'suspicious'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-[#34D399]';
            const Icon =
              item.verdict === 'malicious'
                ? ShieldAlert
                : item.verdict === 'suspicious'
                  ? AlertTriangle
                  : ShieldCheck;
            const verdictWord =
              item.verdict === 'malicious'
                ? copy.verdictMalicious
                : item.verdict === 'suspicious'
                  ? copy.verdictSuspicious
                  : copy.verdictSafe;

            const itemLabel = item.finalHost ?? item.summary;
            const deleteLabel = copy.deleteItem(itemLabel);

            return (
              <div key={item.id} className="px-5 sm:px-6 flex items-center gap-2 hover:bg-slate-50/70 dark:hover:bg-[#16202E] transition-colors">
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="flex-1 min-w-0 min-h-[64px] py-3 flex items-center gap-3.5 text-left cursor-pointer"
                >
                  <Icon className={`w-5 h-5 shrink-0 ${iconColor}`} aria-hidden="true" />

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
                      {itemLabel}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-snug break-words tabular-nums">
                      {verdictWord} · {copy.scoreLabel(item.riskScore)} · {formatTime(item.analyzedAt)}
                    </p>
                  </div>

                  <ChevronRight className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  aria-label={deleteLabel}
                  title={deleteLabel}
                  className="min-h-[44px] min-w-[44px] -mr-2 rounded-[4px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
