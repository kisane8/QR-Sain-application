export type VerdictLevel = 'safe' | 'suspicious' | 'malicious';

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'unavailable';

export type PayloadKind =
  | 'url'
  | 'wifi'
  | 'sms'
  | 'tel'
  | 'email'
  | 'payment'
  | 'intent'
  | 'script'
  | 'vcard'
  | 'text';

export interface SecurityCheck {
  id: string;
  source: string;
  category: 'threat_feed' | 'dns' | 'domain' | 'redirect' | 'heuristic' | 'payload';
  status: CheckStatus;
  title: string;
  detail: string;
  latencyMs?: number;
}

export interface RedirectHop {
  url: string;
  host: string;
  statusCode: number;
}

export interface WifiDetails {
  ssid: string;
  encryption: string;
  hidden: boolean;
}

export interface AnalysisResult {
  id: string;
  analyzedAt: string;
  rawContent: string;
  payloadKind: PayloadKind;
  verdict: VerdictLevel;
  riskScore: number;
  summary: string;
  recommendation: string;
  initialUrl?: string;
  finalUrl?: string;
  finalHost?: string;
  registrableDomain?: string;
  domainAgeDays?: number | null;
  domainCreatedAt?: string | null;
  registrar?: string | null;
  wasShortened?: boolean;
  redirectChain: RedirectHop[];
  wifiDetails?: WifiDetails;
  checks: SecurityCheck[];
  freeSourcesUsed: string[];
}
