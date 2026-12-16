import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Maximize2,
  Palette,
  QrCode,
  Save,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { getQrGeneratorCopy } from '../i18n/qrGeneratorCopy.ts';
import type { Language, TranslationBundle } from '../i18n/translations.ts';
import {
  BUILTIN_PRESETS,
  DEFAULT_QR_STYLE,
  buildClientZip,
  buildQrAscii,
  buildQrSvgString,
  buildTemplatePayload,
  createRandomStyleConfig,
  getContrastRatio,
  loadCustomPresets,
  renderQrToCanvas,
  saveCustomPresets,
  type EmailPayloadInput,
  type GeoPayloadInput,
  type PayloadTemplate,
  type QrCornerStyle,
  type QrDotStyle,
  type QrEccLevel,
  type QrMatrixLike,
  type QrPreset,
  type QrStyleConfig,
  type SepaPayloadInput,
  type SmsPayloadInput,
  type VcardPayloadInput,
  type WifiPayloadInput,
} from '../utils/qrStudio.ts';

interface QrGeneratorCardProps {
  copy: TranslationBundle['sources'];
  lang: Language;
  onTestPayload?: (payload: string) => void;
}

type StudioTab = 'content' | 'style' | 'logoFrame';

function triggerDownload(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function parseCsvFirstColumn(line: string): string {
  const trimmed = line.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('"')) {
    const endQuote = trimmed.indexOf('"', 1);
    if (endQuote > 1) {
      return trimmed.slice(1, endQuote).replace(/""/g, '"').trim();
    }
  }
  const sepIndex = trimmed.search(/[,;\t]/);
  if (sepIndex > 0 && !/^https?:\/\//i.test(trimmed)) {
    return trimmed.slice(0, sepIndex).trim();
  }
  if (sepIndex > 0) {
    const beforeSep = trimmed.slice(0, sepIndex).trim();
    if (/^https?:\/\//i.test(beforeSep)) return beforeSep;
  }
  return trimmed;
}

function sanitizeFileSlug(text: string, index: number): string {
  const cleaned = text
    .replace(/^https?:\/\//i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const num = String(index + 1).padStart(2, '0');
  return cleaned ? `${num}-${cleaned}.png` : `qr-${num}.png`;
}

export const QrGeneratorCard: React.FC<QrGeneratorCardProps> = ({ copy, lang, onTestPayload }) => {
  const gen = useMemo(() => getQrGeneratorCopy(lang), [lang]);

  const [activeTab, setActiveTab] = useState<StudioTab>('content');
  const [template, setTemplate] = useState<PayloadTemplate>('text');

  // Structured payload states
  const [textValue, setTextValue] = useState('https://www.service-public.fr');
  const [wifi, setWifi] = useState<WifiPayloadInput>({
    ssid: '',
    password: '',
    encryption: 'WPA',
    hidden: false,
  });
  const [email, setEmail] = useState<EmailPayloadInput>({
    to: '',
    subject: '',
    body: '',
  });
  const [sms, setSms] = useState<SmsPayloadInput>({
    mode: 'sms',
    phone: '',
    message: '',
  });
  const [vcard, setVcard] = useState<VcardPayloadInput>({
    firstName: '',
    lastName: '',
    org: '',
    phone: '',
    email: '',
    url: '',
  });
  const [geo, setGeo] = useState<GeoPayloadInput>({
    lat: '48.8566',
    lng: '2.3522',
  });
  const [sepa, setSepa] = useState<SepaPayloadInput>({
    name: '',
    iban: '',
    bic: '',
    amount: '',
    reference: '',
  });

  // Visual style state
  const [style, setStyle] = useState<QrStyleConfig>(DEFAULT_QR_STYLE);
  const [savedPresets, setSavedPresets] = useState<QrPreset[]>(() => loadCustomPresets());
  const [presetNameInput, setPresetNameInput] = useState('');

  // Matrix & rendered previews
  const [matrix, setMatrix] = useState<QrMatrixLike | null>(null);
  const [matrixError, setMatrixError] = useState(false);
  const [fullscreenUrl, setFullscreenUrl] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Action feedback states
  const [showAscii, setShowAscii] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [copiedAscii, setCopiedAscii] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);
  const [isBatchRunning, setIsBatchRunning] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const batchInputRef = useRef<HTMLInputElement | null>(null);

  const payload = useMemo(
    () => buildTemplatePayload(template, textValue, wifi, email, sms, vcard, geo, sepa),
    [template, textValue, wifi, email, sms, vcard, geo, sepa]
  );

  // Live QR encoding effect
  useEffect(() => {
    let cancelled = false;
    if (!payload) {
      setMatrix(null);
      setMatrixError(false);
      return;
    }

    (async () => {
      try {
        const { default: QRCode } = await import('qrcode');
        const created = QRCode.create(payload, { errorCorrectionLevel: style.ecc });
        if (!cancelled) {
          setMatrix(created.modules);
          setMatrixError(false);
        }
      } catch {
        if (!cancelled) {
          setMatrix(null);
          setMatrixError(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [payload, style.ecc]);

  // Paint live canvas preview whenever matrix or style updates
  useEffect(() => {
    let cancelled = false;
    if (!matrix || !previewCanvasRef.current) return;

    renderQrToCanvas(matrix, style, 640, false).then((rendered) => {
      if (cancelled || !previewCanvasRef.current) return;
      const target = previewCanvasRef.current;
      target.width = rendered.width;
      target.height = rendered.height;
      const ctx = target.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [matrix, style]);

  // Fullscreen modal + Screen Wake Lock
  useEffect(() => {
    if (!isFullscreen || !matrix) return;

    let cancelled = false;
    renderQrToCanvas(matrix, style, 1024, true).then((rendered) => {
      if (!cancelled) {
        setFullscreenUrl(rendered.toDataURL('image/png'));
      }
    });

    let wakeLock: { release: () => Promise<void> } | null = null;
    const navWithWakeLock = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };

    if (navWithWakeLock.wakeLock) {
      navWithWakeLock.wakeLock
        .request('screen')
        .then((sentinel) => {
          wakeLock = sentinel;
        })
        .catch(() => {
          // Wake lock unavailable
        });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
      if (wakeLock) {
        wakeLock.release().catch(() => {});
      }
    };
  }, [isFullscreen, matrix, style]);

  const asciiPreview = useMemo(() => (matrix ? buildQrAscii(matrix) : ''), [matrix]);

  const lowContrast = useMemo(() => {
    if (style.transparentBg) return false;
    return getContrastRatio(style.fgColor, style.bgColor) < 3;
  }, [style.fgColor, style.bgColor, style.transparentBg]);

  const handleDownloadPng = useCallback(async () => {
    if (!matrix) return;
    const canvas = await renderQrToCanvas(matrix, style, 1024, false);
    triggerDownload(canvas.toDataURL('image/png'), 'qrsain-qr.png');
  }, [matrix, style]);

  const handleDownloadJpg = useCallback(async () => {
    if (!matrix) return;
    const canvas = await renderQrToCanvas(matrix, style, 1024, true);
    triggerDownload(canvas.toDataURL('image/jpeg', 0.95), 'qrsain-qr.jpg');
  }, [matrix, style]);

  const handleDownloadSvg = useCallback(() => {
    if (!matrix) return;
    const svg = buildQrSvgString(matrix, style, 1024);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, 'qrsain-qr.svg');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [matrix, style]);

  const handleCopyImage = useCallback(async () => {
    if (!matrix) return;
    try {
      const canvas = await renderQrToCanvas(matrix, style, 1024, false);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedImage(true);
        setTimeout(() => setCopiedImage(false), 1800);
      }
    } catch {
      // Clipboard write unavailable on insecure contexts
    }
  }, [matrix, style]);

  const handleCopyAscii = useCallback(async () => {
    if (!asciiPreview) return;
    try {
      await navigator.clipboard.writeText(asciiPreview);
      setCopiedAscii(true);
      setTimeout(() => setCopiedAscii(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  }, [asciiPreview]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        setStyle((prev) => ({
          ...prev,
          logoMode: 'custom',
          customLogoUrl: reader.result as string,
          ecc: 'H',
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const name = presetNameInput.trim();
    if (!name) return;
    const next: QrPreset[] = [
      { id: `${Date.now()}`, name, config: { ...style } },
      ...savedPresets.filter((p) => p.name.toLowerCase() !== name.toLowerCase()),
    ].slice(0, 12);
    setSavedPresets(next);
    saveCustomPresets(next);
    setPresetNameInput('');
  };

  const handleDeletePreset = (id: string) => {
    const next = savedPresets.filter((p) => p.id !== id);
    setSavedPresets(next);
    saveCustomPresets(next);
  };

  const handleBatchFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || file.size > 512 * 1024) return;

    setIsBatchRunning(true);
    setBatchMessage(null);
    try {
      const raw = await file.text();
      const isCsv = file.name.toLowerCase().endsWith('.csv');
      const lines = raw
        .split(/\r?\n/)
        .map((line) => (isCsv ? parseCsvFirstColumn(line) : line.trim()))
        .filter((item) => item.length > 0)
        .slice(0, 50);

      if (lines.length === 0) {
        setIsBatchRunning(false);
        return;
      }

      const { default: QRCode } = await import('qrcode');
      const entries: Array<{ name: string; data: Uint8Array }> = [];

      for (let i = 0; i < lines.length; i++) {
        const text = lines[i];
        try {
          const created = QRCode.create(text, { errorCorrectionLevel: style.ecc });
          const canvas = await renderQrToCanvas(created.modules, style, 1024, false);
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
          if (blob) {
            const buf = await blob.arrayBuffer();
            entries.push({
              name: sanitizeFileSlug(text, i),
              data: new Uint8Array(buf),
            });
          }
        } catch {
          // Skip invalid or oversized lines
        }
      }

      if (entries.length > 0) {
        const zipBlob = buildClientZip(entries);
        const url = URL.createObjectURL(zipBlob);
        triggerDownload(url, 'qrsain-qr-batch.zip');
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        setBatchMessage(gen.logoFrame.batchDone(entries.length));
      }
    } finally {
      setIsBatchRunning(false);
    }
  };

  const templateButtons: Array<{ id: PayloadTemplate; label: string }> = [
    { id: 'text', label: gen.payloadTypes.text },
    { id: 'wifi', label: gen.payloadTypes.wifi },
    { id: 'email', label: gen.payloadTypes.email },
    { id: 'sms', label: gen.payloadTypes.sms },
    { id: 'vcard', label: gen.payloadTypes.vcard },
    { id: 'geo', label: gen.payloadTypes.geo },
    { id: 'sepa', label: gen.payloadTypes.sepa },
  ];

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 rounded-[6px] bg-[#F3F4F6] dark:bg-[#0B111A] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#34D399]';
  const labelCls = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1';

  return (
    <>
      <section className="rounded-[6px] bg-white dark:bg-[#121A26] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-[-0.015em] text-slate-900 dark:text-slate-100">
              {copy.generatorTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {copy.generatorDesc}
            </p>
          </div>
        </div>

        {/* Live QR Preview + Primary Actions */}
        <div className="mt-4 p-4 rounded-[6px] bg-[#F3F4F6] dark:bg-[#0B111A] flex flex-col items-center">
          {matrix && !matrixError ? (
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              aria-label={copy.expandAria}
              className={`group relative rounded-[6px] p-2.5 ring-2 ring-transparent hover:ring-[#34D399] active:scale-[0.98] transition-all cursor-pointer ${
                style.transparentBg ? 'bg-slate-200 dark:bg-slate-800' : 'qr-quiet-zone bg-white'
              }`}
            >
              <canvas
                ref={previewCanvasRef}
                aria-label={copy.generatedAlt}
                className="w-48 sm:w-52 h-auto rounded-[4px] block"
              />
              <span className="mt-1.5 inline-flex items-center justify-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 group-hover:text-emerald-700 dark:group-hover:text-[#34D399] transition-colors">
                <Maximize2 className="w-3 h-3" aria-hidden="true" />
                <span>{copy.tapToExpand}</span>
              </span>
            </button>
          ) : (
            <div className="w-48 h-48 rounded-[6px] bg-white/70 dark:bg-[#121A26] flex flex-col items-center justify-center p-4 text-center">
              <QrCode className="w-8 h-8 text-slate-400 mb-2" aria-hidden="true" />
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {matrixError ? gen.fields.tooLongWarning : gen.fields.emptyWarning}
              </p>
            </div>
          )}

          {lowContrast && (
            <div className="mt-3 w-full px-3 py-2 rounded-[6px] bg-[#FEF3C7] dark:bg-[#451A03] text-[#78350F] dark:text-[#FDE68A] text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{gen.style.lowContrastWarning}</span>
            </div>
          )}

          {/* Export & Inspect Toolbar */}
          <div className="mt-3.5 w-full space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!matrix}
                onClick={handleDownloadPng}
                className="min-h-[40px] px-2.5 py-2 rounded-[6px] bg-white dark:bg-[#172130] text-slate-900 dark:text-slate-100 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#1E2B3D] disabled:opacity-45 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{gen.actions.downloadPng}</span>
              </button>
              <button
                type="button"
                disabled={!matrix}
                onClick={handleDownloadJpg}
                className="min-h-[40px] px-2.5 py-2 rounded-[6px] bg-white dark:bg-[#172130] text-slate-900 dark:text-slate-100 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#1E2B3D] disabled:opacity-45 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{gen.actions.downloadJpg}</span>
              </button>
              <button
                type="button"
                disabled={!matrix}
                onClick={handleDownloadSvg}
                className="min-h-[40px] px-2.5 py-2 rounded-[6px] bg-white dark:bg-[#172130] text-slate-900 dark:text-slate-100 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#1E2B3D] disabled:opacity-45 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{gen.actions.downloadSvg}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!matrix}
                onClick={handleCopyImage}
                className="flex-1 min-h-[40px] px-3 py-2 rounded-[6px] bg-white dark:bg-[#172130] text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#1E2B3D] disabled:opacity-45 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                {copiedImage ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedImage ? gen.actions.copiedImage : gen.actions.copyImage}</span>
              </button>

              <button
                type="button"
                disabled={!matrix}
                onClick={() => setShowAscii((v) => !v)}
                className="flex-1 min-h-[40px] px-3 py-2 rounded-[6px] bg-white dark:bg-[#172130] text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#1E2B3D] disabled:opacity-45 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showAscii ? gen.actions.hideAscii : gen.actions.showAscii}</span>
              </button>
            </div>

            {onTestPayload && (
              <button
                type="button"
                disabled={!payload}
                onClick={() => onTestPayload(payload)}
                className="w-full min-h-[44px] px-4 py-2 rounded-[6px] bg-[#34D399] hover:bg-[#2EC48D] disabled:opacity-45 text-[#022C22] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{gen.actions.inspectInQrSain}</span>
              </button>
            )}
          </div>

          {showAscii && asciiPreview && (
            <div className="mt-3 w-full rounded-[6px] bg-[#0B111A] text-slate-100 p-3">
              <div className="flex items-center justify-end mb-1.5">
                <button
                  type="button"
                  onClick={handleCopyAscii}
                  className="min-h-[34px] px-2.5 py-1 rounded-[4px] bg-[#172130] hover:bg-[#1E2B3D] text-slate-100 text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedAscii ? <Check className="w-3 h-3 text-[#34D399]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedAscii ? gen.actions.copiedAscii : gen.actions.copyAscii}</span>
                </button>
              </div>
              <pre className="text-[7px] sm:text-[8px] leading-[1.05] font-mono overflow-x-auto select-all text-center">
                {asciiPreview}
              </pre>
            </div>
          )}
        </div>

        {/* Studio Navigation Tabs */}
        <div
          role="tablist"
          aria-label="QR studio controls"
          className="mt-4 grid grid-cols-3 gap-1.5 p-1 rounded-[6px] bg-[#F3F4F6] dark:bg-[#0B111A]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'content'}
            onClick={() => setActiveTab('content')}
            className={`min-h-[40px] px-2 py-1.5 rounded-[4px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'content'
                ? 'bg-[#FFFFFF] dark:bg-[#172130] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{gen.tabs.content}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'style'}
            onClick={() => setActiveTab('style')}
            className={`min-h-[40px] px-2 py-1.5 rounded-[4px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'style'
                ? 'bg-[#FFFFFF] dark:bg-[#172130] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{gen.tabs.style}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'logoFrame'}
            onClick={() => setActiveTab('logoFrame')}
            className={`min-h-[40px] px-2 py-1.5 rounded-[4px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'logoFrame'
                ? 'bg-[#FFFFFF] dark:bg-[#172130] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{gen.tabs.logoFrame}</span>
          </button>
        </div>

        {/* TAB 1: CONTENT TEMPLATES */}
        {activeTab === 'content' && (
          <div className="mt-4 space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {templateButtons.map((btn) => {
                const selected = template === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setTemplate(btn.id)}
                    className={`min-h-[36px] px-2.5 py-1.5 rounded-[6px] text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#064E3B] dark:bg-[#34D399] text-[#FFFFFF] dark:text-[#022C22]'
                        : 'bg-[#F3F4F6] dark:bg-[#172130] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1E2B3D]'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>

            {template === 'text' && (
              <div>
                <label className={labelCls} htmlFor="qr-text-payload">
                  {gen.fields.textLabel}
                </label>
                <textarea
                  id="qr-text-payload"
                  rows={3}
                  value={textValue}
                  onChange={(e) => setTextValue(e.target.value)}
                  placeholder={gen.fields.textPlaceholder}
                  aria-label={copy.generatorAria}
                  className={`${inputCls} font-mono resize-y`}
                />
              </div>
            )}

            {template === 'wifi' && (
              <div className="space-y-2.5">
                <div>
                  <label className={labelCls} htmlFor="qr-wifi-ssid">
                    {gen.fields.ssid}
                  </label>
                  <input
                    id="qr-wifi-ssid"
                    type="text"
                    value={wifi.ssid}
                    onChange={(e) => setWifi((p) => ({ ...p, ssid: e.target.value }))}
                    placeholder="MonWiFi"
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelCls} htmlFor="qr-wifi-sec">
                      {gen.fields.security}
                    </label>
                    <select
                      id="qr-wifi-sec"
                      value={wifi.encryption}
                      onChange={(e) =>
                        setWifi((p) => ({ ...p, encryption: e.target.value as WifiPayloadInput['encryption'] }))
                      }
                      className={inputCls}
                    >
                      <option value="WPA">{gen.fields.secWpa}</option>
                      <option value="WEP">{gen.fields.secWep}</option>
                      <option value="nopass">{gen.fields.secOpen}</option>
                    </select>
                  </div>
                  {wifi.encryption !== 'nopass' && (
                    <div>
                      <label className={labelCls} htmlFor="qr-wifi-pass">
                        {gen.fields.password}
                      </label>
                      <input
                        id="qr-wifi-pass"
                        type="text"
                        value={wifi.password}
                        onChange={(e) => setWifi((p) => ({ ...p, password: e.target.value }))}
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                  )}
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={wifi.hidden}
                    onChange={(e) => setWifi((p) => ({ ...p, hidden: e.target.checked }))}
                    className="w-4 h-4 accent-[#059669] rounded"
                  />
                  <span>{gen.fields.hiddenNetwork}</span>
                </label>
              </div>
            )}

            {template === 'email' && (
              <div className="space-y-2.5">
                <div>
                  <label className={labelCls} htmlFor="qr-email-to">
                    {gen.fields.emailTo}
                  </label>
                  <input
                    id="qr-email-to"
                    type="email"
                    value={email.to}
                    onChange={(e) => setEmail((p) => ({ ...p, to: e.target.value }))}
                    placeholder="contact@exemple.fr"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls} htmlFor="qr-email-subj">
                    {gen.fields.emailSubject}
                  </label>
                  <input
                    id="qr-email-subj"
                    type="text"
                    value={email.subject}
                    onChange={(e) => setEmail((p) => ({ ...p, subject: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls} htmlFor="qr-email-body">
                    {gen.fields.emailBody}
                  </label>
                  <textarea
                    id="qr-email-body"
                    rows={2}
                    value={email.body}
                    onChange={(e) => setEmail((p) => ({ ...p, body: e.target.value }))}
                    className={`${inputCls} resize-y`}
                  />
                </div>
              </div>
            )}

            {template === 'sms' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSms((p) => ({ ...p, mode: 'sms' }))}
                    className={`min-h-[38px] rounded-[6px] text-xs font-semibold cursor-pointer ${
                      sms.mode === 'sms'
                        ? 'bg-[#064E3B] dark:bg-[#34D399] text-[#FFFFFF] dark:text-[#022C22]'
                        : 'bg-[#F3F4F6] dark:bg-[#172130] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {gen.fields.smsMode}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSms((p) => ({ ...p, mode: 'tel' }))}
                    className={`min-h-[38px] rounded-[6px] text-xs font-semibold cursor-pointer ${
                      sms.mode === 'tel'
                        ? 'bg-[#064E3B] dark:bg-[#34D399] text-[#FFFFFF] dark:text-[#022C22]'
                        : 'bg-[#F3F4F6] dark:bg-[#172130] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {gen.fields.callMode}
                  </button>
                </div>
                <div>
                  <label className={labelCls} htmlFor="qr-sms-phone">
                    {gen.fields.phone}
                  </label>
                  <input
                    id="qr-sms-phone"
                    type="tel"
                    value={sms.phone}
                    onChange={(e) => setSms((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+33612345678"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                {sms.mode === 'sms' && (
                  <div>
                    <label className={labelCls} htmlFor="qr-sms-msg">
                      {gen.fields.message}
                    </label>
                    <textarea
                      id="qr-sms-msg"
                      rows={2}
                      value={sms.message}
                      onChange={(e) => setSms((p) => ({ ...p, message: e.target.value }))}
                      className={`${inputCls} resize-y`}
                    />
                  </div>
                )}
              </div>
            )}

            {template === 'vcard' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelCls} htmlFor="qr-vc-fn">
                      {gen.fields.firstName}
                    </label>
                    <input
                      id="qr-vc-fn"
                      type="text"
                      value={vcard.firstName}
                      onChange={(e) => setVcard((p) => ({ ...p, firstName: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="qr-vc-ln">
                      {gen.fields.lastName}
                    </label>
                    <input
                      id="qr-vc-ln"
                      type="text"
                      value={vcard.lastName}
                      onChange={(e) => setVcard((p) => ({ ...p, lastName: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelCls} htmlFor="qr-vc-org">
                      {gen.fields.org}
                    </label>
                    <input
                      id="qr-vc-org"
                      type="text"
                      value={vcard.org}
                      onChange={(e) => setVcard((p) => ({ ...p, org: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="qr-vc-tel">
                      {gen.fields.phone}
                    </label>
                    <input
                      id="qr-vc-tel"
                      type="tel"
                      value={vcard.phone}
                      onChange={(e) => setVcard((p) => ({ ...p, phone: e.target.value }))}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelCls} htmlFor="qr-vc-email">
                      {gen.fields.emailTo}
                    </label>
                    <input
                      id="qr-vc-email"
                      type="email"
                      value={vcard.email}
                      onChange={(e) => setVcard((p) => ({ ...p, email: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="qr-vc-url">
                      {gen.fields.website}
                    </label>
                    <input
                      id="qr-vc-url"
                      type="url"
                      value={vcard.url}
                      onChange={(e) => setVcard((p) => ({ ...p, url: e.target.value }))}
                      placeholder="https://..."
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>
            )}

            {template === 'geo' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className={labelCls} htmlFor="qr-geo-lat">
                    {gen.fields.latitude}
                  </label>
                  <input
                    id="qr-geo-lat"
                    type="text"
                    value={geo.lat}
                    onChange={(e) => setGeo((p) => ({ ...p, lat: e.target.value }))}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelCls} htmlFor="qr-geo-lng">
                    {gen.fields.longitude}
                  </label>
                  <input
                    id="qr-geo-lng"
                    type="text"
                    value={geo.lng}
                    onChange={(e) => setGeo((p) => ({ ...p, lng: e.target.value }))}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
            )}

            {template === 'sepa' && (
              <div className="space-y-2.5">
                <div>
                  <label className={labelCls} htmlFor="qr-sepa-name">
                    {gen.fields.sepaName}
                  </label>
                  <input
                    id="qr-sepa-name"
                    type="text"
                    value={sepa.name}
                    onChange={(e) => setSepa((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Association Exemple"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls} htmlFor="qr-sepa-iban">
                    {gen.fields.sepaIban}
                  </label>
                  <input
                    id="qr-sepa-iban"
                    type="text"
                    value={sepa.iban}
                    onChange={(e) => setSepa((p) => ({ ...p, iban: e.target.value }))}
                    placeholder="FR76 3000 6000 0112 3456 7890 189"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelCls} htmlFor="qr-sepa-bic">
                      {gen.fields.sepaBic}
                    </label>
                    <input
                      id="qr-sepa-bic"
                      type="text"
                      value={sepa.bic}
                      onChange={(e) => setSepa((p) => ({ ...p, bic: e.target.value }))}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="qr-sepa-amt">
                      {gen.fields.sepaAmount}
                    </label>
                    <input
                      id="qr-sepa-amt"
                      type="text"
                      inputMode="decimal"
                      value={sepa.amount}
                      onChange={(e) => setSepa((p) => ({ ...p, amount: e.target.value }))}
                      placeholder="15.00"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls} htmlFor="qr-sepa-ref">
                    {gen.fields.sepaRef}
                  </label>
                  <input
                    id="qr-sepa-ref"
                    type="text"
                    value={sepa.reference}
                    onChange={(e) => setSepa((p) => ({ ...p, reference: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>
            )}

            {template !== 'text' && payload && (
              <div className="rounded-[6px] bg-[#F3F4F6] dark:bg-[#0B111A] p-2.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {gen.fields.encodedPreview}
                </p>
                <p className="font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-all">
                  {payload}
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: STYLE & COLORS */}
        {activeTab === 'style' && (
          <div className="mt-4 space-y-4">
            {/* Quick presets + Randomize */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {gen.style.presetsLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setStyle((prev) => createRandomStyleConfig(prev))}
                  className="min-h-[34px] px-2.5 py-1 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] hover:bg-slate-200 dark:hover:bg-[#1E2B3D] text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{gen.style.randomize}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {BUILTIN_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setStyle((prev) => ({ ...prev, ...preset.config }))}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] hover:bg-slate-200 dark:hover:bg-[#1E2B3D] text-slate-900 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <svg viewBox="0 0 12 12" className="w-3 h-3 shrink-0" aria-hidden="true">
                      <circle cx="6" cy="6" r="5" fill={preset.config.fgColor} stroke="#94A3B8" strokeWidth="1" />
                    </svg>
                    <span>{gen.style.presets[preset.key]}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Colors */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} htmlFor="qr-fg-color">
                  {gen.style.fgColor}
                </label>
                <div className="flex items-center gap-2 min-h-[42px] px-2.5 rounded-[6px] bg-[#F3F4F6] dark:bg-[#0B111A]">
                  <input
                    id="qr-fg-color"
                    type="color"
                    value={style.fgColor}
                    onChange={(e) => setStyle((p) => ({ ...p, fgColor: e.target.value }))}
                    className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-xs text-slate-800 dark:text-slate-200 uppercase">
                    {style.fgColor}
                  </span>
                </div>
              </div>

              <div>
                <label className={labelCls} htmlFor="qr-bg-color">
                  {gen.style.bgColor}
                </label>
                <div className="flex items-center gap-2 min-h-[42px] px-2.5 rounded-[6px] bg-[#F3F4F6] dark:bg-[#0B111A]">
                  <input
                    id="qr-bg-color"
                    type="color"
                    disabled={style.transparentBg}
                    value={style.bgColor}
                    onChange={(e) => setStyle((p) => ({ ...p, bgColor: e.target.value }))}
                    className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0 disabled:opacity-40"
                  />
                  <span className="font-mono text-xs text-slate-800 dark:text-slate-200 uppercase">
                    {style.transparentBg ? 'ALPHA' : style.bgColor}
                  </span>
                </div>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer min-h-[36px]">
              <input
                type="checkbox"
                checked={style.transparentBg}
                onChange={(e) => setStyle((p) => ({ ...p, transparentBg: e.target.checked }))}
                className="w-4 h-4 accent-[#059669] rounded"
              />
              <span>{gen.style.transparentBg}</span>
            </label>

            {/* Dot pattern */}
            <div>
              <span className={labelCls}>{gen.style.dotShape}</span>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'square', label: gen.style.dotSquare },
                    { id: 'rounded', label: gen.style.dotRounded },
                    { id: 'dots', label: gen.style.dotDots },
                    { id: 'diamond', label: gen.style.dotDiamond },
                  ] as Array<{ id: QrDotStyle; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStyle((p) => ({ ...p, dotStyle: item.id }))}
                    className={`min-h-[38px] px-2 rounded-[6px] text-xs font-semibold cursor-pointer ${
                      style.dotStyle === item.id
                        ? 'bg-[#064E3B] dark:bg-[#34D399] text-[#FFFFFF] dark:text-[#022C22]'
                        : 'bg-[#F3F4F6] dark:bg-[#172130] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Corner eye pattern */}
            <div>
              <span className={labelCls}>{gen.style.cornerShape}</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'square', label: gen.style.cornerSquare },
                    { id: 'rounded', label: gen.style.cornerRounded },
                    { id: 'dot', label: gen.style.cornerDot },
                  ] as Array<{ id: QrCornerStyle; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStyle((p) => ({ ...p, cornerStyle: item.id }))}
                    className={`min-h-[38px] px-2 rounded-[6px] text-xs font-semibold cursor-pointer ${
                      style.cornerStyle === item.id
                        ? 'bg-[#064E3B] dark:bg-[#34D399] text-[#FFFFFF] dark:text-[#022C22]'
                        : 'bg-[#F3F4F6] dark:bg-[#172130] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Margin & ECC */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  <label htmlFor="qr-margin-range">{gen.style.marginLabel}</label>
                  <span className="font-mono">{style.margin}</span>
                </div>
                <input
                  id="qr-margin-range"
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={style.margin}
                  onChange={(e) => setStyle((p) => ({ ...p, margin: Number(e.target.value) }))}
                  className="w-full accent-[#059669] cursor-pointer"
                />
              </div>

              <div>
                <span className={labelCls}>{gen.style.eccLabel}</span>
                <div className="grid grid-cols-4 gap-1">
                  {(['L', 'M', 'Q', 'H'] as QrEccLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setStyle((p) => ({ ...p, ecc: lvl }))}
                      className={`min-h-[36px] rounded-[6px] text-xs font-mono font-bold cursor-pointer ${
                        style.ecc === lvl
                          ? 'bg-[#064E3B] dark:bg-[#34D399] text-[#FFFFFF] dark:text-[#022C22]'
                          : 'bg-[#F3F4F6] dark:bg-[#172130] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {style.logoMode !== 'none' && style.ecc !== 'H' && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">{gen.style.eccAutoHint}</p>
            )}
          </div>
        )}

        {/* TAB 3: LOGO, FRAME, SAVED STYLES & BATCH ZIP */}
        {activeTab === 'logoFrame' && (
          <div className="mt-4 space-y-4">
            {/* Logo selection */}
            <div>
              <span className={labelCls}>{gen.logoFrame.logoLabel}</span>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setStyle((p) => ({ ...p, logoMode: 'none' }))}
                  className={`min-h-[38px] px-2 rounded-[6px] text-xs font-semibold cursor-pointer ${
                    style.logoMode === 'none'
                      ? 'bg-[#064E3B] dark:bg-[#34D399] text-[#FFFFFF] dark:text-[#022C22]'
                      : 'bg-[#F3F4F6] dark:bg-[#172130] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {gen.logoFrame.logoNone}
                </button>
                <button
                  type="button"
                  onClick={() => setStyle((p) => ({ ...p, logoMode: 'qrsain', ecc: 'H' }))}
                  className={`min-h-[38px] px-2 rounded-[6px] text-xs font-semibold cursor-pointer ${
                    style.logoMode === 'qrsain'
                      ? 'bg-[#064E3B] dark:bg-[#34D399] text-[#FFFFFF] dark:text-[#022C22]'
                      : 'bg-[#F3F4F6] dark:bg-[#172130] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {gen.logoFrame.logoQrSain}
                </button>
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className={`min-h-[38px] px-2 rounded-[6px] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                    style.logoMode === 'custom'
                      ? 'bg-[#064E3B] dark:bg-[#34D399] text-[#FFFFFF] dark:text-[#022C22]'
                      : 'bg-[#F3F4F6] dark:bg-[#172130] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{gen.logoFrame.logoUpload}</span>
                </button>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </div>

              {style.logoMode !== 'none' && (
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                    <label htmlFor="qr-logo-scale">{gen.logoFrame.logoSize}</label>
                    <span className="font-mono">{Math.round(style.logoScale * 100)}%</span>
                  </div>
                  <input
                    id="qr-logo-scale"
                    type="range"
                    min={0.14}
                    max={0.28}
                    step={0.02}
                    value={style.logoScale}
                    onChange={(e) => setStyle((p) => ({ ...p, logoScale: Number(e.target.value) }))}
                    className="w-full accent-[#059669] cursor-pointer"
                  />
                </div>
              )}
            </div>

            {/* Frame & Text */}
            <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] space-y-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={style.frameEnabled}
                  onChange={(e) => setStyle((p) => ({ ...p, frameEnabled: e.target.checked }))}
                  className="w-4 h-4 accent-[#059669] rounded"
                />
                <span>{gen.logoFrame.frameEnable}</span>
              </label>

              {style.frameEnabled && (
                <div className="space-y-2.5">
                  <div>
                    <label className={labelCls} htmlFor="qr-frame-text">
                      {gen.logoFrame.frameTextLabel}
                    </label>
                    <input
                      id="qr-frame-text"
                      type="text"
                      maxLength={32}
                      value={style.frameText}
                      onChange={(e) => setStyle((p) => ({ ...p, frameText: e.target.value }))}
                      placeholder={gen.logoFrame.frameTextPlaceholder}
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls} htmlFor="qr-frame-color">
                        {gen.logoFrame.frameColor}
                      </label>
                      <div className="flex items-center gap-2 min-h-[40px] px-2.5 rounded-[6px] bg-[#F3F4F6] dark:bg-[#0B111A]">
                        <input
                          id="qr-frame-color"
                          type="color"
                          value={style.frameColor}
                          onChange={(e) => setStyle((p) => ({ ...p, frameColor: e.target.value }))}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-xs uppercase text-slate-800 dark:text-slate-200">
                          {style.frameColor}
                        </span>
                      </div>
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="qr-frame-text-color">
                        {gen.logoFrame.frameTextColor}
                      </label>
                      <div className="flex items-center gap-2 min-h-[40px] px-2.5 rounded-[6px] bg-[#F3F4F6] dark:bg-[#0B111A]">
                        <input
                          id="qr-frame-text-color"
                          type="color"
                          value={style.frameTextColor}
                          onChange={(e) => setStyle((p) => ({ ...p, frameTextColor: e.target.value }))}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-xs uppercase text-slate-800 dark:text-slate-200">
                          {style.frameTextColor}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Saved custom presets */}
            <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] space-y-2">
              <span className={labelCls}>{gen.logoFrame.savedStylesLabel}</span>
              <form onSubmit={handleSavePreset} className="flex gap-2">
                <input
                  type="text"
                  maxLength={24}
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  placeholder={gen.logoFrame.presetNamePlaceholder}
                  className={inputCls}
                />
                <button
                  type="submit"
                  disabled={!presetNameInput.trim()}
                  className="min-h-[42px] px-3 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] hover:bg-slate-200 dark:hover:bg-[#1E2B3D] disabled:opacity-45 text-slate-900 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{gen.logoFrame.savePreset}</span>
                </button>
              </form>

              {savedPresets.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {savedPresets.map((preset) => (
                    <div
                      key={preset.id}
                      className="inline-flex items-center rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setStyle(preset.config)}
                        className="min-h-[34px] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-[#1E2B3D] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <svg viewBox="0 0 10 10" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
                          <circle cx="5" cy="5" r="4.5" fill={preset.config.fgColor} />
                        </svg>
                        <span>{preset.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePreset(preset.id)}
                        aria-label={gen.logoFrame.deletePreset}
                        className="min-h-[34px] px-2 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Batch CSV / TXT -> ZIP */}
            <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {gen.logoFrame.batchTitle}
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    {gen.logoFrame.batchHint}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isBatchRunning}
                  onClick={() => batchInputRef.current?.click()}
                  className="min-h-[40px] px-3.5 py-2 rounded-[6px] bg-[#F3F4F6] dark:bg-[#172130] hover:bg-slate-200 dark:hover:bg-[#1E2B3D] text-slate-900 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{gen.logoFrame.batchBtn}</span>
                </button>
                <input
                  ref={batchInputRef}
                  type="file"
                  accept=".csv,.txt,text/csv,text/plain"
                  onChange={handleBatchFile}
                  className="hidden"
                />
                {batchMessage && (
                  <span className="text-xs font-medium text-emerald-700 dark:text-[#34D399]">
                    {batchMessage}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Fullscreen High-Contrast QR Tab Overlay */}
      {isFullscreen && fullscreenUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={copy.generatedAlt}
          onClick={() => setIsFullscreen(false)}
          className="fixed inset-0 z-50 bg-[#0B111A]/92 backdrop-blur-xs flex flex-col items-center justify-center p-6 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="qr-quiet-zone w-full max-w-md rounded-[6px] bg-white p-5 sm:p-7 shadow-2xl flex flex-col items-center cursor-default"
          >
            <img
              src={fullscreenUrl}
              alt={copy.generatedAlt}
              className="w-full max-w-[320px] sm:max-w-[384px] aspect-square object-contain bg-white"
              referrerPolicy="no-referrer"
            />
            <p className="mt-4 w-full px-3 py-2 rounded-[4px] bg-[#F3F4F6] font-mono text-xs text-slate-800 break-all text-center max-h-24 overflow-y-auto">
              {payload}
            </p>
          </div>

          <p className="mt-5 text-xs font-medium text-slate-100 text-center">
            {copy.tapOutsideToReturn}
          </p>
        </div>
      )}
    </>
  );
};
