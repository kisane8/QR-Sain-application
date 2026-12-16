import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeQrPayload } from './server/securityAnalyzer.ts';
import { getAnalyzerLocale, normalizeAnalyzerLang } from './server/analyzerLocales.ts';
import { buildAndroidProjectZip } from './server/androidZipExport.ts';
import { buildOpenSourceProjectZip } from './server/openSourceZipExport.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 45;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (rateBuckets.get(ip) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  if (rateBuckets.size > 5000) {
    for (const [key, timestamps] of rateBuckets.entries()) {
      if (timestamps.every((ts) => ts <= cutoff)) {
        rateBuckets.delete(key);
      }
    }
  }
  return false;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "object-src 'none'; base-uri 'self'; form-action 'self'"
    );
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/android-project.zip', (_req, res) => {
    try {
      const androidDir = path.resolve(__dirname, 'android-native');
      const zipBuffer = buildAndroidProjectZip(androidDir);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="qrsain-android-native.zip"');
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch {
      res.status(404).json({ error: 'Android native project not available.' });
    }
  });

  app.get('/api/opensource-project.zip', (_req, res) => {
    try {
      const zipBuffer = buildOpenSourceProjectZip(__dirname);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="qrsain-opensource.zip"');
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch {
      res.status(500).json({ error: 'Open-source archive unavailable.' });
    }
  });

  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const packageName = (process.env.ANDROID_PACKAGE_NAME || '').trim();
    const fingerprintsRaw = (process.env.ANDROID_SHA256_CERT_FINGERPRINTS || '').trim();
    const fingerprints = fingerprintsRaw
      .split(',')
      .map((fp) => fp.trim())
      .filter(Boolean);

    res.setHeader('Cache-Control', 'public, max-age=300');

    if (packageName && fingerprints.length > 0) {
      res.json([
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: packageName,
            sha256_cert_fingerprints: fingerprints,
          },
        },
      ]);
      return;
    }

    const templatePath = IS_PROD
      ? path.resolve(__dirname, 'dist', '.well-known', 'assetlinks.json')
      : path.resolve(__dirname, 'public', '.well-known', 'assetlinks.json');

    if (fs.existsSync(templatePath)) {
      res.type('application/json').sendFile(templatePath);
      return;
    }

    res.json([]);
  });

  app.get(['/privacy', '/privacy.html'], (_req, res) => {
    const privacyPath = IS_PROD
      ? path.resolve(__dirname, 'dist', 'privacy.html')
      : path.resolve(__dirname, 'public', 'privacy.html');

    if (fs.existsSync(privacyPath)) {
      res.sendFile(privacyPath);
      return;
    }

    res.status(404).send('Privacy policy not found.');
  });

  app.post('/api/analyze', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const lang = normalizeAnalyzerLang(req.body?.lang);
    const msg = getAnalyzerLocale(lang);

    if (isRateLimited(clientIp)) {
      res.status(429).json({ error: msg.errAnalyzeFailed });
      return;
    }

    if (!content) {
      res.status(400).json({
        error: msg.errMissingContent,
      });
      return;
    }

    if (content.length > 2048) {
      res.status(400).json({
        error: msg.errContentTooLong,
      });
      return;
    }

    try {
      const result = await analyzeQrPayload(content, lang);
      res.json(result);
    } catch {
      res.status(500).json({
        error: msg.errAnalyzeFailed,
      });
    }
  });

  app.post('/api/analyze-stream', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const lang = normalizeAnalyzerLang(req.body?.lang);
    const msg = getAnalyzerLocale(lang);

    if (isRateLimited(clientIp)) {
      res.status(429).json({ error: msg.errAnalyzeFailed });
      return;
    }

    if (!content) {
      res.status(400).json({ error: msg.errMissingContent });
      return;
    }

    if (content.length > 2048) {
      res.status(400).json({ error: msg.errContentTooLong });
      return;
    }

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clientAborted = false;
    res.on('close', () => {
      if (!res.writableFinished) {
        clientAborted = true;
      }
    });

    const writeEvent = (payload: unknown) => {
      if (clientAborted || res.writableEnded || res.destroyed) return;
      res.write(`${JSON.stringify(payload)}\n`);
    };

    try {
      const result = await analyzeQrPayload(content, lang, (checks) => {
        writeEvent({ type: 'checks', checks });
      });
      writeEvent({ type: 'result', result });
    } catch {
      writeEvent({ type: 'error', error: msg.errAnalyzeFailed });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`QR Sain server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
