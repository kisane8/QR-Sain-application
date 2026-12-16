export type PayloadTemplate = 'text' | 'wifi' | 'email' | 'sms' | 'vcard' | 'geo' | 'sepa';

export type QrDotStyle = 'square' | 'rounded' | 'dots' | 'diamond';
export type QrCornerStyle = 'square' | 'rounded' | 'dot';
export type QrEccLevel = 'L' | 'M' | 'Q' | 'H';

export interface QrStyleConfig {
  fgColor: string;
  bgColor: string;
  transparentBg: boolean;
  dotStyle: QrDotStyle;
  cornerStyle: QrCornerStyle;
  margin: number;
  ecc: QrEccLevel;
  logoMode: 'none' | 'qrsain' | 'custom';
  customLogoUrl: string | null;
  logoScale: number;
  frameEnabled: boolean;
  frameText: string;
  frameColor: string;
  frameTextColor: string;
}

export interface QrPreset {
  id: string;
  name: string;
  config: QrStyleConfig;
}

export interface WifiPayloadInput {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}

export interface EmailPayloadInput {
  to: string;
  subject: string;
  body: string;
}

export interface SmsPayloadInput {
  mode: 'sms' | 'tel';
  phone: string;
  message: string;
}

export interface VcardPayloadInput {
  firstName: string;
  lastName: string;
  org: string;
  phone: string;
  email: string;
  url: string;
}

export interface GeoPayloadInput {
  lat: string;
  lng: string;
}

export interface SepaPayloadInput {
  name: string;
  iban: string;
  bic: string;
  amount: string;
  reference: string;
}

export const QR_SAIN_LOGO_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#34D399"/><path d="M32 10L50 17.5V31.5C50 42.8 42.3 51.6 32 55C21.7 51.6 14 42.8 14 31.5V17.5L32 10Z" fill="#064E3B"/><rect x="23" y="23" width="7" height="7" rx="1.2" fill="#D1FAE5"/><rect x="34" y="23" width="7" height="7" rx="1.2" fill="#D1FAE5"/><rect x="23" y="34" width="7" height="7" rx="1.2" fill="#D1FAE5"/><rect x="35.5" y="35.5" width="4.5" height="4.5" rx="1" fill="#34D399"/></svg>`
  );

export const DEFAULT_QR_STYLE: QrStyleConfig = {
  fgColor: '#0F172A',
  bgColor: '#FFFFFF',
  transparentBg: false,
  dotStyle: 'square',
  cornerStyle: 'square',
  margin: 2,
  ecc: 'M',
  logoMode: 'none',
  customLogoUrl: null,
  logoScale: 0.22,
  frameEnabled: false,
  frameText: 'QR Sain',
  frameColor: '#0F172A',
  frameTextColor: '#FFFFFF',
};

export const BUILTIN_PRESETS: Array<{ id: string; key: 'classic' | 'emerald' | 'midnight' | 'ruby'; config: Partial<QrStyleConfig> }> = [
  {
    id: 'classic',
    key: 'classic',
    config: {
      fgColor: '#0F172A',
      bgColor: '#FFFFFF',
      transparentBg: false,
      dotStyle: 'square',
      cornerStyle: 'square',
      ecc: 'M',
      logoMode: 'none',
      frameEnabled: false,
    },
  },
  {
    id: 'emerald',
    key: 'emerald',
    config: {
      fgColor: '#064E3B',
      bgColor: '#FFFFFF',
      transparentBg: false,
      dotStyle: 'rounded',
      cornerStyle: 'rounded',
      ecc: 'H',
      logoMode: 'qrsain',
      logoScale: 0.22,
      frameEnabled: true,
      frameText: 'QR Sain',
      frameColor: '#064E3B',
      frameTextColor: '#D1FAE5',
    },
  },
  {
    id: 'midnight',
    key: 'midnight',
    config: {
      fgColor: '#34D399',
      bgColor: '#0B111A',
      transparentBg: false,
      dotStyle: 'dots',
      cornerStyle: 'dot',
      ecc: 'M',
      logoMode: 'none',
      frameEnabled: false,
    },
  },
  {
    id: 'ruby',
    key: 'ruby',
    config: {
      fgColor: '#9F1239',
      bgColor: '#FFF1F2',
      transparentBg: false,
      dotStyle: 'diamond',
      cornerStyle: 'rounded',
      ecc: 'M',
      logoMode: 'none',
      frameEnabled: false,
    },
  },
];

const RANDOM_PALETTES: Array<{ fg: string; bg: string }> = [
  { fg: '#0F172A', bg: '#FFFFFF' },
  { fg: '#064E3B', bg: '#ECFDF5' },
  { fg: '#1E3A8A', bg: '#EFF6FF' },
  { fg: '#581C87', bg: '#FAF5FF' },
  { fg: '#9F1239', bg: '#FFF1F2' },
  { fg: '#78350F', bg: '#FFFBEB' },
  { fg: '#34D399', bg: '#0B111A' },
  { fg: '#F8FAFC', bg: '#0F172A' },
];

export function createRandomStyleConfig(current: QrStyleConfig): QrStyleConfig {
  const palette = RANDOM_PALETTES[Math.floor(Math.random() * RANDOM_PALETTES.length)];
  const dots: QrDotStyle[] = ['square', 'rounded', 'dots', 'diamond'];
  const corners: QrCornerStyle[] = ['square', 'rounded', 'dot'];
  const dotStyle = dots[Math.floor(Math.random() * dots.length)];
  const cornerStyle = corners[Math.floor(Math.random() * corners.length)];
  return {
    ...current,
    fgColor: palette.fg,
    bgColor: palette.bg,
    transparentBg: false,
    dotStyle,
    cornerStyle,
    frameColor: palette.fg,
    frameTextColor: palette.bg,
  };
}

function escapeWifiField(val: string): string {
  return val.replace(/([\\;,:"])/g, '\\$1');
}

export function buildTemplatePayload(
  template: PayloadTemplate,
  textValue: string,
  wifi: WifiPayloadInput,
  email: EmailPayloadInput,
  sms: SmsPayloadInput,
  vcard: VcardPayloadInput,
  geo: GeoPayloadInput,
  sepa: SepaPayloadInput
): string {
  switch (template) {
    case 'text':
      return textValue.trim();
    case 'wifi': {
      const ssid = escapeWifiField(wifi.ssid.trim());
      if (!ssid) return '';
      const enc = wifi.encryption;
      const pass = enc === 'nopass' ? '' : escapeWifiField(wifi.password);
      const hidden = wifi.hidden ? 'H:true;' : '';
      return `WIFI:T:${enc};S:${ssid};P:${pass};${hidden};`;
    }
    case 'email': {
      const to = email.to.trim();
      if (!to) return '';
      const params = new URLSearchParams();
      if (email.subject.trim()) params.set('subject', email.subject.trim());
      if (email.body.trim()) params.set('body', email.body.trim());
      const query = params.toString();
      return query ? `mailto:${to}?${query}` : `mailto:${to}`;
    }
    case 'sms': {
      const phone = sms.phone.trim();
      if (!phone) return '';
      if (sms.mode === 'tel') return `tel:${phone}`;
      return sms.message.trim() ? `smsto:${phone}:${sms.message.trim()}` : `smsto:${phone}`;
    }
    case 'vcard': {
      const fn = `${vcard.firstName.trim()} ${vcard.lastName.trim()}`.trim();
      if (!fn && !vcard.phone.trim() && !vcard.email.trim()) return '';
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${vcard.lastName.trim()};${vcard.firstName.trim()};;;`,
        `FN:${fn || vcard.org.trim() || 'Contact'}`,
      ];
      if (vcard.org.trim()) lines.push(`ORG:${vcard.org.trim()}`);
      if (vcard.phone.trim()) lines.push(`TEL;TYPE=CELL:${vcard.phone.trim()}`);
      if (vcard.email.trim()) lines.push(`EMAIL:${vcard.email.trim()}`);
      if (vcard.url.trim()) lines.push(`URL:${vcard.url.trim()}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    case 'geo': {
      const lat = geo.lat.trim();
      const lng = geo.lng.trim();
      if (!lat || !lng) return '';
      return `geo:${lat},${lng}`;
    }
    case 'sepa': {
      const name = sepa.name.trim();
      const iban = sepa.iban.replace(/\s+/g, '').toUpperCase();
      if (!name || !iban) return '';
      const bic = sepa.bic.replace(/\s+/g, '').toUpperCase();
      const rawAmount = sepa.amount.trim().replace(',', '.');
      const numAmount = Number(rawAmount);
      const amountLine = rawAmount && Number.isFinite(numAmount) && numAmount > 0 ? `EUR${numAmount.toFixed(2)}` : '';
      return ['BCD', '002', '1', 'SCT', bic, name, iban, amountLine, '', sepa.reference.trim()].join('\n');
    }
  }
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const linear = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 21;
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export interface QrMatrixLike {
  size: number;
  get(row: number, col: number): number;
}

function isFinderArea(row: number, col: number, size: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= size - 7;
  const inBottomLeft = row >= size - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function getLogoCutoutBounds(size: number, style: QrStyleConfig): { start: number; end: number } | null {
  const hasLogo = style.logoMode === 'qrsain' || (style.logoMode === 'custom' && Boolean(style.customLogoUrl));
  if (!hasLogo) return null;
  const logoModules = Math.max(5, Math.round(size * style.logoScale));
  const padded = logoModules % 2 === size % 2 ? logoModules : logoModules + 1;
  const start = Math.floor((size - padded) / 2);
  return { start, end: start + padded };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildQrSvgString(matrix: QrMatrixLike, style: QrStyleConfig, pxSize = 512): string {
  const size = matrix.size;
  const margin = Math.max(0, Math.min(8, Math.round(style.margin)));
  const totalUnits = size + margin * 2;
  const frameUnits = style.frameEnabled && style.frameText.trim() ? Math.max(4.4, totalUnits * 0.16) : 0;
  const svgHeight = frameUnits > 0 ? Math.round((pxSize * (totalUnits + frameUnits)) / totalUnits) : pxSize;
  const cutout = getLogoCutoutBounds(size, style);

  const elements: string[] = [];

  if (frameUnits > 0) {
    elements.push(
      `<rect x="0" y="0" width="${totalUnits}" height="${(totalUnits + frameUnits).toFixed(2)}" rx="1.6" fill="${escapeXml(style.frameColor)}" />`
    );
    const pad = 0.65;
    if (!style.transparentBg) {
      elements.push(
        `<rect x="${pad}" y="${pad}" width="${(totalUnits - pad * 2).toFixed(2)}" height="${(totalUnits - pad * 2).toFixed(2)}" rx="1.1" fill="${escapeXml(style.bgColor)}" />`
      );
    }
  } else if (!style.transparentBg) {
    elements.push(`<rect x="0" y="0" width="${totalUnits}" height="${totalUnits}" fill="${escapeXml(style.bgColor)}" />`);
  }

  // Data modules (excluding finder areas & center logo cutout)
  const paths: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!matrix.get(r, c)) continue;
      if (isFinderArea(r, c, size)) continue;
      if (cutout && r >= cutout.start && r < cutout.end && c >= cutout.start && c < cutout.end) continue;

      const x = margin + c;
      const y = margin + r;

      if (style.dotStyle === 'dots') {
        paths.push(
          `<circle cx="${(x + 0.5).toFixed(2)}" cy="${(y + 0.5).toFixed(2)}" r="0.43" fill="${escapeXml(style.fgColor)}" />`
        );
      } else if (style.dotStyle === 'rounded') {
        paths.push(
          `<rect x="${(x + 0.06).toFixed(2)}" y="${(y + 0.06).toFixed(2)}" width="0.88" height="0.88" rx="0.28" fill="${escapeXml(style.fgColor)}" />`
        );
      } else if (style.dotStyle === 'diamond') {
        paths.push(
          `<polygon points="${(x + 0.5).toFixed(2)},${(y + 0.04).toFixed(2)} ${(x + 0.96).toFixed(2)},${(y + 0.5).toFixed(2)} ${(x + 0.5).toFixed(2)},${(y + 0.96).toFixed(2)} ${(x + 0.04).toFixed(2)},${(y + 0.5).toFixed(2)}" fill="${escapeXml(style.fgColor)}" />`
        );
      } else {
        paths.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${escapeXml(style.fgColor)}" />`);
      }
    }
  }
  elements.push(...paths);

  // Finder eye patterns (Top-Left, Top-Right, Bottom-Left)
  const eyeOrigins: Array<[number, number]> = [
    [margin, margin],
    [margin + size - 7, margin],
    [margin, margin + size - 7],
  ];

  for (const [ex, ey] of eyeOrigins) {
    if (style.cornerStyle === 'dot') {
      elements.push(
        `<circle cx="${(ex + 3.5).toFixed(2)}" cy="${(ey + 3.5).toFixed(2)}" r="3" fill="none" stroke="${escapeXml(style.fgColor)}" stroke-width="1" />`
      );
      elements.push(
        `<circle cx="${(ex + 3.5).toFixed(2)}" cy="${(ey + 3.5).toFixed(2)}" r="1.5" fill="${escapeXml(style.fgColor)}" />`
      );
    } else if (style.cornerStyle === 'rounded') {
      elements.push(
        `<rect x="${(ex + 0.5).toFixed(2)}" y="${(ey + 0.5).toFixed(2)}" width="6" height="6" rx="1.6" fill="none" stroke="${escapeXml(style.fgColor)}" stroke-width="1" />`
      );
      elements.push(
        `<rect x="${(ex + 2).toFixed(2)}" y="${(ey + 2).toFixed(2)}" width="3" height="3" rx="0.9" fill="${escapeXml(style.fgColor)}" />`
      );
    } else {
      elements.push(
        `<rect x="${(ex + 0.5).toFixed(2)}" y="${(ey + 0.5).toFixed(2)}" width="6" height="6" fill="none" stroke="${escapeXml(style.fgColor)}" stroke-width="1" />`
      );
      elements.push(`<rect x="${ex + 2}" y="${ey + 2}" width="3" height="3" fill="${escapeXml(style.fgColor)}" />`);
    }
  }

  // Center Logo
  const logoSrc =
    style.logoMode === 'qrsain'
      ? QR_SAIN_LOGO_DATA_URI
      : style.logoMode === 'custom' && style.customLogoUrl
        ? style.customLogoUrl
        : null;

  if (logoSrc && cutout) {
    const lx = margin + cutout.start;
    const ly = margin + cutout.start;
    const lw = cutout.end - cutout.start;
    const bgFill = style.transparentBg ? '#FFFFFF' : style.bgColor;
    elements.push(
      `<rect x="${(lx + 0.2).toFixed(2)}" y="${(ly + 0.2).toFixed(2)}" width="${(lw - 0.4).toFixed(2)}" height="${(lw - 0.4).toFixed(2)}" rx="0.9" fill="${escapeXml(bgFill)}" />`
    );
    const inset = 0.55;
    elements.push(
      `<image href="${escapeXml(logoSrc)}" x="${(lx + inset).toFixed(2)}" y="${(ly + inset).toFixed(2)}" width="${Math.max(1, lw - inset * 2).toFixed(2)}" height="${Math.max(1, lw - inset * 2).toFixed(2)}" preserveAspectRatio="xMidYMid meet" />`
    );
  }

  // Frame text label
  if (frameUnits > 0) {
    const textY = totalUnits + frameUnits * 0.56;
    const fontSize = Math.min(2.6, Math.max(1.6, frameUnits * 0.46));
    elements.push(
      `<text x="${(totalUnits / 2).toFixed(2)}" y="${textY.toFixed(2)}" text-anchor="middle" dominant-baseline="middle" fill="${escapeXml(style.frameTextColor)}" font-family="system-ui, -apple-system, sans-serif" font-weight="700" font-size="${fontSize.toFixed(2)}">${escapeXml(style.frameText.trim())}</text>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${svgHeight}" viewBox="0 0 ${totalUnits} ${(totalUnits + frameUnits).toFixed(2)}" shape-rendering="geometricPrecision">${elements.join('')}</svg>`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderQrToCanvas(
  matrix: QrMatrixLike,
  style: QrStyleConfig,
  pxSize = 1024,
  forceOpaqueBg = false
): Promise<HTMLCanvasElement> {
  const size = matrix.size;
  const margin = Math.max(0, Math.min(8, Math.round(style.margin)));
  const totalUnits = size + margin * 2;
  const frameUnits = style.frameEnabled && style.frameText.trim() ? Math.max(4.4, totalUnits * 0.16) : 0;
  const unitPx = pxSize / totalUnits;
  const canvasHeight = Math.round((totalUnits + frameUnits) * unitPx);

  const canvas = document.createElement('canvas');
  canvas.width = pxSize;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cutout = getLogoCutoutBounds(size, style);
  const opaqueBg = style.transparentBg && forceOpaqueBg ? '#FFFFFF' : style.bgColor;

  if (frameUnits > 0) {
    ctx.fillStyle = style.frameColor;
    drawRoundedRect(ctx, 0, 0, pxSize, canvasHeight, 1.6 * unitPx);
    ctx.fill();

    const pad = 0.65 * unitPx;
    if (!style.transparentBg || forceOpaqueBg) {
      ctx.fillStyle = opaqueBg;
      drawRoundedRect(ctx, pad, pad, pxSize - pad * 2, totalUnits * unitPx - pad * 2, 1.1 * unitPx);
      ctx.fill();
    } else {
      ctx.clearRect(pad, pad, pxSize - pad * 2, totalUnits * unitPx - pad * 2);
    }
  } else if (!style.transparentBg || forceOpaqueBg) {
    ctx.fillStyle = opaqueBg;
    ctx.fillRect(0, 0, pxSize, canvasHeight);
  }

  ctx.fillStyle = style.fgColor;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!matrix.get(r, c)) continue;
      if (isFinderArea(r, c, size)) continue;
      if (cutout && r >= cutout.start && r < cutout.end && c >= cutout.start && c < cutout.end) continue;

      const x = (margin + c) * unitPx;
      const y = (margin + r) * unitPx;

      if (style.dotStyle === 'dots') {
        ctx.beginPath();
        ctx.arc(x + unitPx * 0.5, y + unitPx * 0.5, unitPx * 0.43, 0, Math.PI * 2);
        ctx.fill();
      } else if (style.dotStyle === 'rounded') {
        drawRoundedRect(ctx, x + unitPx * 0.06, y + unitPx * 0.06, unitPx * 0.88, unitPx * 0.88, unitPx * 0.28);
        ctx.fill();
      } else if (style.dotStyle === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(x + unitPx * 0.5, y + unitPx * 0.04);
        ctx.lineTo(x + unitPx * 0.96, y + unitPx * 0.5);
        ctx.lineTo(x + unitPx * 0.5, y + unitPx * 0.96);
        ctx.lineTo(x + unitPx * 0.04, y + unitPx * 0.5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(x, y, unitPx + 0.4, unitPx + 0.4);
      }
    }
  }

  const eyeOrigins: Array<[number, number]> = [
    [margin, margin],
    [margin + size - 7, margin],
    [margin, margin + size - 7],
  ];

  ctx.strokeStyle = style.fgColor;
  ctx.fillStyle = style.fgColor;
  ctx.lineWidth = unitPx;

  for (const [ex, ey] of eyeOrigins) {
    const cx = (ex + 3.5) * unitPx;
    const cy = (ey + 3.5) * unitPx;

    if (style.cornerStyle === 'dot') {
      ctx.beginPath();
      ctx.arc(cx, cy, 3 * unitPx, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 1.5 * unitPx, 0, Math.PI * 2);
      ctx.fill();
    } else if (style.cornerStyle === 'rounded') {
      drawRoundedRect(ctx, (ex + 0.5) * unitPx, (ey + 0.5) * unitPx, 6 * unitPx, 6 * unitPx, 1.6 * unitPx);
      ctx.stroke();

      drawRoundedRect(ctx, (ex + 2) * unitPx, (ey + 2) * unitPx, 3 * unitPx, 3 * unitPx, 0.9 * unitPx);
      ctx.fill();
    } else {
      ctx.strokeRect((ex + 0.5) * unitPx, (ey + 0.5) * unitPx, 6 * unitPx, 6 * unitPx);
      ctx.fillRect((ex + 2) * unitPx, (ey + 2) * unitPx, 3 * unitPx, 3 * unitPx);
    }
  }

  const logoSrc =
    style.logoMode === 'qrsain'
      ? QR_SAIN_LOGO_DATA_URI
      : style.logoMode === 'custom' && style.customLogoUrl
        ? style.customLogoUrl
        : null;

  if (logoSrc && cutout) {
    const img = await loadImage(logoSrc);
    if (img) {
      const lx = (margin + cutout.start) * unitPx;
      const ly = (margin + cutout.start) * unitPx;
      const lw = (cutout.end - cutout.start) * unitPx;
      ctx.fillStyle = style.transparentBg && !forceOpaqueBg ? '#FFFFFF' : opaqueBg;
      drawRoundedRect(ctx, lx + 0.2 * unitPx, ly + 0.2 * unitPx, lw - 0.4 * unitPx, lw - 0.4 * unitPx, 0.9 * unitPx);
      ctx.fill();

      const inset = 0.55 * unitPx;
      const box = Math.max(8, lw - inset * 2);
      const ratio = Math.min(box / img.naturalWidth, box / img.naturalHeight);
      const dw = img.naturalWidth * ratio;
      const dh = img.naturalHeight * ratio;
      ctx.drawImage(img, lx + inset + (box - dw) / 2, ly + inset + (box - dh) / 2, dw, dh);
    }
  }

  if (frameUnits > 0) {
    const textY = (totalUnits + frameUnits * 0.55) * unitPx;
    const fontPx = Math.min(2.6 * unitPx, Math.max(1.6 * unitPx, frameUnits * 0.46 * unitPx));
    ctx.fillStyle = style.frameTextColor;
    ctx.font = `700 ${Math.round(fontPx)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.frameText.trim(), pxSize / 2, textY, pxSize - 2 * unitPx);
  }

  return canvas;
}

export function buildQrAscii(matrix: QrMatrixLike): string {
  const size = matrix.size;
  const pad = 1;
  const total = size + pad * 2;
  const get = (r: number, c: number) => {
    const mr = r - pad;
    const mc = c - pad;
    if (mr < 0 || mc < 0 || mr >= size || mc >= size) return false;
    return Boolean(matrix.get(mr, mc));
  };

  const lines: string[] = [];
  for (let r = 0; r < total; r += 2) {
    let rowStr = '';
    for (let c = 0; c < total; c++) {
      const top = get(r, c);
      const bottom = r + 1 < total ? get(r + 1, c) : false;
      if (top && bottom) rowStr += '█';
      else if (top && !bottom) rowStr += '▀';
      else if (!top && bottom) rowStr += '▄';
      else rowStr += ' ';
    }
    lines.push(rowStr);
  }
  return lines.join('\n');
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildClientZip(entries: Array<{ name: string; data: Uint8Array }>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);

    localParts.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    centralParts.push(central);
    offset += local.length + data.length;
  }

  let centralSize = 0;
  for (const cp of centralParts) centralSize += cp.length;

  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...localParts, ...centralParts, end] as BlobPart[], { type: 'application/zip' });
}

const PRESETS_KEY = 'qrsain_qr_presets_v1';

export function loadCustomPresets(): QrPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is QrPreset =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          Boolean(item.config) &&
          typeof item.config === 'object'
      )
      .map((item) => ({
        id: item.id.slice(0, 48),
        name: item.name.slice(0, 32),
        config: {
          ...DEFAULT_QR_STYLE,
          ...item.config,
          customLogoUrl:
            typeof item.config.customLogoUrl === 'string' &&
            item.config.customLogoUrl.startsWith('data:image/')
              ? item.config.customLogoUrl
              : null,
        },
      }));
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: QrPreset[]): void {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets.slice(0, 12)));
  } catch {
    // Ignore storage quota errors
  }
}
