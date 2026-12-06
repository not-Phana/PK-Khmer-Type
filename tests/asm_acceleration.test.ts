const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, fs.existsSync(path.join(__dirname, '../../package.json')) ? '../..' : '..');

test('Assembly 1.1: Rust core exposes native x86_64 inline asm_accel primitives wired into hot paths', () => {
  const asmRs = fs.readFileSync(path.join(ROOT, 'crates/pk-khmer-core/src/asm_accel.rs'), 'utf8');
  const libRs = fs.readFileSync(path.join(ROOT, 'crates/pk-khmer-core/src/lib.rs'), 'utf8');
  const unicodeRs = fs.readFileSync(path.join(ROOT, 'crates/pk-khmer-core/src/unicode.rs'), 'utf8');
  const adaptiveRs = fs.readFileSync(path.join(ROOT, 'crates/pk-khmer-core/src/adaptive.rs'), 'utf8');

  assert.ok(libRs.includes('pub mod asm_accel;'), 'pk-khmer-core/src/lib.rs must export asm_accel module');
  assert.ok(asmRs.includes('core::arch::asm!'), 'asm_accel.rs must contain native inline assembly');
  assert.ok(asmRs.includes('pub fn fast_needs_normalize'), 'asm_accel.rs must export fast_needs_normalize');
  assert.ok(asmRs.includes('pub fn fast_bytes_eq'), 'asm_accel.rs must export fast_bytes_eq');
  assert.ok(asmRs.includes('pub fn fast_mulberry32_step'), 'asm_accel.rs must export fast_mulberry32_step');
  assert.ok(asmRs.includes('pub fn fast_wpm_rounded'), 'asm_accel.rs must export fast_wpm_rounded');
  assert.ok(unicodeRs.includes('asm_accel::fast_needs_normalize') && unicodeRs.includes('asm_accel::fast_bytes_eq'), 'unicode.rs must use inline asm fast paths');
  assert.ok(adaptiveRs.includes('asm_accel::fast_mulberry32_step'), 'adaptive.rs Mulberry32 must use inline asm step');
});

test('Assembly 1.2: Hand-assembled WebAssembly module executes bit-exact Mulberry32, WPM/Accuracy, and UTF-16 scan', async () => {
  const wasmPath = path.join(ROOT, 'js/wasm/pk_khmer_asm.wasm');
  assert.ok(fs.existsSync(wasmPath), 'Compiled pk_khmer_asm.wasm must exist');
  const wasmBytes = fs.readFileSync(wasmPath);
  assert.equal(wasmBytes[0], 0x00);
  assert.equal(wasmBytes[1], 0x61);
  assert.equal(wasmBytes[2], 0x73);
  assert.equal(wasmBytes[3], 0x6D);

  const pkAsm = require(path.join(ROOT, 'dist/js/asm-accel.js'));
  await pkAsm.init();
  assert.equal(pkAsm.ready, true, 'PK_ASM must instantiate WebAssembly bytecode cleanly');
  assert.equal(pkAsm.backend, 'wasm-bytecode', 'PK_ASM backend should report wasm-bytecode');

  // Verify Mulberry32 parity across 100 steps
  const rngAsm = pkAsm.mulberry32(0x1337BEEF);
  let ref = 0x1337BEEF | 0;
  const nextRef = () => {
    ref = (ref + 0x6D2B79F5) | 0;
    let t = Math.imul(ref ^ (ref >>> 15), 1 | ref);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 100; i++) {
    assert.equal(rngAsm(), nextRef(), `PRNG divergence at iteration ${i}`);
  }

  assert.equal(pkAsm.fastWpm(250, 60000), 50);
  assert.equal(pkAsm.fastWpm(5000, 1000), 250);
  assert.equal(pkAsm.fastWpm(0, 1000), 0);
  assert.equal(pkAsm.fastAccuracy(19, 20), 95);
  assert.equal(pkAsm.fastAccuracy(0, 0), 100);

  assert.equal(pkAsm.fastNeedsNormalize('english touch typing'), false);
  assert.equal(pkAsm.fastNeedsNormalize('line1\r\nline2'), true);
  assert.equal(pkAsm.fastNeedsNormalize('\u1780\u17C1\u17B6'), true);
});

test('Assembly 1.3: HTML CSP, Service Worker, and JS modules wire PK_ASM cleanly with zero emojis', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const swJs = fs.readFileSync(path.join(ROOT, 'dist/sw.js'), 'utf8');
  const asmJs = fs.readFileSync(path.join(ROOT, 'dist/js/asm-accel.js'), 'utf8');
  const typingJs = fs.readFileSync(path.join(ROOT, 'dist/js/typing.js'), 'utf8');
  const raceJs = fs.readFileSync(path.join(ROOT, 'dist/js/race.js'), 'utf8');
  const adaptiveJs = fs.readFileSync(path.join(ROOT, 'dist/js/adaptive.js'), 'utf8');

  assert.ok(indexHtml.includes("'wasm-unsafe-eval'"), 'index.html CSP must allow wasm-unsafe-eval');
  assert.ok(indexHtml.includes('<script defer src="js/asm-accel.js?v=99"></script>'), 'index.html must load asm-accel.js');
  assert.ok(swJs.includes('"js/asm-accel.js"') && swJs.includes('"js/wasm/pk_khmer_asm.wasm"'), 'sw.js must precache asm assets');
  assert.ok(typingJs.includes('PK_ASM') && typingJs.includes('fastNeedsNormalize'), 'typing.js must use PK_ASM.fastNeedsNormalize');
  assert.ok(raceJs.includes('PK_ASM') && raceJs.includes('fastWpm'), 'race.js must use PK_ASM.fastWpm/fastAccuracy');
  assert.ok(adaptiveJs.includes('PK_ASM') && adaptiveJs.includes('asm.mulberry32'), 'adaptive.js must delegate mulberry32 to PK_ASM');

  // Strict zero-emoji compliance
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.equal(emojiRe.test(asmJs), false, 'asm-accel.js must contain zero emojis');
});
