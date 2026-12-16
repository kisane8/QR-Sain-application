import dns from 'node:dns/promises';
import http from 'node:http';
import http2 from 'node:http2';
import https from 'node:https';
import net from 'node:net';
import crypto from 'node:crypto';
import type {
  AnalysisResult,
  PayloadKind,
  RedirectHop,
  SecurityCheck,
  VerdictLevel,
  WifiDetails,
} from '../src/types/analysis.ts';
import {
  ANALYZER_INTL_LOCALE,
  getAnalyzerLocale,
  type AnalyzerLang,
} from './analyzerLocales.ts';

export type { AnalyzerLang };

const SHORTENER_DOMAINS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'qrco.de',
  'me-qr.com',
  'qr.ae',
  'rb.gy',
  'cutt.ly',
  'shorturl.at',
  'tiny.cc',
  'lnkd.in',
  'goo.gl',
  'rebrand.ly',
  's.id',
  'clck.ru',
  'v.gd',
  'short.io',
  'bl.ink',
  'u.to',
]);

const RISKY_TLDS = new Set([
  'zip',
  'mov',
  'xyz',
  'top',
  'click',
  'cfd',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'work',
  'icu',
  'buzz',
  'loan',
  'rest',
  'quest',
  'sbs',
  'shop',
  'monster',
]);

const MULTI_PART_PUBLIC_SUFFIXES = new Set([
  'co.uk',
  'org.uk',
  'gov.uk',
  'ac.uk',
  'com.au',
  'net.au',
  'org.au',
  'gouv.fr',
  'asso.fr',
  'com.br',
  'co.jp',
  'ne.jp',
  'or.jp',
  'com.mx',
  'com.cn',
  'co.in',
  'co.za',
]);

interface BrandRule {
  name: string;
  keywords: string[];
  officialDomains: string[];
}

const PROTECTED_BRANDS: BrandRule[] = [
  { name: 'PayPal', keywords: ['paypal'], officialDomains: ['paypal.com', 'paypal.fr', 'paypal.me'] },
  { name: 'Ameli / Assurance Maladie', keywords: ['ameli', 'carte-vitale', 'cartevitale'], officialDomains: ['ameli.fr'] },
  { name: 'Impôts.gouv', keywords: ['impots', 'dgfip'], officialDomains: ['impots.gouv.fr', 'gouv.fr'] },
  { name: 'ANTAI / Amendes', keywords: ['antai', 'amendes'], officialDomains: ['antai.gouv.fr', 'amendes.gouv.fr'] },
  { name: 'FranceConnect', keywords: ['franceconnect'], officialDomains: ['franceconnect.gouv.fr'] },
  { name: 'CAF', keywords: ['caf-fr', 'allocations-familiales'], officialDomains: ['caf.fr'] },
  { name: 'La Poste', keywords: ['laposte'], officialDomains: ['laposte.fr', 'lapostemobile.fr'] },
  { name: 'Chronopost', keywords: ['chronopost'], officialDomains: ['chronopost.fr'] },
  { name: 'Colissimo', keywords: ['colissimo'], officialDomains: ['laposte.fr', 'colissimo.fr'] },
  { name: 'DHL', keywords: ['dhl'], officialDomains: ['dhl.com', 'dhl.fr'] },
  { name: 'UPS', keywords: ['ups-delivery', 'ups-colis'], officialDomains: ['ups.com'] },
  { name: 'FedEx', keywords: ['fedex'], officialDomains: ['fedex.com'] },
  { name: 'Doctolib', keywords: ['doctolib'], officialDomains: ['doctolib.fr', 'doctolib.com'] },
  { name: 'SNCF', keywords: ['sncf', 'oui-sncf'], officialDomains: ['sncf.com', 'sncf-connect.com'] },
  { name: 'Orange', keywords: ['orange-fr', 'espace-orange'], officialDomains: ['orange.fr', 'orange.com'] },
  { name: 'SFR', keywords: ['sfr-fr', 'espace-sfr'], officialDomains: ['sfr.fr'] },
  { name: 'Free', keywords: ['free-mobile', 'espace-free'], officialDomains: ['free.fr'] },
  { name: 'Bouygues', keywords: ['bouyguestelecom'], officialDomains: ['bouyguestelecom.fr'] },
  { name: 'BNP Paribas', keywords: ['bnpparibas', 'mabanque-bnp'], officialDomains: ['bnpparibas', 'mabanque.bnpparibas'] },
  { name: 'Société Générale', keywords: ['societegenerale', 'sg-particuliers'], officialDomains: ['societegenerale.fr', 'sg.fr'] },
  { name: 'Crédit Agricole', keywords: ['credit-agricole', 'creditagricole'], officialDomains: ['credit-agricole.fr'] },
  { name: 'BoursoBank', keywords: ['boursorama', 'boursobank'], officialDomains: ['boursobank.com', 'boursorama.com'] },
  { name: 'Revolut', keywords: ['revolut'], officialDomains: ['revolut.com'] },
  { name: 'Amazon', keywords: ['amazon'], officialDomains: ['amazon.fr', 'amazon.com', 'amzn.to'] },
  { name: 'Apple', keywords: ['apple-id', 'icloud', 'apple-support'], officialDomains: ['apple.com', 'icloud.com'] },
  { name: 'Microsoft', keywords: ['microsoft', 'office365', 'onedrive'], officialDomains: ['microsoft.com', 'live.com', 'office.com', 'onedrive.com'] },
  { name: 'Google', keywords: ['google-security', 'accounts-google'], officialDomains: ['google.com', 'google.fr', 'accounts.google.com', 'goo.gl'] },
  { name: 'Netflix', keywords: ['netflix'], officialDomains: ['netflix.com'] },
  { name: 'Binance', keywords: ['binance'], officialDomains: ['binance.com'] },
  { name: 'Coinbase', keywords: ['coinbase'], officialDomains: ['coinbase.com'] },
  {
    name: 'AT&T',
    keywords: ['att-rss', 'att-help', 'att-login', 'att-support', 'att-verify', 'att-billing', 'attbilling', 'attlogin'],
    officialDomains: ['att.com', 'att.net'],
  },
];

const PHISHING_KEYWORDS = [
  'login',
  'signin',
  'verify',
  'verification',
  'confirm',
  'remboursement',
  'amende',
  'infraction',
  'colis',
  'livraison',
  'douane',
  'suspend',
  'suspended',
  'security',
  'securite',
  'mise-a-jour',
  'update',
  'billing',
  'facture',
  'wallet',
  'auth',
  'unlock',
  'urgent',
  'vital',
];

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return 0;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function parseIpv6Words(ip: string): number[] | null {
  const withoutZone = ip.split('%')[0].toLowerCase();
  if (!net.isIPv6(withoutZone)) return null;

  let working = withoutZone;
  const lastColon = working.lastIndexOf(':');
  const tail = lastColon >= 0 ? working.slice(lastColon + 1) : '';
  if (tail.includes('.') && net.isIPv4(tail)) {
    const octets = tail.split('.').map((n) => Number.parseInt(n, 10));
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    working = `${working.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const parts = working.split('::');
  if (parts.length > 2) return null;

  const left = parts[0] ? parts[0].split(':').filter(Boolean) : [];
  const right = parts[1] ? parts[1].split(':').filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if (parts.length === 1 && missing !== 0) return null;
  if (parts.length === 2 && missing < 0) return null;

  const fullHex = [...left, ...Array(Math.max(0, missing)).fill('0'), ...right];
  if (fullHex.length !== 8) return null;

  const words = fullHex.map((h) => Number.parseInt(h, 16));
  if (words.some((w) => Number.isNaN(w) || w < 0 || w > 0xffff)) return null;
  return words;
}

function wordsToIpv4(hi: number, lo: number): string {
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const cleanIp = ip.split('%')[0].toLowerCase();
  if (net.isIPv4(cleanIp)) {
    const val = ipv4ToInt(cleanIp);
    const inRange = (start: string, end: string) =>
      val >= ipv4ToInt(start) && val <= ipv4ToInt(end);
    return (
      inRange('0.0.0.0', '0.255.255.255') ||
      inRange('10.0.0.0', '10.255.255.255') ||
      inRange('100.64.0.0', '100.127.255.255') ||
      inRange('127.0.0.0', '127.255.255.255') ||
      inRange('169.254.0.0', '169.254.255.255') ||
      inRange('172.16.0.0', '172.31.255.255') ||
      inRange('192.0.0.0', '192.0.0.255') ||
      inRange('192.0.2.0', '192.0.2.255') ||
      inRange('192.168.0.0', '192.168.255.255') ||
      inRange('198.18.0.0', '198.19.255.255') ||
      inRange('198.51.100.0', '198.51.100.255') ||
      inRange('203.0.113.0', '203.0.113.255') ||
      inRange('224.0.0.0', '255.255.255.255')
    );
  }

  const words = parseIpv6Words(cleanIp);
  if (words) {
    const allZeroPrefix6 =
      words[0] === 0 &&
      words[1] === 0 &&
      words[2] === 0 &&
      words[3] === 0 &&
      words[4] === 0 &&
      words[5] === 0;

    // :: (unspecified) & ::1 (loopback) & ::/96 IPv4-compatible
    if (allZeroPrefix6) {
      if (words[6] === 0 && (words[7] === 0 || words[7] === 1)) return true;
      return isPrivateOrReservedIp(wordsToIpv4(words[6], words[7]));
    }

    // ::ffff:0:0/96 (IPv4-mapped IPv6, covers both dotted-quad and hex-normalized forms like ::ffff:a9fe:a9fe)
    if (
      words[0] === 0 &&
      words[1] === 0 &&
      words[2] === 0 &&
      words[3] === 0 &&
      words[4] === 0 &&
      words[5] === 0xffff
    ) {
      return isPrivateOrReservedIp(wordsToIpv4(words[6], words[7]));
    }

    // 64:ff9b::/96 and 64:ff9b:1::/48 (NAT64)
    if (
      (words[0] === 0x0064 &&
        words[1] === 0xff9b &&
        words[2] === 0 &&
        words[3] === 0 &&
        words[4] === 0 &&
        words[5] === 0) ||
      (words[0] === 0x0064 && words[1] === 0xff9b && words[2] === 0x0001)
    ) {
      return isPrivateOrReservedIp(wordsToIpv4(words[6], words[7]));
    }

    // 2002::/16 (6to4)
    if (words[0] === 0x2002) {
      return isPrivateOrReservedIp(wordsToIpv4(words[1], words[2]));
    }

    // fe80::/10 (link-local), fec0::/10 (deprecated site-local), fc00::/7 (ULA), ff00::/8 (multicast)
    if ((words[0] & 0xffc0) === 0xfe80) return true;
    if ((words[0] & 0xffc0) === 0xfec0) return true;
    if ((words[0] & 0xfe00) === 0xfc00) return true;
    if ((words[0] & 0xff00) === 0xff00) return true;

    // 100::/64 (discard-only), 2001::/32 (Teredo), 2001:db8::/32 (documentation)
    if (words[0] === 0x0100 && words[1] === 0 && words[2] === 0 && words[3] === 0) return true;
    if (words[0] === 0x2001 && (words[1] === 0 || words[1] === 0x0db8)) return true;
  }

  return false;
}

interface ResolvedTargetAddress {
  address: string;
  family: 4 | 6;
}

async function assertPublicTarget(
  url: URL,
  lang: AnalyzerLang
): Promise<{
  safe: boolean;
  reason?: string;
  isNxDomain?: boolean;
  addresses?: ResolvedTargetAddress[];
}> {
  const msg = getAnalyzerLocale(lang);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return {
      safe: false,
      reason: msg.disallowedProtocol(url.protocol),
    };
  }

  const host = url.hostname.toLowerCase();
  if (
    !host ||
    host.includes('%') ||
    host === 'localhost' ||
    host === 'metadata' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return {
      safe: false,
      reason: msg.localHostBlocked,
    };
  }

  const ipLiteral = host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;
  const ipVer = net.isIP(ipLiteral);
  if (ipVer === 4 || ipVer === 6) {
    if (isPrivateOrReservedIp(ipLiteral)) {
      return {
        safe: false,
        reason: msg.privateIpDetected,
      };
    }
    return { safe: true, addresses: [{ address: ipLiteral, family: ipVer }] };
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length) {
      return {
        safe: false,
        isNxDomain: true,
        reason: msg.unableResolveDomain,
      };
    }
    const validated: ResolvedTargetAddress[] = [];
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return {
          safe: false,
          reason: msg.domainResolvesPrivateIp,
        };
      }
      if (rec.family === 4 || rec.family === 6) {
        validated.push({ address: rec.address, family: rec.family });
      }
    }
    if (validated.length === 0) {
      return {
        safe: false,
        isNxDomain: true,
        reason: msg.unableResolveDomain,
      };
    }
    return { safe: true, addresses: validated };
  } catch {
    return {
      safe: false,
      isNxDomain: true,
      reason: msg.nxdomainDetail,
    };
  }
}

function getRegistrableDomain(hostname: string): string {
  const clean = hostname.toLowerCase().replace(/\.$/, '');
  if (net.isIP(clean) !== 0) return clean;
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_PUBLIC_SUFFIXES.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

function normalizeLookalikes(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/3/g, 'e')
    .replace(/5/g, 's')
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function matchesOfficialDomain(host: string, officialDomains: string[]): boolean {
  const cleanHost = host.toLowerCase();
  return officialDomains.some((d) => cleanHost === d || cleanHost.endsWith(`.${d}`));
}

function probeSingleHopPinned(
  targetUrl: URL,
  method: 'HEAD' | 'GET',
  addresses: ResolvedTargetAddress[]
): Promise<{ status: number; location: string | null }> {
  return new Promise((resolve, reject) => {
    const mod = targetUrl.protocol === 'https:' ? https : http;
    const primary = addresses[0];
    const expectedHost = targetUrl.hostname.toLowerCase().replace(/^\[|\]$/g, '');

    const pinnedLookup: NonNullable<http.RequestOptions['lookup']> = (
      hostname,
      options,
      callback
    ) => {
      if (hostname.toLowerCase().replace(/^\[|\]$/g, '') !== expectedHost) {
        callback(new Error('Unexpected DNS lookup mismatch'), '', 4);
        return;
      }
      if (options && typeof options === 'object' && 'all' in options && options.all) {
        callback(null, addresses);
      } else {
        callback(null, primary.address, primary.family);
      }
    };

    const headers: Record<string, string> = {
      'User-Agent': 'QRSain-QR-Inspector/1.0',
    };
    if (method === 'GET') {
      headers.Range = 'bytes=0-0';
    }

    const req = mod.request(
      targetUrl,
      {
        method,
        headers,
        lookup: pinnedLookup,
        timeout: 3500,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const rawLocation = res.headers.location;
        const location = Array.isArray(rawLocation) ? (rawLocation[0] ?? null) : (rawLocation ?? null);
        // Never download response bodies when probing QR URLs
        res.destroy();
        resolve({ status, location });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Probe timeout'));
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.end();
  });
}

async function traceRedirectsSafely(
  initialUrl: URL,
  lang: AnalyzerLang
): Promise<{
  finalUrl: URL;
  hops: RedirectHop[];
  blockedReason?: string;
  isNxDomain?: boolean;
}> {
  const hops: RedirectHop[] = [];
  let current = initialUrl;

  for (let i = 0; i < 6; i++) {
    const check = await assertPublicTarget(current, lang);
    if (!check.safe || !check.addresses?.length) {
      return {
        finalUrl: current,
        hops,
        blockedReason: check.reason,
        isNxDomain: check.isNxDomain,
      };
    }

    try {
      let probe = await probeSingleHopPinned(current, 'HEAD', check.addresses);

      if (probe.status === 405 || probe.status === 501) {
        probe = await probeSingleHopPinned(current, 'GET', check.addresses);
      }

      hops.push({
        url: current.toString(),
        host: current.hostname,
        statusCode: probe.status,
      });

      if (probe.status >= 300 && probe.status < 400 && probe.location) {
        const nextUrl = new URL(probe.location, current);
        if (nextUrl.toString() === current.toString()) break;
        current = nextUrl;
        continue;
      }
      break;
    } catch {
      break;
    }
  }

  return { finalUrl: current, hops };
}

function buildDnsWireQuery(hostname: string): Buffer | null {
  const clean = hostname.trim().replace(/\.$/, '');
  if (!clean || clean.length > 253) return null;
  const labels = clean.split('.');
  const labelBuffers: Buffer[] = [];
  for (const label of labels) {
    const b = Buffer.from(label, 'ascii');
    if (b.length === 0 || b.length > 63) return null;
    labelBuffers.push(Buffer.from([b.length]), b);
  }
  const header = Buffer.from([0x12, 0x34, 0x01, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const footer = Buffer.from([0x00, 0x00, 0x01, 0x00, 0x01]);
  return Buffer.concat([header, ...labelBuffers, footer]);
}

function skipDnsWireName(buf: Buffer, startOffset: number): number {
  let offset = startOffset;
  let steps = 0;
  while (offset < buf.length && steps < 128) {
    const len = buf[offset];
    if (len === 0) return offset + 1;
    if ((len & 0xc0) === 0xc0) {
      return offset + 2 <= buf.length ? offset + 2 : buf.length;
    }
    offset += 1 + len;
    steps++;
  }
  return buf.length;
}

function parseDnsWireResponse(buf: Buffer): { rcode: number; ips: string[] } | null {
  if (buf.length < 12) return null;
  const rcode = buf[3] & 0x0f;
  const qdcount = buf.readUInt16BE(4);
  const ancount = buf.readUInt16BE(6);
  let offset = 12;

  for (let i = 0; i < qdcount && offset < buf.length; i++) {
    offset = skipDnsWireName(buf, offset);
    offset += 4;
  }

  const ips: string[] = [];
  for (let i = 0; i < ancount && offset + 10 <= buf.length; i++) {
    offset = skipDnsWireName(buf, offset);
    if (offset + 10 > buf.length) break;
    const rtype = buf.readUInt16BE(offset);
    const rdlen = buf.readUInt16BE(offset + 8);
    offset += 10;
    if (offset + rdlen > buf.length) break;
    if (rtype === 1 && rdlen === 4) {
      ips.push(`${buf[offset]}.${buf[offset + 1]}.${buf[offset + 2]}.${buf[offset + 3]}`);
    } else if (rtype === 28 && rdlen === 16) {
      const isZero = buf.subarray(offset, offset + 16).every((b) => b === 0);
      if (isZero) ips.push('::');
    }
    offset += rdlen;
  }
  return { rcode, ips };
}

function queryHttp2DnsWire(
  origin: string,
  pathPrefix: string,
  wireQuery: Buffer,
  timeoutMs = 2800
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const client = http2.connect(origin);
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        client.destroy();
        reject(new Error('DNS HTTP/2 timeout'));
      }
    }, timeoutMs);

    const finishError = (err: unknown) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        client.destroy();
        reject(err instanceof Error ? err : new Error('DNS HTTP/2 error'));
      }
    };

    client.on('error', finishError);
    const req = client.request({
      ':path': `${pathPrefix}?dns=${wireQuery.toString('base64url')}`,
      accept: 'application/dns-message',
    });

    let statusCode = 0;
    const chunks: Buffer[] = [];
    req.on('response', (headers) => {
      statusCode = Number(headers[':status'] ?? 0);
    });
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      clearTimeout(timer);
      client.close();
      if (settled) return;
      settled = true;
      if (statusCode >= 200 && statusCode < 300) {
        resolve(Buffer.concat(chunks));
      } else {
        reject(new Error(`DNS HTTP/2 status ${statusCode}`));
      }
    });
    req.on('error', finishError);
    req.end();
  });
}

async function queryFetchDnsWire(endpoint: string, wireQuery: Buffer, timeoutMs = 2800): Promise<Buffer> {
  const res = await fetch(`${endpoint}?dns=${wireQuery.toString('base64url')}`, {
    headers: { Accept: 'application/dns-message' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`DNS DoH status ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function checkSecurityDnsResolvers(
  hostname: string,
  lang: AnalyzerLang
): Promise<{
  checks: SecurityCheck[];
  scoreDelta: number;
  activeSources: string[];
}> {
  const msg = getAnalyzerLocale(lang);
  const start = Date.now();
  try {
    const encoded = encodeURIComponent(hostname);
    const wireQuery = buildDnsWireQuery(hostname);

    const [cfStdRes, googleStdRes, cfSecRes, q9Res, dns4euRes, controldRes] = await Promise.allSettled([
      fetch(`https://cloudflare-dns.com/dns-query?name=${encoded}&type=A`, {
        headers: { Accept: 'application/dns-json' },
        signal: AbortSignal.timeout(2800),
      }).then((r) => (r.ok ? r.json() : Promise.reject(new Error('CF std fail')))),
      fetch(`https://dns.google/resolve?name=${encoded}&type=A`, {
        headers: { Accept: 'application/dns-json' },
        signal: AbortSignal.timeout(2800),
      }).then((r) => (r.ok ? r.json() : Promise.reject(new Error('Google std fail')))),
      fetch(`https://security.cloudflare-dns.com/dns-query?name=${encoded}&type=A`, {
        headers: { Accept: 'application/dns-json' },
        signal: AbortSignal.timeout(2800),
      }).then((r) => (r.ok ? r.json() : Promise.reject(new Error('CF sec fail')))),
      fetch(`https://dns.quad9.net:5053/dns-query?name=${encoded}&type=A`, {
        headers: { Accept: 'application/dns-json' },
        signal: AbortSignal.timeout(2800),
      }).then((r) => (r.ok ? r.json() : Promise.reject(new Error('Quad9 fail')))),
      wireQuery
        ? queryHttp2DnsWire('https://protective.joindns4.eu', '/dns-query', wireQuery, 2800)
        : Promise.reject(new Error('Invalid wire host')),
      wireQuery
        ? queryFetchDnsWire('https://freedns.controld.com/p1', wireQuery, 2800)
        : Promise.reject(new Error('Invalid wire host')),
    ]);

    const latencyMs = Date.now() - start;
    const stdIps = new Set<string>();
    for (const stdRes of [cfStdRes, googleStdRes]) {
      if (stdRes.status === 'fulfilled') {
        const data = stdRes.value as { Answer?: Array<{ data?: string }> };
        for (const ans of data?.Answer ?? []) {
          if (ans.data && ans.data !== '0.0.0.0' && ans.data !== '::') {
            stdIps.add(ans.data);
          }
        }
      }
    }
    const stdHasIp = stdIps.size > 0;

    const checks: SecurityCheck[] = [];
    const activeSources: string[] = [];
    let scoreDelta = 0;

    // 1. Cloudflare Security DNS (1.1.1.2)
    if (cfSecRes.status === 'fulfilled') {
      const secData = cfSecRes.value as {
        Status?: number;
        Answer?: Array<{ data?: string }>;
        Comment?: string[];
      };
      const blockedByZero = secData.Answer?.some((a) => a.data === '0.0.0.0' || a.data === '::');
      const blockedByComment = JSON.stringify(secData.Comment ?? []).toLowerCase().includes('block');
      const blockedNx = stdHasIp && secData.Status === 3;
      const blocked = Boolean(blockedByZero || blockedByComment || blockedNx);
      const sourceName = 'Cloudflare Security DNS (1.1.1.2)';
      activeSources.push(sourceName);
      if (blocked) scoreDelta += 65;
      checks.push({
        id: 'cloudflare-sec-dns',
        source: sourceName,
        category: 'dns',
        status: blocked ? 'fail' : 'pass',
        title: blocked ? msg.cfBlockedTitle : msg.cfPassTitle,
        detail: blocked ? msg.cfBlockedDetail(hostname) : msg.cfPassDetail(hostname),
        latencyMs,
      });
    }

    // 2. Quad9 Threat DNS (9.9.9.9)
    if (q9Res.status === 'fulfilled') {
      const q9Data = q9Res.value as { Status?: number; Answer?: Array<{ data?: string }> };
      const q9HasIp = Boolean(q9Data.Answer?.some((a) => a.data && a.data !== '0.0.0.0'));
      const blocked = Boolean(stdHasIp && (q9Data.Status === 3 || !q9HasIp));
      const sourceName = 'Quad9 Threat DNS (9.9.9.9)';
      activeSources.push(sourceName);
      if (blocked) scoreDelta += 55;
      checks.push({
        id: 'quad9-dns',
        source: sourceName,
        category: 'dns',
        status: blocked ? 'fail' : 'pass',
        title: blocked ? msg.q9BlockedTitle : msg.q9PassTitle,
        detail: blocked ? msg.q9BlockedDetail(hostname) : msg.q9PassDetail(hostname),
        latencyMs,
      });
    }

    // 3. DNS4EU Protective (EU)
    if (dns4euRes.status === 'fulfilled') {
      const parsed = parseDnsWireResponse(dns4euRes.value);
      if (parsed) {
        const hasZero = parsed.ips.some((ip) => ip === '0.0.0.0' || ip === '::');
        const hasSinkhole = parsed.ips.includes('51.15.69.11') && !stdIps.has('51.15.69.11');
        const hasValidIp = parsed.ips.some((ip) => ip !== '0.0.0.0' && ip !== '::' && ip !== '51.15.69.11');
        const blocked = hasZero || hasSinkhole || (stdHasIp && (parsed.rcode === 3 || !hasValidIp));
        const sourceName = 'DNS4EU Protective (EU)';
        activeSources.push(sourceName);
        if (blocked) scoreDelta += 60;
        checks.push({
          id: 'dns4eu-dns',
          source: sourceName,
          category: 'dns',
          status: blocked ? 'fail' : 'pass',
          title: blocked
            ? msg.q9BlockedTitle.replace(/Quad9/g, 'DNS4EU')
            : msg.q9PassTitle.replace(/Quad9/g, 'DNS4EU'),
          detail: blocked
            ? msg.q9BlockedDetail(hostname).replace(/Quad9/g, 'DNS4EU')
            : msg.q9PassDetail(hostname).replace(/Quad9/g, 'DNS4EU'),
          latencyMs,
        });
      }
    }

    // 4. Control D Malware DNS (p1)
    if (controldRes.status === 'fulfilled') {
      const parsed = parseDnsWireResponse(controldRes.value);
      if (parsed) {
        const hasZero = parsed.ips.some((ip) => ip === '0.0.0.0' || ip === '::');
        const hasValidIp = parsed.ips.some((ip) => ip !== '0.0.0.0' && ip !== '::');
        const blocked = hasZero || (stdHasIp && (parsed.rcode === 3 || !hasValidIp));
        const sourceName = 'Control D Malware DNS';
        activeSources.push(sourceName);
        if (blocked) scoreDelta += 55;
        checks.push({
          id: 'controld-dns',
          source: sourceName,
          category: 'dns',
          status: blocked ? 'fail' : 'pass',
          title: blocked
            ? msg.q9BlockedTitle.replace(/Quad9/g, 'Control D')
            : msg.q9PassTitle.replace(/Quad9/g, 'Control D'),
          detail: blocked
            ? msg.q9BlockedDetail(hostname).replace(/Quad9/g, 'Control D')
            : msg.q9PassDetail(hostname).replace(/Quad9/g, 'Control D'),
          latencyMs,
        });
      }
    }

    return { checks, scoreDelta, activeSources };
  } catch {
    return { checks: [], scoreDelta: 0, activeSources: [] };
  }
}

async function checkUrlhaus(
  targetUrl: string,
  hostname: string,
  lang: AnalyzerLang
): Promise<SecurityCheck> {
  const msg = getAnalyzerLocale(lang);
  const start = Date.now();
  try {
    const [urlRes, hostRes] = await Promise.allSettled([
      fetch('https://urlhaus-api.abuse.ch/v1/url/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ url: targetUrl }).toString(),
        signal: AbortSignal.timeout(3500),
      }).then((r) => r.json()),
      fetch('https://urlhaus-api.abuse.ch/v1/host/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ host: hostname }).toString(),
        signal: AbortSignal.timeout(3500),
      }).then((r) => r.json()),
    ]);

    const latencyMs = Date.now() - start;
    const urlData =
      urlRes.status === 'fulfilled'
        ? (urlRes.value as { query_status?: string; threat?: string; tags?: string[] })
        : null;
    const hostData =
      hostRes.status === 'fulfilled'
        ? (hostRes.value as { query_status?: string; url_count?: number })
        : null;

    if (urlData?.query_status === 'ok') {
      const tags = urlData.tags?.length ? ` (${urlData.tags.join(', ')})` : '';
      return {
        id: 'urlhaus',
        source: 'URLhaus (abuse.ch)',
        category: 'threat_feed',
        status: 'fail',
        title: msg.urlhausFailTitle,
        detail: msg.urlhausFailDetail(`${urlData.threat ?? msg.urlhausThreatFallback}${tags}`),
        latencyMs,
      };
    }

    if (hostData?.query_status === 'ok' && (hostData.url_count ?? 0) > 0) {
      return {
        id: 'urlhaus',
        source: 'URLhaus (abuse.ch)',
        category: 'threat_feed',
        status: 'warn',
        title: msg.urlhausWarnTitle(hostData.url_count ?? 0),
        detail: msg.urlhausWarnDetail(hostname),
        latencyMs,
      };
    }

    if (urlData || hostData) {
      return {
        id: 'urlhaus',
        source: 'URLhaus (abuse.ch)',
        category: 'threat_feed',
        status: 'pass',
        title: msg.urlhausPassTitle,
        detail: msg.urlhausPassDetail,
        latencyMs,
      };
    }

    return {
      id: 'urlhaus',
      source: 'URLhaus (abuse.ch)',
      category: 'threat_feed',
      status: 'unavailable',
      title: msg.urlhausUnavailTitle,
      detail: msg.urlhausUnavailDetail,
      latencyMs,
    };
  } catch {
    return {
      id: 'urlhaus',
      source: 'URLhaus (abuse.ch)',
      category: 'threat_feed',
      status: 'unavailable',
      title: msg.urlhausTimeoutTitle,
      detail: msg.urlhausTimeoutDetail,
      latencyMs: Date.now() - start,
    };
  }
}

let openPhishCache: { hosts: Set<string>; urls: Set<string>; expiresAt: number } | null = null;
let openPhishInflight: Promise<{ hosts: Set<string>; urls: Set<string> }> | null = null;

async function getOpenPhishFeed(): Promise<{ hosts: Set<string>; urls: Set<string> }> {
  const now = Date.now();
  if (openPhishCache && openPhishCache.expiresAt > now) {
    return { hosts: openPhishCache.hosts, urls: openPhishCache.urls };
  }
  if (openPhishInflight) return openPhishInflight;

  openPhishInflight = (async () => {
    try {
      const res = await fetch('https://openphish.com/feed.txt', {
        signal: AbortSignal.timeout(3000),
        headers: { 'User-Agent': 'QRSain/2.0 (OpenPhish Cache)' },
      });
      if (!res.ok) {
        return openPhishCache
          ? { hosts: openPhishCache.hosts, urls: openPhishCache.urls }
          : { hosts: new Set<string>(), urls: new Set<string>() };
      }
      const text = await res.text();
      const hosts = new Set<string>();
      const urls = new Set<string>();
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        urls.add(trimmed.toLowerCase());
        try {
          hosts.add(new URL(trimmed).hostname.toLowerCase());
        } catch {
          // Ignore malformed line
        }
      }
      if (hosts.size > 0) {
        openPhishCache = { hosts, urls, expiresAt: Date.now() + 15 * 60 * 1000 };
      }
      return { hosts, urls };
    } catch {
      return openPhishCache
        ? { hosts: openPhishCache.hosts, urls: openPhishCache.urls }
        : { hosts: new Set<string>(), urls: new Set<string>() };
    } finally {
      openPhishInflight = null;
    }
  })();

  return openPhishInflight;
}

async function checkPhishStats(
  hostname: string,
  targetUrl: string,
  lang: AnalyzerLang
): Promise<SecurityCheck> {
  const msg = getAnalyzerLocale(lang);
  const start = Date.now();
  const cleanHost = hostname.replace(/[^a-zA-Z0-9.-]/g, '').toLowerCase();
  try {
    const apiUrl = `https://phishstats.info:2096/api/phishing?_where=(url,like,~${encodeURIComponent(cleanHost)}~)&_size=5`;
    const [resOutcome, openPhish] = await Promise.all([
      fetch(apiUrl, {
        signal: AbortSignal.timeout(3500),
        headers: { Accept: 'application/json' },
      }).catch(() => null),
      getOpenPhishFeed().catch(() => ({ hosts: new Set<string>(), urls: new Set<string>() })),
    ]);
    const latencyMs = Date.now() - start;

    const lowerTarget = targetUrl.toLowerCase();
    const openPhishExact = openPhish.urls.has(lowerTarget);
    const openPhishHost = openPhish.hosts.has(cleanHost);
    if (openPhishExact || openPhishHost) {
      return {
        id: 'phishstats',
        source: 'OpenPhish · PhishStats Public Feed',
        category: 'threat_feed',
        status: 'fail',
        title: openPhishExact ? msg.phishStatsFailUrlTitle : msg.phishStatsFailDomainTitle(1),
        detail: msg.phishStatsFailDetail(cleanHost, msg.scoreHighWord),
        latencyMs,
      };
    }

    if (!resOutcome || !resOutcome.ok) {
      return {
        id: 'phishstats',
        source: 'PhishStats Public Feed',
        category: 'threat_feed',
        status: 'unavailable',
        title: msg.phishStatsUnavailTitle,
        detail: msg.phishStatsUnavailDetail(resOutcome?.status ?? 0),
        latencyMs,
      };
    }

    const items = (await resOutcome.json()) as Array<{ url?: string; score?: number; title?: string }>;
    if (Array.isArray(items) && items.length > 0) {
      const exact = items.find((item) => item.url && targetUrl.startsWith(item.url));
      return {
        id: 'phishstats',
        source: 'PhishStats Public Feed',
        category: 'threat_feed',
        status: 'fail',
        title: exact ? msg.phishStatsFailUrlTitle : msg.phishStatsFailDomainTitle(items.length),
        detail: msg.phishStatsFailDetail(
          cleanHost,
          String(items[0]?.score ?? msg.scoreHighWord)
        ),
        latencyMs,
      };
    }

    return {
      id: 'phishstats',
      source: 'PhishStats Public Feed · OpenPhish',
      category: 'threat_feed',
      status: 'pass',
      title: msg.phishStatsPassTitle,
      detail: msg.phishStatsPassDetail(cleanHost),
      latencyMs,
    };
  } catch {
    return {
      id: 'phishstats',
      source: 'PhishStats Public Feed',
      category: 'threat_feed',
      status: 'unavailable',
      title: msg.phishStatsTimeoutTitle,
      detail: msg.phishStatsTimeoutDetail,
      latencyMs: Date.now() - start,
    };
  }
}

const STATIC_RDAP_SERVERS: Record<string, string> = {
  com: 'https://rdap.verisign.com/com/v1/',
  net: 'https://rdap.verisign.com/net/v1/',
  org: 'https://rdap.publicinterestregistry.org/rdap/',
  fr: 'https://rdap.nic.fr/',
  re: 'https://rdap.nic.fr/',
  yt: 'https://rdap.nic.fr/',
  pm: 'https://rdap.nic.fr/',
  wf: 'https://rdap.nic.fr/',
  tf: 'https://rdap.nic.fr/',
  xyz: 'https://rdap.centralnic.com/xyz/',
  shop: 'https://rdap.gmoregistry.net/rdap/',
  app: 'https://pubapi.registry.google/rdap/',
  dev: 'https://pubapi.registry.google/rdap/',
  page: 'https://pubapi.registry.google/rdap/',
  ai: 'https://rdap.identitydigital.services/rdap/',
  info: 'https://rdap.identitydigital.services/rdap/',
  me: 'https://rdap.identitydigital.services/rdap/',
  uk: 'https://rdap.nominet.uk/uk/',
  nl: 'https://rdap.sidn.nl/',
  ca: 'https://rdap.ca.fury.ca/rdap/',
  au: 'https://rdap.auda.org.au/',
  br: 'https://rdap.registro.br/',
  jp: 'https://rdap.jprs.jp/rdap/',
};

let rdapBootstrapCache: { map: Map<string, string[]>; expiresAt: number } | null = null;
let rdapBootstrapInflight: Promise<Map<string, string[]>> | null = null;

async function getRdapBootstrapMap(): Promise<Map<string, string[]>> {
  const now = Date.now();
  if (rdapBootstrapCache && rdapBootstrapCache.expiresAt > now) {
    return rdapBootstrapCache.map;
  }
  if (rdapBootstrapInflight) {
    return rdapBootstrapInflight;
  }

  rdapBootstrapInflight = (async () => {
    try {
      const res = await fetch('https://data.iana.org/rdap/dns.json', {
        signal: AbortSignal.timeout(4000),
        headers: { Accept: 'application/json', 'User-Agent': 'QRSain/2.0 (RDAP Bootstrap)' },
      });
      if (!res.ok) {
        return rdapBootstrapCache?.map ?? new Map<string, string[]>();
      }
      const json = (await res.json()) as { services?: Array<[string[], string[]]> };
      const map = new Map<string, string[]>();
      for (const entry of json.services ?? []) {
        const [tlds, urls] = entry;
        if (!Array.isArray(tlds) || !Array.isArray(urls)) continue;
        const sortedUrls = [
          ...urls.filter((u) => typeof u === 'string' && u.startsWith('https://')),
          ...urls.filter((u) => typeof u === 'string' && u.startsWith('http://')),
        ];
        if (sortedUrls.length === 0) continue;
        for (const tld of tlds) {
          map.set(tld.toLowerCase(), sortedUrls);
        }
      }
      if (map.size > 0) {
        rdapBootstrapCache = { map, expiresAt: Date.now() + 24 * 60 * 60 * 1000 };
      }
      return map;
    } catch {
      return rdapBootstrapCache?.map ?? new Map<string, string[]>();
    } finally {
      rdapBootstrapInflight = null;
    }
  })();

  return rdapBootstrapInflight;
}

interface RdapJsonPayload {
  events?: Array<{ eventAction?: string; eventDate?: string }>;
  entities?: Array<{
    roles?: string[];
    vcardArray?: unknown[];
    entities?: Array<{ roles?: string[]; vcardArray?: unknown[] }>;
  }>;
  links?: Array<{ rel?: string; href?: string; type?: string }>;
}

function extractRegistrarName(data: RdapJsonPayload): string | null {
  const findInEntities = (entities: RdapJsonPayload['entities']): string | null => {
    if (!entities) return null;
    for (const ent of entities) {
      if (ent.roles?.some((r) => r.toLowerCase() === 'registrar')) {
        if (Array.isArray(ent.vcardArray) && Array.isArray(ent.vcardArray[1])) {
          const fnProp = (ent.vcardArray[1] as Array<unknown[]>).find((p) => p[0] === 'fn');
          if (fnProp && typeof fnProp[3] === 'string' && fnProp[3].trim()) {
            return fnProp[3].trim();
          }
        }
      }
      if (ent.entities) {
        const nested = findInEntities(ent.entities);
        if (nested) return nested;
      }
    }
    return null;
  };
  return findInEntities(data.entities);
}

function findRegistrationDate(data: RdapJsonPayload): string | undefined {
  return data.events?.find((e) => {
    const action = e.eventAction?.trim().toLowerCase();
    return action === 'registration' || action === 'registered';
  })?.eventDate;
}

async function fetchRdapJson(
  url: string,
  lang: AnalyzerLang,
  timeoutMs = 4200
): Promise<{ status: number; data: RdapJsonPayload | null }> {
  let currentUrl = new URL(url);
  for (let hop = 0; hop < 3; hop++) {
    const safety = await assertPublicTarget(currentUrl, lang);
    if (!safety.safe) {
      return { status: 403, data: null };
    }
    const res = await fetch(currentUrl.toString(), {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: 'application/rdap+json, application/json',
        'User-Agent': 'QRSain/2.0 (RDAP Security Lookup)',
      },
    });
    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel().catch(() => {});
      const nextUrl = new URL(location, currentUrl);
      if (nextUrl.protocol !== 'https:' && nextUrl.protocol !== 'http:') {
        return { status: 403, data: null };
      }
      currentUrl = nextUrl;
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return { status: res.status, data: null };
    }
    const data = (await res.json().catch(() => null)) as RdapJsonPayload | null;
    return { status: res.status, data };
  }
  return { status: 404, data: null };
}

async function checkRdapDomainAge(
  registrableDomain: string,
  lang: AnalyzerLang
): Promise<{
  check: SecurityCheck;
  domainAgeDays: number | null;
  domainCreatedAt: string | null;
  registrar: string | null;
}> {
  const msg = getAnalyzerLocale(lang);
  const start = Date.now();
  const sourceLabel = msg.rdapSourceLabel;

  if (net.isIP(registrableDomain) !== 0) {
    return {
      check: {
        id: 'rdap',
        source: sourceLabel,
        category: 'domain',
        status: 'warn',
        title: msg.rdapIpTitle,
        detail: msg.rdapIpDetail,
        latencyMs: 0,
      },
      domainAgeDays: null,
      domainCreatedAt: null,
      registrar: null,
    };
  }

  try {
    const tld = registrableDomain.split('.').pop()?.toLowerCase() ?? '';
    const bootstrapMap = await getRdapBootstrapMap();
    const candidates: string[] = [];
    const ianaUrls = bootstrapMap.get(tld) ?? [];
    for (const u of ianaUrls) {
      if (!candidates.includes(u)) candidates.push(u);
    }
    const staticBase = STATIC_RDAP_SERVERS[tld];
    if (staticBase && !candidates.includes(staticBase)) {
      candidates.push(staticBase);
    }
    // Keep rdap.org only as last resort fallback if authoritative endpoints fail or TLD is unlisted
    candidates.push('https://rdap.org/');

    let data: RdapJsonPayload | null = null;
    let notFoundConfirmed = false;

    for (const base of candidates) {
      const normalizedBase = base.endsWith('/') ? base : `${base}/`;
      const targetUrl = `${normalizedBase}domain/${encodeURIComponent(registrableDomain)}`;
      const isFallbackAggregator = normalizedBase.startsWith('https://rdap.org/');
      try {
        const res = await fetchRdapJson(targetUrl, lang);
        if (res.status === 200 && res.data) {
          data = res.data;
          break;
        }
        if (res.status === 404 && !isFallbackAggregator) {
          notFoundConfirmed = true;
          break;
        }
      } catch {
        // Try next candidate RDAP server
      }
    }

    const latencyMs = Date.now() - start;

    if (notFoundConfirmed) {
      return {
        check: {
          id: 'rdap',
          source: sourceLabel,
          category: 'domain',
          status: 'warn',
          title: msg.rdapUnregisteredTitle,
          detail: msg.rdapUnregisteredDetail(tld, registrableDomain),
          latencyMs,
        },
        domainAgeDays: null,
        domainCreatedAt: null,
        registrar: null,
      };
    }

    if (!data) {
      return {
        check: {
          id: 'rdap',
          source: sourceLabel,
          category: 'domain',
          status: 'unavailable',
          title: msg.rdapUnavailableTitle,
          detail: msg.rdapUnavailableDetail(registrableDomain),
          latencyMs,
        },
        domainAgeDays: null,
        domainCreatedAt: null,
        registrar: null,
      };
    }

    let registrar = extractRegistrarName(data);
    let regDateStr = findRegistrationDate(data);

    // Thin registries may omit creation date and link to registrar RDAP via rel="related"
    if (!regDateStr && Array.isArray(data.links)) {
      const relatedLink = data.links.find(
        (l) =>
          l.rel === 'related' &&
          typeof l.href === 'string' &&
          l.href.startsWith('https://') &&
          (!l.type || l.type.includes('rdap'))
      );
      if (relatedLink?.href) {
        try {
          const relRes = await fetchRdapJson(relatedLink.href, lang, 2600);
          if (relRes.data) {
            regDateStr = findRegistrationDate(relRes.data) ?? regDateStr;
            registrar = registrar ?? extractRegistrarName(relRes.data);
          }
        } catch {
          // Ignore optional registrar hop error
        }
      }
    }

    const totalLatency = Date.now() - start;

    if (!regDateStr) {
      return {
        check: {
          id: 'rdap',
          source: sourceLabel,
          category: 'domain',
          status: 'unavailable',
          title: msg.rdapMissingDateTitle,
          detail: msg.rdapMissingDateDetail(registrableDomain),
          latencyMs: totalLatency,
        },
        domainAgeDays: null,
        domainCreatedAt: null,
        registrar,
      };
    }

    const createdMs = Date.parse(regDateStr);
    if (Number.isNaN(createdMs)) {
      return {
        check: {
          id: 'rdap',
          source: sourceLabel,
          category: 'domain',
          status: 'unavailable',
          title: msg.rdapBadDateTitle,
          detail: msg.rdapBadDateDetail,
          latencyMs: totalLatency,
        },
        domainAgeDays: null,
        domainCreatedAt: null,
        registrar,
      };
    }

    const ageDays = Math.max(0, Math.floor((Date.now() - createdMs) / 86_400_000));
    const createdIso = new Date(createdMs).toISOString();
    const formattedDate = new Date(createdMs).toLocaleDateString(ANALYZER_INTL_LOCALE[lang]);

    if (ageDays < 30) {
      return {
        check: {
          id: 'rdap',
          source: sourceLabel,
          category: 'domain',
          status: 'fail',
          title: msg.rdapBrandNewTitle(ageDays),
          detail: msg.rdapBrandNewDetail(formattedDate),
          latencyMs: totalLatency,
        },
        domainAgeDays: ageDays,
        domainCreatedAt: createdIso,
        registrar,
      };
    }

    if (ageDays < 180) {
      return {
        check: {
          id: 'rdap',
          source: sourceLabel,
          category: 'domain',
          status: 'warn',
          title: msg.rdapYoungTitle(ageDays),
          detail: msg.rdapYoungDetail(formattedDate, registrar),
          latencyMs: totalLatency,
        },
        domainAgeDays: ageDays,
        domainCreatedAt: createdIso,
        registrar,
      };
    }

    const years = Math.floor(ageDays / 365);
    const ageText = years >= 1 ? msg.rdapYearsWord(years) : msg.rdapDaysWord(ageDays);
    return {
      check: {
        id: 'rdap',
        source: sourceLabel,
        category: 'domain',
        status: 'pass',
        title: msg.rdapEstablishedTitle(ageText),
        detail: msg.rdapEstablishedDetail(formattedDate, registrar),
        latencyMs: totalLatency,
      },
      domainAgeDays: ageDays,
      domainCreatedAt: createdIso,
      registrar,
    };
  } catch {
    return {
      check: {
        id: 'rdap',
        source: sourceLabel,
        category: 'domain',
        status: 'unavailable',
        title: msg.rdapErrorTitle,
        detail: msg.rdapErrorDetail(registrableDomain),
        latencyMs: Date.now() - start,
      },
      domainAgeDays: null,
      domainCreatedAt: null,
      registrar: null,
    };
  }
}

function runHeuristicChecks(
  url: URL,
  wasShortened: boolean,
  lang: AnalyzerLang
): {
  checks: SecurityCheck[];
  scoreDelta: number;
} {
  const msg = getAnalyzerLocale(lang);
  const checks: SecurityCheck[] = [];
  let scoreDelta = 0;
  const localSource = msg.localAnalyzerSource;

  const host = url.hostname.toLowerCase();
  const fullLower = url.toString().toLowerCase();
  const registrable = getRegistrableDomain(host);
  const tld = registrable.split('.').pop() ?? '';

  if (url.protocol === 'http:') {
    scoreDelta += 16;
    checks.push({
      id: 'https-check',
      source: localSource,
      category: 'heuristic',
      status: 'warn',
      title: msg.httpWarnTitle,
      detail: msg.httpWarnDetail,
    });
  } else {
    checks.push({
      id: 'https-check',
      source: localSource,
      category: 'heuristic',
      status: 'pass',
      title: msg.httpsPassTitle,
      detail: msg.httpsPassDetail,
    });
  }

  if (url.username || url.password) {
    scoreDelta += 38;
    checks.push({
      id: 'userinfo-trick',
      source: localSource,
      category: 'heuristic',
      status: 'fail',
      title: msg.userinfoTitle,
      detail: msg.userinfoDetail,
    });
  }

  const ipHost = host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;
  if (net.isIP(ipHost) !== 0) {
    scoreDelta += 32;
    checks.push({
      id: 'ip-literal',
      source: localSource,
      category: 'heuristic',
      status: 'fail',
      title: msg.ipLiteralTitle,
      detail: msg.ipLiteralDetail(ipHost),
    });
  }

  if (host.includes('xn--') || /[^\x20-\x7e]/.test(url.hostname)) {
    scoreDelta += 30;
    checks.push({
      id: 'homograph',
      source: localSource,
      category: 'heuristic',
      status: 'fail',
      title: msg.homographTitle,
      detail: msg.homographDetail,
    });
  }

  const sld = registrable.split('.')[0] ?? '';
  const normalizedSld = normalizeLookalikes(sld);
  const impersonatedBrands: string[] = [];

  for (const brand of PROTECTED_BRANDS) {
    if (matchesOfficialDomain(host, brand.officialDomains)) {
      continue;
    }
    const keywordMatch = brand.keywords.some(
      (kw) => host.includes(kw) || url.pathname.toLowerCase().includes(kw)
    );
    const lookalikeMatch = brand.keywords.some((kw) => {
      const cleanKw = kw.replace(/-/g, '');
      if (cleanKw.length < 5) return false;
      const cleanSld = normalizedSld.replace(/-/g, '');
      if (cleanSld.includes(cleanKw)) return true;
      return levenshtein(cleanSld, cleanKw) <= 1;
    });
    if (keywordMatch || lookalikeMatch) {
      impersonatedBrands.push(brand.name);
    }
  }

  if (impersonatedBrands.length > 0) {
    scoreDelta += 42;
    checks.push({
      id: 'brand-impersonation',
      source: localSource,
      category: 'heuristic',
      status: 'fail',
      title: msg.brandImpersonationTitle(impersonatedBrands.slice(0, 2).join(', ')),
      detail: msg.brandImpersonationDetail(impersonatedBrands[0], registrable),
    });
  } else {
    checks.push({
      id: 'brand-impersonation',
      source: localSource,
      category: 'heuristic',
      status: 'pass',
      title: msg.noBrandTitle,
      detail: msg.noBrandDetail,
    });
  }

  if (RISKY_TLDS.has(tld)) {
    scoreDelta += 16;
    checks.push({
      id: 'risky-tld',
      source: localSource,
      category: 'heuristic',
      status: 'warn',
      title: msg.riskyTldTitle(tld),
      detail: msg.riskyTldDetail(tld),
    });
  }

  const matchedKeywords = PHISHING_KEYWORDS.filter((kw) => fullLower.includes(kw));
  if (matchedKeywords.length >= 2) {
    scoreDelta += 20;
    checks.push({
      id: 'phishing-keywords',
      source: localSource,
      category: 'heuristic',
      status: 'warn',
      title: msg.phishKeywordsTitle,
      detail: msg.phishKeywordsDetail(matchedKeywords.slice(0, 4).join(', ')),
    });
  } else if (matchedKeywords.length === 1 && (RISKY_TLDS.has(tld) || wasShortened)) {
    scoreDelta += 12;
    checks.push({
      id: 'phishing-keywords',
      source: localSource,
      category: 'heuristic',
      status: 'warn',
      title: msg.phishKeywordSingleTitle(matchedKeywords[0]),
      detail: msg.phishKeywordSingleDetail,
    });
  }

  const dotCount = host.split('.').length - 1;
  if (dotCount >= 4) {
    scoreDelta += 12;
    checks.push({
      id: 'subdomain-depth',
      source: localSource,
      category: 'heuristic',
      status: 'warn',
      title: msg.subdomainDepthTitle,
      detail: msg.subdomainDepthDetail(dotCount + 1),
    });
  }

  return { checks, scoreDelta };
}

function classifyNonHttpPayload(
  raw: string,
  lang: AnalyzerLang
): {
  kind: PayloadKind;
  verdict: VerdictLevel;
  riskScore: number;
  summary: string;
  recommendation: string;
  wifiDetails?: WifiDetails;
  checks: SecurityCheck[];
} {
  const msg = getAnalyzerLocale(lang);
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  const payloadSource = msg.payloadAnalyzerSource;

  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return {
      kind: 'script',
      verdict: 'malicious',
      riskScore: 95,
      summary: msg.scriptSummary,
      recommendation: msg.scriptRec,
      checks: [
        {
          id: 'payload-script',
          source: payloadSource,
          category: 'payload',
          status: 'fail',
          title: msg.scriptTitle,
          detail: msg.scriptDetail,
        },
      ],
    };
  }

  if (lower.startsWith('intent://')) {
    return {
      kind: 'intent',
      verdict: 'malicious',
      riskScore: 82,
      summary: msg.intentSummary,
      recommendation: msg.intentRec,
      checks: [
        {
          id: 'payload-intent',
          source: payloadSource,
          category: 'payload',
          status: 'fail',
          title: msg.intentTitle,
          detail: msg.intentDetail,
        },
      ],
    };
  }

  if (lower.startsWith('wifi:')) {
    const ssidMatch = trimmed.match(/S:([^;]*)/i);
    const typeMatch = trimmed.match(/T:([^;]*)/i);
    const hiddenMatch = trimmed.match(/H:([^;]*)/i);
    const ssid = ssidMatch?.[1] || msg.wifiUnknownSsid;
    const encryption = (typeMatch?.[1] || 'nopass').toUpperCase();
    const hidden = hiddenMatch?.[1]?.toLowerCase() === 'true';
    const isWeak = encryption === 'NOPASS' || encryption === 'NONE' || encryption === 'WEP';

    return {
      kind: 'wifi',
      verdict: isWeak ? 'suspicious' : 'safe',
      riskScore: isWeak ? 42 : 8,
      summary: isWeak ? msg.wifiWeakSummary(ssid) : msg.wifiSafeSummary(ssid),
      recommendation: isWeak ? msg.wifiWeakRec : msg.wifiSafeRec,
      wifiDetails: { ssid, encryption, hidden },
      checks: [
        {
          id: 'payload-wifi',
          source: msg.wifiSource,
          category: 'payload',
          status: isWeak ? 'warn' : 'pass',
          title: msg.wifiTitle(encryption),
          detail: isWeak ? msg.wifiWeakDetail : msg.wifiSafeDetail,
        },
      ],
    };
  }

  if (lower.startsWith('smsto:') || lower.startsWith('sms:')) {
    return {
      kind: 'sms',
      verdict: 'suspicious',
      riskScore: 48,
      summary: msg.smsSummary,
      recommendation: msg.smsRec,
      checks: [
        {
          id: 'payload-sms',
          source: payloadSource,
          category: 'payload',
          status: 'warn',
          title: msg.smsTitle,
          detail: msg.smsDetail,
        },
      ],
    };
  }

  if (lower.startsWith('tel:')) {
    return {
      kind: 'tel',
      verdict: 'suspicious',
      riskScore: 28,
      summary: msg.telSummary,
      recommendation: msg.telRec,
      checks: [
        {
          id: 'payload-tel',
          source: payloadSource,
          category: 'payload',
          status: 'warn',
          title: msg.telTitle,
          detail: msg.telDetail(trimmed.slice(4)),
        },
      ],
    };
  }

  if (
    lower.startsWith('upi://') ||
    lower.startsWith('bitcoin:') ||
    lower.startsWith('ethereum:') ||
    lower.startsWith('solana:')
  ) {
    return {
      kind: 'payment',
      verdict: 'suspicious',
      riskScore: 45,
      summary: msg.paySummary,
      recommendation: msg.payRec,
      checks: [
        {
          id: 'payload-payment',
          source: payloadSource,
          category: 'payload',
          status: 'warn',
          title: msg.payTitle,
          detail: msg.payDetail,
        },
      ],
    };
  }

  if (lower.startsWith('mailto:')) {
    return {
      kind: 'email',
      verdict: 'safe',
      riskScore: 10,
      summary: msg.emailSummary,
      recommendation: msg.emailRec,
      checks: [
        {
          id: 'payload-email',
          source: payloadSource,
          category: 'payload',
          status: 'pass',
          title: msg.emailTitle,
          detail: msg.emailDetail(trimmed.slice(7).split('?')[0]),
        },
      ],
    };
  }

  if (trimmed.toUpperCase().startsWith('BEGIN:VCARD')) {
    return {
      kind: 'vcard',
      verdict: 'safe',
      riskScore: 5,
      summary: msg.vcardSummary,
      recommendation: msg.vcardRec,
      checks: [
        {
          id: 'payload-vcard',
          source: payloadSource,
          category: 'payload',
          status: 'pass',
          title: msg.vcardTitle,
          detail: msg.vcardDetail,
        },
      ],
    };
  }

  return {
    kind: 'text',
    verdict: 'safe',
    riskScore: 0,
    summary: msg.textSummary,
    recommendation: msg.textRec,
    checks: [
      {
        id: 'payload-text',
        source: payloadSource,
        category: 'payload',
        status: 'pass',
        title: msg.textTitle,
        detail: msg.textDetail,
      },
    ],
  };
}

export async function analyzeQrPayload(
  rawContentInput: string,
  lang: AnalyzerLang = 'fr',
  onPartialChecks?: (checks: SecurityCheck[]) => void
): Promise<AnalysisResult> {
  const msg = getAnalyzerLocale(lang);
  const rawContent = rawContentInput.trim();
  const id = crypto.randomUUID();
  const analyzedAt = new Date().toISOString();

  let candidateUrl = rawContent;
  const looksLikeBareUrl =
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawContent) &&
    !/\s/.test(rawContent) &&
    /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/.*)?$/.test(rawContent);

  if (looksLikeBareUrl) {
    candidateUrl = `https://${rawContent}`;
  }

  let parsedUrl: URL | null = null;
  if (/^https?:\/\//i.test(candidateUrl)) {
    try {
      parsedUrl = new URL(candidateUrl);
    } catch {
      parsedUrl = null;
    }
  }

  if (!parsedUrl) {
    const nonHttp = classifyNonHttpPayload(rawContent, lang);
    return {
      id,
      analyzedAt,
      rawContent,
      payloadKind: nonHttp.kind,
      verdict: nonHttp.verdict,
      riskScore: nonHttp.riskScore,
      summary: nonHttp.summary,
      recommendation: nonHttp.recommendation,
      redirectChain: [],
      wifiDetails: nonHttp.wifiDetails,
      checks: nonHttp.checks,
      freeSourcesUsed: [msg.localPayloadAnalyzerSource],
    };
  }

  const liveChecks: SecurityCheck[] = [];
  const emitLiveChecks = (incoming: SecurityCheck[]) => {
    if (!onPartialChecks || incoming.length === 0) return;
    for (const chk of incoming) {
      if (!liveChecks.some((existing) => existing.id === chk.id)) {
        liveChecks.push(chk);
      }
    }
    onPartialChecks([...liveChecks]);
  };

  const initialHost = parsedUrl.hostname.toLowerCase();
  const wasShortened = SHORTENER_DOMAINS.has(initialHost);

  const traceResult = await traceRedirectsSafely(parsedUrl, lang);
  const finalUrl = traceResult.finalUrl;
  const finalHost = finalUrl.hostname.toLowerCase();
  const registrableDomain = getRegistrableDomain(finalHost);

  const checks: SecurityCheck[] = [];
  let riskScore = 0;
  const redirectSource = msg.redirectSource;

  if (traceResult.blockedReason) {
    if (traceResult.isNxDomain) {
      riskScore += 14;
      checks.push({
        id: 'nxdomain',
        source: msg.dnsResSource,
        category: 'redirect',
        status: 'warn',
        title: msg.nxdomainTitle,
        detail: traceResult.blockedReason,
      });
    } else {
      riskScore += 75;
      checks.push({
        id: 'ssrf-target-blocked',
        source: msg.safeNetSource,
        category: 'redirect',
        status: 'fail',
        title: msg.ssrfBlockedTitle,
        detail: traceResult.blockedReason,
      });
    }
  } else if (traceResult.hops.length > 1) {
    const changedDomain = initialHost !== finalHost;
    const hopCount = traceResult.hops.length - 1;
    if (wasShortened) {
      checks.push({
        id: 'redirect-chain',
        source: redirectSource,
        category: 'redirect',
        status: changedDomain ? 'warn' : 'pass',
        title: msg.shortResolvedTitle(hopCount),
        detail: msg.shortResolvedDetail(finalHost),
      });
    } else if (changedDomain) {
      riskScore += 10;
      checks.push({
        id: 'redirect-chain',
        source: redirectSource,
        category: 'redirect',
        status: 'warn',
        title: msg.crossRedirectTitle(finalHost),
        detail: msg.crossRedirectDetail(initialHost, finalHost, hopCount),
      });
    } else {
      checks.push({
        id: 'redirect-chain',
        source: redirectSource,
        category: 'redirect',
        status: 'pass',
        title: msg.sameDomainRedirectTitle,
        detail: msg.sameDomainRedirectDetail(finalHost),
      });
    }
  } else if (wasShortened) {
    riskScore += 18;
    checks.push({
      id: 'redirect-chain',
      source: redirectSource,
      category: 'redirect',
      status: 'warn',
      title: msg.shortHiddenTitle,
      detail: msg.shortHiddenDetail(initialHost),
    });
  }

  const heuristicResult = runHeuristicChecks(finalUrl, wasShortened, lang);
  riskScore += heuristicResult.scoreDelta;
  emitLiveChecks([...checks, ...heuristicResult.checks]);

  // Never send private/local/blocked SSRF targets to external public threat-intelligence APIs
  if (traceResult.blockedReason && !traceResult.isNxDomain) {
    checks.push(...heuristicResult.checks);
    const clampedBlocked = Math.max(0, Math.min(100, riskScore));
    return {
      id,
      analyzedAt,
      rawContent,
      payloadKind: 'url',
      verdict: 'malicious',
      riskScore: clampedBlocked,
      summary: msg.maliciousSummary(finalHost),
      recommendation: msg.maliciousRec,
      initialUrl: parsedUrl.toString(),
      finalUrl: finalUrl.toString(),
      finalHost,
      registrableDomain,
      domainAgeDays: null,
      domainCreatedAt: null,
      registrar: null,
      wasShortened,
      redirectChain: traceResult.hops,
      checks,
      freeSourcesUsed: [msg.safeNetSource, msg.localHeuristicSource],
    };
  }

  const [dnsRes, urlhausRes, phishStatsRes, rdapRes] = await Promise.all([
    checkSecurityDnsResolvers(finalHost, lang).then((res) => {
      emitLiveChecks(res.checks);
      return res;
    }),
    checkUrlhaus(finalUrl.toString(), finalHost, lang).then((chk) => {
      emitLiveChecks([chk]);
      return chk;
    }),
    checkPhishStats(finalHost, finalUrl.toString(), lang).then((chk) => {
      emitLiveChecks([chk]);
      return chk;
    }),
    checkRdapDomainAge(registrableDomain, lang).then((res) => {
      emitLiveChecks([res.check]);
      return res;
    }),
  ]);

  checks.push(
    urlhausRes,
    phishStatsRes,
    ...dnsRes.checks,
    rdapRes.check,
    ...heuristicResult.checks
  );

  if (urlhausRes.status === 'fail') riskScore += 75;
  else if (urlhausRes.status === 'warn') riskScore += 28;

  if (phishStatsRes.status === 'fail') riskScore += 75;
  riskScore += dnsRes.scoreDelta;

  if (rdapRes.check.status === 'fail') riskScore += 32;
  else if (rdapRes.check.status === 'warn') {
    riskScore += rdapRes.domainAgeDays !== null ? 12 : net.isIP(registrableDomain) === 0 ? 16 : 0;
  }

  const clampedScore = Math.max(0, Math.min(100, riskScore));

  let verdict: VerdictLevel = 'safe';
  let summary = msg.safeSummary(finalHost);
  let recommendation = msg.safeRec;

  if (clampedScore >= 60) {
    verdict = 'malicious';
    summary = msg.maliciousSummary(finalHost);
    recommendation = msg.maliciousRec;
  } else if (clampedScore >= 25) {
    verdict = 'suspicious';
    summary = msg.suspiciousSummary(finalHost);
    recommendation = msg.suspiciousRec;
  }

  return {
    id,
    analyzedAt,
    rawContent,
    payloadKind: 'url',
    verdict,
    riskScore: clampedScore,
    summary,
    recommendation,
    initialUrl: parsedUrl.toString(),
    finalUrl: finalUrl.toString(),
    finalHost,
    registrableDomain,
    domainAgeDays: rdapRes.domainAgeDays,
    domainCreatedAt: rdapRes.domainCreatedAt,
    registrar: rdapRes.registrar,
    wasShortened,
    redirectChain: traceResult.hops,
    checks,
    freeSourcesUsed: [
      'URLhaus (abuse.ch)',
      'PhishStats API',
      ...dnsRes.activeSources,
      'RDAP IETF',
      msg.localHeuristicSource,
    ],
  };
}
