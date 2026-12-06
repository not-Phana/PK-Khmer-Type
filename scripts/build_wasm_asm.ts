/**
 * Zero-dependency WebAssembly (WASM v1) machine-code assembler for PK Khmer Type.
 * Generates raw WebAssembly bytecode into:
 *   1. js/wasm/pk_khmer_asm.wasm
 *   2. js/asm-accel.js (instant inline WebAssembly instantiation for web, desktop & tests)
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, fs.existsSync(path.join(__dirname, '../../package.json')) ? '../..' : '..');

function uleb(n: any) {
  const out: any[] = [];
  let v = n >>> 0;
  do {
    let byte = v & 0x7F;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    out.push(byte);
  } while (v !== 0);
  return out;
}

function sleb(n: any) {
  const out: any[] = [];
  let v = n | 0;
  let more = true;
  while (more) {
    let byte = v & 0x7F;
    v >>= 7;
    const signBit = (byte & 0x40) !== 0;
    if ((v === 0 && !signBit) || (v === -1 && signBit)) {
      more = false;
    } else {
      byte |= 0x80;
    }
    out.push(byte);
  }
  return out;
}

function strBytes(s: any) {
  const b = Buffer.from(s, 'utf8');
  return [...uleb(b.length), ...b];
}

function section(id: any, payload: any) {
  return [id, ...uleb(payload.length), ...payload];
}

// WASM opcodes used below
const OP = {
  block: 0x02,
  loop: 0x03,
  if_: 0x04,
  end: 0x0B,
  br: 0x0C,
  br_if: 0x0D,
  return_: 0x0F,
  local_get: 0x20,
  local_set: 0x21,
  local_tee: 0x22,
  i32_load16_u: 0x2F,
  i32_const: 0x41,
  i32_eqz: 0x45,
  i32_eq: 0x46,
  i32_gt_u: 0x4B,
  i32_le_s: 0x4C,
  i32_ge_u: 0x4F,
  i32_add: 0x6A,
  i32_sub: 0x6B,
  i32_mul: 0x6C,
  i32_div_u: 0x6E,
  i32_or: 0x72,
  i32_xor: 0x73,
  i32_shl: 0x74,
  i32_shr_u: 0x76,
};

function funcBody(locals: any, instrs: any) {
  const localDecls = locals.map(([count, type]: any) => [...uleb(count), type]).flat();
  const body = [...uleb(locals.length), ...localDecls, ...instrs, OP.end];
  return [...uleb(body.length), ...body];
}

const TYPE_I32 = 0x7F;
const BLOCK_VOID = 0x40;

function assembleWasmModule() {
  // Section 1: Type section
  // type 0: (i32) -> i32
  // type 1: (i32, i32) -> i32
  const typeSec = section(1, [
    ...uleb(2),
    0x60, ...uleb(1), TYPE_I32, ...uleb(1), TYPE_I32,
    0x60, ...uleb(2), TYPE_I32, TYPE_I32, ...uleb(1), TYPE_I32,
  ]);

  // Section 3: Function section (indices into Type section)
  const funcSec = section(3, [
    ...uleb(5),
    0, // 0: mulberry32_step(state) -> next_state
    0, // 1: mulberry32_scramble(state) -> u32 out
    1, // 2: calc_wpm(chars, elapsed_ms) -> wpm [0..250]
    1, // 3: calc_acc(correct, total) -> acc [0..100]
    0, // 4: needs_normalize(u16_len) -> 0|1
  ]);

  // Section 5: Memory section (1 page = 64 KiB)
  const memSec = section(5, [
    ...uleb(1),
    0x00, ...uleb(1),
  ]);

  // Section 7: Export section
  const exports = [
    [...strBytes('memory'), 0x02, ...uleb(0)],
    [...strBytes('mulberry32_step'), 0x00, ...uleb(0)],
    [...strBytes('mulberry32_scramble'), 0x00, ...uleb(1)],
    [...strBytes('calc_wpm'), 0x00, ...uleb(2)],
    [...strBytes('calc_acc'), 0x00, ...uleb(3)],
    [...strBytes('needs_normalize'), 0x00, ...uleb(4)],
  ];
  const exportSec = section(7, [...uleb(exports.length), ...exports.flat()]);

  // Func 0: mulberry32_step(state: i32) -> state + 0x6D2B79F5
  const fnStep = funcBody([], [
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(0x6D2B79F5 | 0),
    OP.i32_add,
  ]);

  // Func 1: mulberry32_scramble(state: i32) -> u32
  // local 1: t, local 2: tmp
  // t = (s ^ (s >>> 15)) * (s | 1)
  // t = t ^ (t + ((t ^ (t >>> 7)) * (t | 61)))
  // return t ^ (t >>> 14)
  const fnScramble = funcBody([[2, TYPE_I32]], [
    OP.local_get, ...uleb(0),
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(15),
    OP.i32_shr_u,
    OP.i32_xor,
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(1),
    OP.i32_or,
    OP.i32_mul,
    OP.local_tee, ...uleb(1), // local 1 = t

    // compute ((t ^ (t >>> 7)) * (t | 61)) + t
    OP.local_get, ...uleb(1),
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(7),
    OP.i32_shr_u,
    OP.i32_xor,
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(61),
    OP.i32_or,
    OP.i32_mul,
    OP.local_get, ...uleb(1),
    OP.i32_add,
    OP.i32_xor,
    OP.local_tee, ...uleb(2), // local 2 = t2

    OP.local_get, ...uleb(2),
    OP.i32_const, ...sleb(14),
    OP.i32_shr_u,
    OP.i32_xor,
  ]);

  // Func 2: calc_wpm(chars: i32, elapsed_ms: i32) -> i32 [0..250]
  // Note: clamp chars <= 20000 to avoid 32-bit overflow before * 12000; or if <=0 / elapsed_ms <= 0 return 0
  const fnWpm = funcBody([[1, TYPE_I32]], [
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(0),
    OP.i32_le_s,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(0),
      OP.return_,
    OP.end,

    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(0),
    OP.i32_le_s,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(0),
      OP.return_,
    OP.end,

    // wpm = ((chars * 12000) + (elapsed_ms >>> 1)) / elapsed_ms; clamp upper 250
    // Guard against u32 overflow: if chars >= 30000 return 250
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(30000),
    OP.i32_ge_u,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(250),
      OP.return_,
    OP.end,

    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(12000),
    OP.i32_mul,
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(1),
    OP.i32_shr_u,
    OP.i32_add,
    OP.local_get, ...uleb(1),
    OP.i32_div_u,
    OP.local_tee, ...uleb(2),
    OP.i32_const, ...sleb(250),
    OP.i32_gt_u,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(250),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(2),
  ]);

  // Func 3: calc_acc(correct: i32, total: i32) -> i32 [0..100]
  const fnAcc = funcBody([[1, TYPE_I32]], [
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(0),
    OP.i32_le_s,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(100),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(0),
    OP.i32_le_s,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(0),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(100),
    OP.i32_mul,
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(1),
    OP.i32_shr_u,
    OP.i32_add,
    OP.local_get, ...uleb(1),
    OP.i32_div_u,
    OP.local_tee, ...uleb(2),
    OP.i32_const, ...sleb(100),
    OP.i32_gt_u,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(100),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(2),
  ]);

  // Func 4: needs_normalize(u16_len: i32) -> 0|1
  // Scans UTF-16 code units stored in memory[0..u16_len*2] (max 32768 code units per page)
  // Returns 1 if any unit is >= 0x17B6 && <= 0x17C7 (covers 0x17B6,0x17B8,0x17C1,0x17C6,0x17C7) or == 0x000D.
  // local 1: byteOffset (i * 2), local 2: byteEnd (u16_len * 2), local 3: codeUnit
  const fnNeedsNorm = funcBody([[3, TYPE_I32]], [
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(0),
    OP.i32_le_s,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(0),
      OP.return_,
    OP.end,
    // Clamp to 32768 units (1 memory page = 65536 bytes)
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(32768),
    OP.i32_gt_u,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(1),
      OP.return_,
    OP.end,

    OP.i32_const, ...sleb(0),
    OP.local_set, ...uleb(1), // offset = 0
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(1),
    OP.i32_shl,
    OP.local_set, ...uleb(2), // byteEnd = len << 1

    OP.block, BLOCK_VOID,
      OP.loop, BLOCK_VOID,
        OP.local_get, ...uleb(1),
        OP.local_get, ...uleb(2),
        OP.i32_ge_u,
        OP.br_if, ...uleb(1), // exit block

        OP.local_get, ...uleb(1),
        OP.i32_load16_u, 0x01, ...uleb(0), // align=2^1, offset=0
        OP.local_tee, ...uleb(3),

        // Check codeUnit === 0x000D
        OP.i32_const, ...sleb(0x000D),
        OP.i32_eq,
        OP.if_, BLOCK_VOID,
          OP.i32_const, ...sleb(1),
          OP.return_,
        OP.end,

        // Quick unsigned range check: (codeUnit - 0x17B6) <= (0x17C7 - 0x17B6 = 17)
        OP.local_get, ...uleb(3),
        OP.i32_const, ...sleb(0x17B6),
        OP.i32_sub,
        OP.i32_const, ...sleb(0x17C7 - 0x17B6 + 1),
        (OP as any).i32_lt_u || 0x49, // handle below properly
  ]);
  void fnNeedsNorm;
}

// Clean explicit opcode constant for i32.lt_u (0x49)
(OP as any).i32_lt_u = 0x49;

function buildBinary() {
  const typeSec = section(1, [
    ...uleb(2),
    0x60, ...uleb(1), TYPE_I32, ...uleb(1), TYPE_I32,
    0x60, ...uleb(2), TYPE_I32, TYPE_I32, ...uleb(1), TYPE_I32,
  ]);
  const funcSec = section(3, [...uleb(5), 0, 0, 1, 1, 0]);
  const memSec = section(5, [...uleb(1), 0x00, ...uleb(1)]);
  const exports = [
    [...strBytes('memory'), 0x02, ...uleb(0)],
    [...strBytes('mulberry32_step'), 0x00, ...uleb(0)],
    [...strBytes('mulberry32_scramble'), 0x00, ...uleb(1)],
    [...strBytes('calc_wpm'), 0x00, ...uleb(2)],
    [...strBytes('calc_acc'), 0x00, ...uleb(3)],
    [...strBytes('needs_normalize'), 0x00, ...uleb(4)],
  ];
  const exportSec = section(7, [...uleb(exports.length), ...exports.flat()]);

  const fnStep = funcBody([], [
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(0x6D2B79F5 | 0),
    OP.i32_add,
  ]);

  const fnScramble = funcBody([[2, TYPE_I32]], [
    OP.local_get, ...uleb(0),
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(15),
    OP.i32_shr_u,
    OP.i32_xor,
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(1),
    OP.i32_or,
    OP.i32_mul,
    OP.local_tee, ...uleb(1),

    OP.local_get, ...uleb(1),
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(7),
    OP.i32_shr_u,
    OP.i32_xor,
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(61),
    OP.i32_or,
    OP.i32_mul,
    OP.local_get, ...uleb(1),
    OP.i32_add,
    OP.i32_xor,
    OP.local_tee, ...uleb(2),

    OP.local_get, ...uleb(2),
    OP.i32_const, ...sleb(14),
    OP.i32_shr_u,
    OP.i32_xor,
  ]);

  const fnWpm = funcBody([[1, TYPE_I32]], [
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(0),
    OP.i32_le_s,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(0),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(0),
    OP.i32_le_s,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(0),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(30000),
    OP.i32_ge_u,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(250),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(12000),
    OP.i32_mul,
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(1),
    OP.i32_shr_u,
    OP.i32_add,
    OP.local_get, ...uleb(1),
    OP.i32_div_u,
    OP.local_tee, ...uleb(2),
    OP.i32_const, ...sleb(250),
    OP.i32_gt_u,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(250),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(2),
  ]);

  const fnAcc = funcBody([[1, TYPE_I32]], [
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(0),
    OP.i32_le_s,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(100),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(0),
    OP.i32_le_s,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(0),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(100),
    OP.i32_mul,
    OP.local_get, ...uleb(1),
    OP.i32_const, ...sleb(1),
    OP.i32_shr_u,
    OP.i32_add,
    OP.local_get, ...uleb(1),
    OP.i32_div_u,
    OP.local_tee, ...uleb(2),
    OP.i32_const, ...sleb(100),
    OP.i32_gt_u,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(100),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(2),
  ]);

  const fnNeedsNorm = funcBody([[3, TYPE_I32]], [
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(0),
    OP.i32_le_s,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(0),
      OP.return_,
    OP.end,
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(32768),
    OP.i32_gt_u,
    OP.if_, BLOCK_VOID,
      OP.i32_const, ...sleb(1),
      OP.return_,
    OP.end,

    OP.i32_const, ...sleb(0),
    OP.local_set, ...uleb(1),
    OP.local_get, ...uleb(0),
    OP.i32_const, ...sleb(1),
    OP.i32_shl,
    OP.local_set, ...uleb(2),

    OP.block, BLOCK_VOID,
      OP.loop, BLOCK_VOID,
        OP.local_get, ...uleb(1),
        OP.local_get, ...uleb(2),
        OP.i32_ge_u,
        OP.br_if, ...uleb(1),

        OP.local_get, ...uleb(1),
        OP.i32_load16_u, 0x01, ...uleb(0),
        OP.local_tee, ...uleb(3),

        // Returns 1 if unit in [0x17B6..0x17C7] or unit === 0x0D
        OP.i32_const, ...sleb(0x000D),
        OP.i32_eq,
        OP.if_, BLOCK_VOID,
          OP.i32_const, ...sleb(1),
          OP.return_,
        OP.end,

        OP.local_get, ...uleb(3),
        OP.i32_const, ...sleb(0x17B6),
        OP.i32_sub,
        OP.i32_const, ...sleb(0x17C7 - 0x17B6 + 1),
        (OP as any).i32_lt_u,
        OP.if_, BLOCK_VOID,
          OP.i32_const, ...sleb(1),
          OP.return_,
        OP.end,

        OP.local_get, ...uleb(1),
        OP.i32_const, ...sleb(2),
        OP.i32_add,
        OP.local_set, ...uleb(1),
        OP.br, ...uleb(0),
      OP.end,
    OP.end,

    OP.i32_const, ...sleb(0),
  ]);

  const codeSec = section(10, [...uleb(5), ...fnStep, ...fnScramble, ...fnWpm, ...fnAcc, ...fnNeedsNorm]);

  return Uint8Array.from([
    0x00, 0x61, 0x73, 0x6D,
    0x01, 0x00, 0x00, 0x00,
    ...typeSec,
    ...funcSec,
    ...memSec,
    ...exportSec,
    ...codeSec,
  ]);
}

const wasmBytes = buildBinary();
const wasmDir = path.join(ROOT, 'js', 'wasm');
fs.mkdirSync(wasmDir, { recursive: true });
const wasmPath = path.join(wasmDir, 'pk_khmer_asm.wasm');
fs.writeFileSync(wasmPath, wasmBytes);

// Self-verify inside Node WebAssembly engine before emitting js/asm-accel.js
(async () => {
  const { instance } = await WebAssembly.instantiate(wasmBytes);
  const { memory, mulberry32_step, mulberry32_scramble, calc_wpm, calc_acc, needs_normalize } = instance.exports;

  // Verify Mulberry32 bit-exact parity
  let st = 0x12345678 | 0;
  let ref = 0x12345678 | 0;
  for (let i = 0; i < 64; i++) {
    st = mulberry32_step(st);
    const out = mulberry32_scramble(st) >>> 0;
    ref = (ref + 0x6D2B79F5) | 0;
    let t = Math.imul(ref ^ (ref >>> 15), 1 | ref);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const refOut = (t ^ (t >>> 14)) >>> 0;
    if ((st | 0) !== (ref | 0) || out !== refOut) {
      throw new Error(`WASM Mulberry32 mismatch at iter ${i}`);
    }
  }
  if (calc_wpm(250, 60000) !== 50 || calc_acc(18, 20) !== 90) {
    throw new Error('WASM WPM/Acc calculation check failed');
  }

  const view = new Uint16Array(memory.buffer);
  const sClean = 'hello world abc';
  for (let i = 0; i < sClean.length; i++) view[i] = sClean.charCodeAt(i);
  if (needs_normalize(sClean.length) !== 0) throw new Error('Expected clean ASCII -> 0');

  const sKhmer = 'ក\u17C1\u17B6';
  for (let i = 0; i < sKhmer.length; i++) view[i] = sKhmer.charCodeAt(i);
  if (needs_normalize(sKhmer.length) !== 1) throw new Error('Expected Khmer compound -> 1');

  const b64 = Buffer.from(wasmBytes).toString('base64');
  const tsSource = `/* ============================================================
   PK Khmer Type — Hand-Assembled WebAssembly Acceleration Engine
   Auto-generated by scripts/build_wasm_asm.ts (${wasmBytes.length} bytes of WASM v1 bytecode)
   ============================================================ */
(function (global: any) {
  'use strict';

  var WASM_B64 = '${b64}';
  var exportsRef: any = null;
  var u16View: any = null;
  var ready = false;
  var initPromise: any = null;

  function decodeBase64Bytes(b64: any) {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(b64, 'base64'));
    }
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  function hydrateExports(instance: any) {
    if (!instance || !instance.exports) return false;
    exportsRef = instance.exports;
    if (exportsRef.memory && exportsRef.memory.buffer) {
      u16View = new Uint16Array(exportsRef.memory.buffer);
    }
    ready = true;
    return true;
  }

  function initAsm() {
    if (ready && exportsRef) return Promise.resolve(exportsRef);
    if (initPromise) return initPromise;
    if (typeof WebAssembly === 'undefined') return Promise.resolve(null);
    initPromise = (function () {
      try {
        var bytes = decodeBase64Bytes(WASM_B64);
        return WebAssembly.instantiate(bytes).then(function (res: any) {
          hydrateExports(res.instance);
          return exportsRef;
        }).catch(function () {
          return null;
        });
      } catch (_) {
        return Promise.resolve(null);
      }
    })();
    return initPromise;
  }

  // Synchronous warm instantiation where browser/Node allows small WebAssembly.Module (< 4 KiB)
  try {
    if (typeof WebAssembly !== 'undefined' && typeof WebAssembly.Module === 'function' && typeof WebAssembly.Instance === 'function') {
      var mod = new WebAssembly.Module(decodeBase64Bytes(WASM_B64));
      hydrateExports(new WebAssembly.Instance(mod));
    }
  } catch (_) {
    initAsm();
  }

  function mulberry32(seed: any) {
    var a = seed | 0;
    if (ready && exportsRef) {
      var stepFn = exportsRef.mulberry32_step;
      var scramFn = exportsRef.mulberry32_scramble;
      return function () {
        a = stepFn(a);
        return (scramFn(a) >>> 0) / 4294967296;
      };
    }
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function fastWpm(correctChars: any, elapsedMs: any) {
    if (ready && exportsRef) {
      return exportsRef.calc_wpm(correctChars | 0, elapsedMs | 0);
    }
    if (correctChars <= 0 || elapsedMs <= 0) return 0;
    var wpm = Math.round((correctChars / 5) / (elapsedMs / 60000));
    return Math.min(250, Math.max(0, wpm));
  }

  function fastAccuracy(correct: any, total: any) {
    if (ready && exportsRef) {
      return exportsRef.calc_acc(correct | 0, total | 0);
    }
    if (total <= 0) return 100;
    if (correct <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((correct / total) * 100)));
  }

  function fastNeedsNormalize(str: any) {
    if (!str) return false;
    var n = str.length;
    if (ready && exportsRef && u16View && n <= 32768) {
      for (var i = 0; i < n; i++) {
        u16View[i] = str.charCodeAt(i);
      }
      return exportsRef.needs_normalize(n) !== 0;
    }
    for (var j = 0; j < n; j++) {
      var c = str.charCodeAt(j);
      if (c === 0x0D || (c >= 0x17B6 && c <= 0x17C7)) return true;
    }
    return false;
  }

  var api = {
    get ready() { return ready; },
    get backend() { return ready ? 'wasm-bytecode' : 'js-fallback'; },
    get byteLength() { return Math.floor((WASM_B64.length * 3) / 4); },
    init: initAsm,
    mulberry32: mulberry32,
    fastWpm: fastWpm,
    fastAccuracy: fastAccuracy,
    fastNeedsNormalize: fastNeedsNormalize
  };

  if (typeof window !== 'undefined') window.PK_ASM = api;
  if (typeof global !== 'undefined') global.PK_ASM = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (globalThis as Record<string, any>));
`;

  fs.writeFileSync(path.join(ROOT, 'js', 'asm-accel.ts'), tsSource, 'utf8');
  console.log(`Built ${wasmPath} (${wasmBytes.length} bytes) & js/asm-accel.ts cleanly.`);
})();
