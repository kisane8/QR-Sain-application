import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Flashlight,
  ImageUp,
  Link2,
  Loader2,
  RefreshCw,
  ScanLine,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';

interface QrScannerPanelProps {
  onDecoded: (rawContent: string) => void;
  isAnalyzing: boolean;
  analyzingPayload?: string | null;
  onCancel?: () => void;
  copy: TranslationBundle['scanner'];
}

type InputMode = 'camera' | 'image' | 'manual';

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement | HTMLCanvasElement) => Promise<BarcodeDetectorResult[]>;
}

const ZOOM_STEPS = [1, 1.5, 2, 2.5, 3] as const;

const DIGITAL_ZOOM_SCALE_CLASS: Record<number, string> = {
  1: 'scale-100',
  1.5: 'scale-150',
  2: 'scale-200',
  2.5: 'scale-[2.5]',
  3: 'scale-[3]',
};

function triggerScanFeedback() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(70);
    }
  } catch {
    // Vibration unavailable
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.055);
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Audio playback blocked
  }
}

export const QrScannerPanel: React.FC<QrScannerPanelProps> = ({
  onDecoded,
  isAnalyzing,
  analyzingPayload,
  onCancel,
  copy,
}) => {
  const [mode, setMode] = useState<InputMode>('camera');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [hardwareZoomRange, setHardwareZoomRange] = useState<{ min: number; max: number } | null>(null);
  const [manualValue, setManualValue] = useState('');
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [sampleThumbs, setSampleThumbs] = useState<Record<string, string>>({});

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScanRef = useRef<number>(0);
  const zoomRef = useRef<number>(1);
  const hardwareZoomRef = useRef<boolean>(false);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const jsQrRef = useRef<((data: Uint8ClampedArray, width: number, height: number, options?: { inversionAttempts?: 'dontInvert' | 'onlyInvert' | 'attemptBoth' | 'invertFirst' }) => { data: string } | null) | null>(null);

  const testSamples = [
    {
      id: 'safe-ameli',
      label: copy.samples.safeAmeliTitle,
      subtitle: copy.samples.safeAmeliSub,
      payload: 'https://www.ameli.fr',
    },
    {
      id: 'phish-ameli',
      label: copy.samples.phishAmeliTitle,
      subtitle: copy.samples.phishAmeliSub,
      payload: 'https://ameli-remboursement-vitale.xyz/connexion/verify',
    },
    {
      id: 'open-wifi',
      label: copy.samples.wifiTitle,
      subtitle: copy.samples.wifiSub,
      payload: 'WIFI:T:nopass;S:Free_Airport_WiFi;;',
    },
    {
      id: 'script-xss',
      label: copy.samples.scriptTitle,
      subtitle: copy.samples.scriptSub,
      payload: 'javascript:alert(document.cookie)',
    },
  ];

  useEffect(() => {
    let cancelled = false;
    const payloads: Array<[string, string]> = [
      ['safe-ameli', 'https://www.ameli.fr'],
      ['phish-ameli', 'https://ameli-remboursement-vitale.xyz/connexion/verify'],
      ['open-wifi', 'WIFI:T:nopass;S:Free_Airport_WiFi;;'],
      ['script-xss', 'javascript:alert(document.cookie)'],
    ];
    import('qrcode')
      .then(({ default: QRCode }) =>
        Promise.all(
          payloads.map(async ([id, payload]) => {
            const dataUrl = await QRCode.toDataURL(payload, {
              width: 140,
              margin: 1,
              color: { dark: '#0F172A', light: '#FFFFFF' },
            });
            return [id, dataUrl] as const;
          })
        )
      )
      .then((entries) => {
        if (!cancelled) {
          setSampleThumbs(Object.fromEntries(entries));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setTorchOn(false);
    setTorchSupported(false);
    setZoom(1);
    setHardwareZoomRange(null);
    zoomRef.current = 1;
    hardwareZoomRef.current = false;
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(copy.cameraUnavailable);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      const capabilities = track?.getCapabilities?.() as MediaTrackCapabilities & {
        torch?: boolean;
        zoom?: { min?: number; max?: number; step?: number };
      };
      setTorchSupported(Boolean(capabilities?.torch));

      const zCap = capabilities?.zoom;
      if (zCap && typeof zCap.min === 'number' && typeof zCap.max === 'number' && zCap.max > Math.max(1, zCap.min)) {
        setHardwareZoomRange({
          min: Math.max(1, zCap.min),
          max: Math.min(5, zCap.max),
        });
        hardwareZoomRef.current = true;
      } else {
        setHardwareZoomRange(null);
        hardwareZoomRef.current = false;
      }
      setZoom(1);
      zoomRef.current = 1;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError(copy.cameraDenied);
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError(copy.cameraNotFound);
      } else {
        setCameraError(copy.cameraGenericError);
      }
    }
  }, [copy.cameraDenied, copy.cameraGenericError, copy.cameraNotFound, copy.cameraUnavailable, facingMode, stopCamera]);

  useEffect(() => {
    if (mode !== 'camera') {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [mode, stopCamera]);

  useEffect(() => {
    if (!cameraActive || isAnalyzing) return;

    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorInstance;
      }
    ).BarcodeDetector;

    const detector = BarcodeDetectorCtor
      ? new BarcodeDetectorCtor({ formats: ['qr_code'] })
      : null;

    let active = true;
    if (!jsQrRef.current) {
      import('jsqr')
        .then(({ default: fn }) => {
          jsQrRef.current = fn;
        })
        .catch(() => {});
    }

    const scanFrame = async (timestamp: number) => {
      if (!active || !videoRef.current || !canvasRef.current) return;

      if (timestamp - lastScanRef.current >= 120) {
        lastScanRef.current = timestamp;
        const video = videoRef.current;

        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
          const activeZoom = zoomRef.current;
          const useDigitalCrop = !hardwareZoomRef.current && activeZoom > 1.05;

          const canvas = canvasRef.current;
          const targetW = Math.min(720, video.videoWidth);
          const scale = targetW / video.videoWidth;
          const targetH = Math.round(video.videoHeight * scale);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            if (useDigitalCrop) {
              const cropW = video.videoWidth / activeZoom;
              const cropH = video.videoHeight / activeZoom;
              const sx = (video.videoWidth - cropW) / 2;
              const sy = (video.videoHeight - cropH) / 2;
              ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, targetW, targetH);
            } else {
              ctx.drawImage(video, 0, 0, targetW, targetH);
            }

            if (detector) {
              try {
                const found = await detector.detect(useDigitalCrop ? canvas : video);
                const val = found[0]?.rawValue?.trim();
                if (val) {
                  triggerScanFeedback();
                  stopCamera();
                  onDecoded(val);
                  return;
                }
              } catch {
                // Fall back to jsQR below
              }
            }

            const imgData = ctx.getImageData(0, 0, targetW, targetH);
            const jsQrFn = jsQrRef.current;
            const code = jsQrFn ? jsQrFn(imgData.data, targetW, targetH, { inversionAttempts: 'attemptBoth' }) : null;
            if (code?.data?.trim()) {
              triggerScanFeedback();
              stopCamera();
              onDecoded(code.data.trim());
              return;
            }
          }
        }
      }

      if (active) {
        rafRef.current = requestAnimationFrame(scanFrame);
      }
    };

    rafRef.current = requestAnimationFrame(scanFrame);
    return () => {
      active = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraActive, isAnalyzing, onDecoded, stopCamera]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const snapZoom = (value: number, maxLimit: number) => {
    const clamped = Math.max(1, Math.min(maxLimit, value));
    if (hardwareZoomRange) {
      return Math.round(clamped * 10) / 10;
    }
    return ZOOM_STEPS.reduce((best, step) =>
      Math.abs(step - clamped) < Math.abs(best - clamped) ? step : best
    );
  };

  const applyZoom = async (target: number) => {
    const maxLimit = hardwareZoomRange ? hardwareZoomRange.max : 3;
    const nextZoom = snapZoom(target, maxLimit);
    setZoom(nextZoom);
    zoomRef.current = nextZoom;

    const track = streamRef.current?.getVideoTracks()[0];
    if (hardwareZoomRange && track) {
      try {
        await track.applyConstraints({
          advanced: [{ zoom: nextZoom } as MediaTrackConstraintSet],
        });
      } catch {
        setHardwareZoomRange(null);
        hardwareZoomRef.current = false;
      }
    }
  };

  const stepZoom = (direction: -1 | 1) => {
    if (hardwareZoomRange) {
      const next = Math.round((zoom + direction * 0.5) * 10) / 10;
      void applyZoom(next);
      return;
    }
    const currentIdx = ZOOM_STEPS.findIndex((s) => s === zoom);
    const baseIdx = currentIdx === -1 ? 0 : currentIdx;
    const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, baseIdx + direction));
    void applyZoom(ZOOM_STEPS[nextIdx]);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!cameraActive || isAnalyzing || e.touches.length !== 2) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchStartDistRef.current = Math.hypot(dx, dy);
    pinchStartZoomRef.current = zoomRef.current;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!cameraActive || isAnalyzing || e.touches.length !== 2 || pinchStartDistRef.current === null) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    const ratio = dist / Math.max(1, pinchStartDistRef.current);
    void applyZoom(pinchStartZoomRef.current * ratio);
  };

  const handleTouchEnd = () => {
    pinchStartDistRef.current = null;
  };

  const decodeImageFile = (file: File) => {
    setImageError(null);
    if (!file.type.startsWith('image/')) {
      setImageError(copy.invalidFile);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setImageError(copy.pixelError);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        if (!jsQrRef.current) {
          const { default: fn } = await import('jsqr');
          jsQrRef.current = fn;
        }
        const decoded = jsQrRef.current(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
        if (decoded?.data?.trim()) {
          triggerScanFeedback();
          onDecoded(decoded.data.trim());
        } else {
          setImageError(copy.noQrFound);
        }
      };
      img.onerror = () => setImageError(copy.unreadableImage);
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualValue.trim();
    if (!cleaned) return;
    onDecoded(cleaned);
  };

  return (
    <section className="space-y-5">
      {/* Directly on main canvas — no enclosing wrapper card */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.025em] text-slate-900 dark:text-slate-100 text-balance">
          {copy.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {copy.subtitle}
        </p>

        <div
          role="tablist"
          aria-label={copy.modeAria}
          className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-slate-200/80 dark:border-white/[0.08]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'camera'}
            onClick={() => setMode('camera')}
            className={`min-h-[42px] pb-2.5 -mb-px text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 bg-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'camera'
                ? 'border-[#34D399] text-[#0F172A] dark:text-[#F1F5F9]'
                : 'border-transparent text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.tabCamera}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'image'}
            onClick={() => setMode('image')}
            className={`min-h-[44px] pb-2.5 -mb-px text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 bg-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'image'
                ? 'border-[#34D399] text-[#0F172A] dark:text-[#F1F5F9]'
                : 'border-transparent text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <ImageUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.tabImage}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'manual'}
            onClick={() => setMode('manual')}
            className={`min-h-[44px] pb-2.5 -mb-px text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 bg-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'manual'
                ? 'border-[#34D399] text-[#0F172A] dark:text-[#F1F5F9]'
                : 'border-transparent text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.tabLink}</span>
          </button>
        </div>
      </div>

      {/* Mode Stage — direct tonal contrast without enclosing outer card */}
      {mode === 'camera' && (
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="relative aspect-[4/3] sm:aspect-video w-full overflow-hidden rounded-[6px] bg-[#070B11] flex items-center justify-center touch-pan-y"
        >
          <video
            ref={videoRef}
            playsInline
            muted
            className={`absolute inset-0 h-full w-full object-cover origin-center transition-transform duration-150 ${
              !hardwareZoomRange ? (DIGITAL_ZOOM_SCALE_CLASS[zoom] ?? 'scale-100') : 'scale-100'
            } ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Precision corner reticles always visible as optical viewfinder cue */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className={`relative w-52 h-52 sm:w-56 sm:h-56 transition-opacity ${cameraActive || isAnalyzing ? 'opacity-100' : 'opacity-30'}`}>
              <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#34D399]" />
              <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#34D399]" />
              <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#34D399]" />
              <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#34D399]" />
            </div>
          </div>

          {isAnalyzing && (
            <div
              role="status"
              aria-live="polite"
              className="relative z-20 flex flex-col items-center justify-center p-6 text-center max-w-sm"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[4px] bg-[#D1FAE5] text-[#064E3B] text-xs font-bold tracking-tight">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
                <span>{copy.scanSuccessBadge}</span>
              </div>
              <div className="mt-4 flex items-center gap-2.5 text-slate-100">
                <Loader2 className="w-5 h-5 text-[#34D399] animate-spin shrink-0" aria-hidden="true" />
                <p className="text-sm font-semibold">{copy.scanSuccessAnalyzing}</p>
              </div>
              <div className="mt-3 w-48 h-1 rounded-[2px] bg-[#16202E] overflow-hidden">
                <div className="h-full w-1/3 bg-[#34D399] animate-scan-progress" />
              </div>
              {analyzingPayload && (
                <p className="mt-3 px-3 py-1.5 rounded-[4px] bg-[#121A26] font-mono text-[11px] text-[#D1FAE5] max-w-full break-all line-clamp-2">
                  {analyzingPayload}
                </p>
              )}
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="mt-4 min-h-[40px] px-4 py-2 rounded-[6px] bg-[#16202E] text-slate-100 text-xs font-semibold hover:bg-[#1E2B3D] active:scale-[0.98] transition-all inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{copy.cancelAnalyzeBtn}</span>
                </button>
              )}
            </div>
          )}

          {!cameraActive && !isAnalyzing && (
            <div className="relative z-10 flex flex-col items-center justify-center p-6 text-center">
              {cameraError ? (
                <CameraOff className="w-6 h-6 text-slate-400" aria-hidden="true" />
              ) : (
                <ScanLine className="w-6 h-6 text-[#34D399]" aria-hidden="true" />
              )}
              <p className="mt-3 text-sm font-medium text-slate-100 max-w-xs leading-relaxed">
                {cameraError ?? copy.cameraPrompt}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={startCamera}
                  disabled={isAnalyzing}
                  className="min-h-[44px] px-5 py-2.5 rounded-[6px] bg-[#34D399] text-[#022C22] text-sm font-semibold hover:bg-[#2EC48D] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <span className="text-[#022C22]">{cameraError ? copy.retryCamera : copy.enableCamera}</span>
                </button>
                {cameraError && (
                  <button
                    type="button"
                    onClick={() => setMode('image')}
                    className="min-h-[44px] px-4 py-2.5 rounded-[6px] bg-[#16202E] text-[#F1F5F9] text-sm font-medium hover:bg-[#1E2B3D] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span className="text-[#F1F5F9]">{copy.importImageBtn}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {cameraActive && !isAnalyzing && (
            <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {torchSupported && (
                  <button
                    type="button"
                    onClick={toggleTorch}
                    aria-label={torchOn ? copy.flashOnLabel : copy.flashOffLabel}
                    className={`min-h-[44px] min-w-[44px] px-3 rounded-[4px] flex items-center justify-center gap-1.5 text-xs font-semibold backdrop-blur-md transition-colors cursor-pointer ${
                      torchOn ? 'bg-[#34D399] text-[#022C22]' : 'bg-[#0B111A]/80 text-white hover:bg-[#0B111A]'
                    }`}
                  >
                    <Flashlight className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{copy.flash}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
                  }}
                  aria-label={copy.switchCameraLabel}
                  className="min-h-[44px] min-w-[44px] px-3 rounded-[4px] bg-[#0B111A]/80 text-white text-xs font-semibold backdrop-blur-md hover:bg-[#0B111A] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{copy.switchCamera}</span>
                </button>

                {/* Zoom / Unzoom bar */}
                <div className="inline-flex items-center rounded-[4px] bg-[#0B111A]/80 backdrop-blur-md overflow-hidden">
                  <button
                    type="button"
                    onClick={() => stepZoom(-1)}
                    disabled={zoom <= 1}
                    aria-label={copy.zoomOutLabel}
                    className="min-h-[44px] min-w-[40px] px-2 flex items-center justify-center text-white hover:bg-[#16202E] disabled:opacity-40 cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <ZoomOut className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void applyZoom(1)}
                    aria-label={copy.zoomResetLabel}
                    className="min-h-[44px] px-2 font-mono text-xs font-semibold text-[#34D399] tabular-nums hover:bg-[#16202E] cursor-pointer transition-colors"
                  >
                    {zoom.toFixed(1)}×
                  </button>
                  <button
                    type="button"
                    onClick={() => stepZoom(1)}
                    disabled={zoom >= (hardwareZoomRange ? hardwareZoomRange.max : 3)}
                    aria-label={copy.zoomInLabel}
                    className="min-h-[44px] min-w-[40px] px-2 flex items-center justify-center text-white hover:bg-[#16202E] disabled:opacity-40 cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <ZoomIn className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[44px] px-4 rounded-[4px] bg-[#0B111A]/80 text-white text-xs font-semibold backdrop-blur-md hover:bg-[#0B111A] cursor-pointer"
              >
                {copy.stop}
              </button>
            </div>
          )}
        </div>
      )}

      {isAnalyzing && mode !== 'camera' && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[6px] bg-[#D1FAE5] dark:bg-emerald-950/60 overflow-hidden"
        >
          <div className="h-1 w-full bg-[#34D399]/25 overflow-hidden">
            <div className="h-full w-1/3 bg-[#34D399] animate-scan-progress" />
          </div>
          <div className="px-4 py-3.5 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#065F46] dark:text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#064E3B] dark:text-[#D1FAE5]">{copy.scanSuccessBadge}</p>
                <Loader2 className="w-4 h-4 text-[#065F46] dark:text-[#34D399] animate-spin shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-0.5 text-xs font-medium text-[#065F46] dark:text-[#34D399]">
                {copy.scanSuccessAnalyzing}
              </p>
              {analyzingPayload && (
                <p className="mt-2 px-2.5 py-1.5 rounded-[4px] bg-white/75 dark:bg-[#0B111A]/80 font-mono text-[11px] text-[#022C22] dark:text-slate-100 break-all line-clamp-2">
                  {analyzingPayload}
                </p>
              )}
              {onCancel && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={onCancel}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-[6px] bg-[#FFFFFF] dark:bg-[#121A26] text-[#064E3B] dark:text-[#F1F5F9] text-xs font-semibold hover:bg-[#F8FAFC] dark:hover:bg-[#16202E] active:scale-[0.98] transition-all inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{copy.cancelAnalyzeBtn}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {mode === 'image' && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) decodeImageFile(file);
          }}
          className={`rounded-[6px] px-6 py-12 text-center transition-colors ${
            isDragging
              ? 'bg-[#D1FAE5]/60 dark:bg-emerald-950/40'
              : 'bg-white dark:bg-[#121A26] hover:bg-white/80 dark:hover:bg-[#16202E]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) decodeImageFile(file);
              e.target.value = '';
            }}
          />
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.dropTitle}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {copy.dropSubtitle}
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isAnalyzing}
            className="mt-5 min-h-[44px] px-5 py-2.5 rounded-[6px] bg-[#34D399] text-[#022C22] text-sm font-semibold hover:bg-[#2EC48D] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
          >
            <span className="text-[#022C22]">{copy.chooseImage}</span>
          </button>

          {imageError && (
            <p role="alert" className="mt-3 text-xs font-medium text-rose-700 dark:text-rose-400">{imageError}</p>
          )}
        </div>
      )}

      {mode === 'manual' && (
        <form onSubmit={handleManualSubmit} className="rounded-[6px] bg-white dark:bg-[#121A26] p-5 space-y-3">
          <label htmlFor="manual-qr-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            {copy.manualLabel}
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="manual-qr-input"
              type="text"
              value={manualValue}
              onChange={(e) => setManualValue(e.target.value)}
              placeholder={copy.manualPlaceholder}
              className="flex-1 min-h-[46px] px-3.5 rounded-[6px] bg-[#F3F4F6] dark:bg-[#0B111A] text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#34D399]"
            />
            <button
              type="submit"
              disabled={isAnalyzing || !manualValue.trim()}
              className="min-h-[46px] px-5 py-2.5 rounded-[6px] bg-[#34D399] text-[#022C22] text-sm font-semibold hover:bg-[#2EC48D] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-[#022C22]">{copy.analyzeBtn}</span>
            </button>
          </div>
        </form>
      )}

      {/* Quick Test Samples — clean tonal blocks directly on canvas, zero borders */}
      <div className="pt-2">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {copy.samplesHeading}
          </h2>
          <span className="text-xs text-slate-600 dark:text-slate-300">{copy.samplesHint}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {testSamples.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isAnalyzing}
              onClick={() => onDecoded(sample.payload)}
              className="min-h-[60px] p-3 rounded-[6px] bg-[#FFFFFF] dark:bg-[#121A26] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#ECFDF5] dark:hover:bg-[#172130] active:scale-[0.99] transition-all flex items-center gap-3 text-left cursor-pointer disabled:opacity-50"
            >
              {sampleThumbs[sample.id] ? (
                <img
                  src={sampleThumbs[sample.id]}
                  alt={sample.label}
                  className="w-10 h-10 rounded-[4px] bg-white p-0.5 shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-10 h-10 rounded-[4px] bg-slate-200 dark:bg-[#172130] shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug break-words">{sample.label}</p>
                <p className="mt-0.5 text-xs text-[#475569] dark:text-[#CBD5E1] leading-snug break-words">{sample.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
