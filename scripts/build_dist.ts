// Master build orchestrator: compiles strict TypeScript web modules -> dist/ and stages runnable site assets
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, fs.existsSync(path.join(__dirname, '../../package.json')) ? '../..' : '..');
const DIST = path.join(ROOT, 'dist');

function runNodeScript(relScript: string): void {
  const scriptPath = path.join(ROOT, 'build', relScript);
  execFileSync(process.execPath, [scriptPath], { cwd: ROOT, stdio: 'inherit' });
}

function runTsc(tsconfigRel: string): void {
  const tscJs = path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
  execFileSync(process.execPath, [tscJs, '-p', path.join(ROOT, tsconfigRel)], {
    cwd: ROOT,
    stdio: 'inherit'
  });
}

function copyFileIfExists(srcRel: string, dstRel?: string): void {
  const src = path.join(ROOT, srcRel);
  if (!fs.existsSync(src)) return;
  const dst = path.join(DIST, dstRel || srcRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function copyDirRecursive(srcRel: string, dstRel?: string): void {
  const srcDir = path.join(ROOT, srcRel);
  if (!fs.existsSync(srcDir)) return;
  const dstDir = path.join(DIST, dstRel || srcRel);
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const childSrcRel = path.posix.join(srcRel.replace(/\\/g, '/'), entry.name);
    const childDstRel = path.posix.join((dstRel || srcRel).replace(/\\/g, '/'), entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(childSrcRel, childDstRel);
    } else if (!entry.name.endsWith('.ts')) {
      copyFileIfExists(childSrcRel, childDstRel);
    }
  }
}

function main(): void {
  fs.mkdirSync(DIST, { recursive: true });

  // 1. Pre-generation steps emitting TS sources / HTML targets
  runNodeScript('scripts/build_wasm_asm.js');
  runNodeScript('scripts/generate_supabase_config.js');
  runNodeScript('scripts/generate_rei.js');

  // 2. Compile strict browser & service worker TypeScript into dist/
  runTsc('tsconfig.json');
  runTsc('tsconfig.sw.json');

  // 3. Stage static web assets & vendored runtime dependencies into dist/
  const rootFiles = [
    'index.html',
    'welcome.html',
    'rei.html',
    'dashboard.html',
    '404.html',
    'motion-graphic.html',
    'manifest.json',
    'logo.svg',
    'rei-logo.svg',
    'robots.txt',
    'sitemap.xml',
    'llms.txt',
    '.nojekyll',
    'BingSiteAuth.xml'
  ];
  for (const f of rootFiles) copyFileIfExists(f);

  for (const entry of fs.readdirSync(ROOT)) {
    if (/^icon-\d+\.png$/i.test(entry)) {
      copyFileIfExists(entry);
    }
  }

  copyDirRecursive('css');
  copyDirRecursive('assets');
  copyDirRecursive('data');
  copyDirRecursive('js/vendor');
  copyDirRecursive('js/wasm');
  copyDirRecursive('Documents');
  copyDirRecursive('launch');
  copyDirRecursive('rei');
  copyDirRecursive('concepts');
  copyDirRecursive('profile');
  copyDirRecursive('downloads');

  // 4. Generate standalone single-file HTML bundle inside dist/
  runNodeScript('scripts/bundle_single_file.js');
  console.log('[PK TypeScript Build] Compiled and staged runnable web app in dist/');
}

main();
