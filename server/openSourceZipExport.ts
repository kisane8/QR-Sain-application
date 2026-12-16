import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const EXCLUDED_ROOT_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.git',
  '.aistudio',
  '.gradle',
  '.idea',
  '.cxx',
  'captures',
  'qr-sain-git',
]);

const EXCLUDED_REL_PREFIXES = ['public/assets/aistudio'];

const EXCLUDED_FILE_PATTERNS = [
  /^metadata\.json$/i,
  /^local\.properties$/i,
  /^keystore\.properties$/i,
  /^google-services\.json$/i,
  /^\.env/i,
  /\.(keystore|jks|p12|pem|key|log)$/i,
  /^\.DS_Store$/i,
];

const CLEAN_ENV_EXAMPLE = `# Port et mode d'exécution du serveur Express (optionnel)
PORT=3000
NODE_ENV=development
DISABLE_HMR=false

# Optionnel : vérification Android Trusted Web Activity (TWA) pour Google Play Console
# À renseigner sur votre serveur de production pour /.well-known/assetlinks.json
ANDROID_PACKAGE_NAME="qr.sain.myapp"
ANDROID_SHA256_CERT_FINGERPRINTS=""
`;

let cachedOpenSourceZip: Buffer | null = null;

function collectCleanSourceFiles(
  realRootDir: string,
  currentDir: string,
  out: Array<{ relPath: string; fullPath: string }>
) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (EXCLUDED_ROOT_DIRS.has(entry.name)) continue;

    const candidatePath = path.join(currentDir, entry.name);
    let realPath: string;
    try {
      realPath = fs.realpathSync(candidatePath);
    } catch {
      continue;
    }
    if (!realPath.startsWith(realRootDir + path.sep)) continue;

    const relPath = path.relative(realRootDir, realPath).split(path.sep).join('/');
    if (EXCLUDED_REL_PREFIXES.some((prefix) => relPath === prefix || relPath.startsWith(`${prefix}/`))) {
      continue;
    }

    if (entry.isDirectory()) {
      collectCleanSourceFiles(realRootDir, realPath, out);
    } else if (entry.isFile()) {
      if (EXCLUDED_FILE_PATTERNS.some((re) => re.test(entry.name))) continue;
      out.push({ relPath, fullPath: realPath });
    }
  }
}

function collectAllStagedFiles(
  stageDir: string,
  currentDir: string,
  out: Array<{ relPath: string; fullPath: string }>
) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectAllStagedFiles(stageDir, fullPath, out);
    } else if (entry.isFile()) {
      const relPath = path.relative(stageDir, fullPath).split(path.sep).join('/');
      out.push({ relPath, fullPath });
    }
  }
}

function packZipFromFiles(archiveFolderName: string, files: Array<{ relPath: string; fullPath: string }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const raw = fs.readFileSync(file.fullPath);
    const compressed = zlib.deflateRawSync(raw, { level: 6 });
    const crc = crc32(raw);
    const nameBuf = Buffer.from(`${archiveFolderName}/${file.relPath}`, 'utf8');

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5421, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export function buildOpenSourceProjectZip(rootDir: string): Buffer {
  if (cachedOpenSourceZip) {
    return cachedOpenSourceZip;
  }
  if (!fs.existsSync(rootDir)) {
    throw new Error('Project root directory not found.');
  }

  const realRootDir = fs.realpathSync(rootDir);
  const sourceFiles: Array<{ relPath: string; fullPath: string }> = [];
  collectCleanSourceFiles(realRootDir, realRootDir, sourceFiles);

  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qrsain-opensource-'));
  try {
    for (const file of sourceFiles) {
      const targetPath = path.join(stageDir, file.relPath);
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.copyFileSync(file.fullPath, targetPath);
    }

    fs.writeFileSync(path.join(stageDir, '.env.example'), CLEAN_ENV_EXAMPLE, 'utf8');

    try {
      execFileSync('git', ['init', '-b', 'main'], { cwd: stageDir, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.name', 'Denis Ret'], { cwd: stageDir, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.email', 'ret84playstore@gmail.com'], {
        cwd: stageDir,
        stdio: 'ignore',
      });
      execFileSync('git', ['add', '-A'], { cwd: stageDir, stdio: 'ignore' });
      execFileSync(
        'git',
        ['commit', '-m', 'Initial open-source release of QR Sain (Web/PWA + Native Android)'],
        { cwd: stageDir, stdio: 'ignore' }
      );
    } catch {
      // Git binary unavailable in runtime host: export still contains clean repo files + .gitignore
    }

    const stagedFiles: Array<{ relPath: string; fullPath: string }> = [];
    collectAllStagedFiles(stageDir, stageDir, stagedFiles);
    cachedOpenSourceZip = packZipFromFiles('qrsain-opensource', stagedFiles);
    return cachedOpenSourceZip;
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}
