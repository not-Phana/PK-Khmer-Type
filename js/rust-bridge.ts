/* ============================================================
   PK Khmer Type — Rust Core Runtime Bridge (WASM + Tauri v2)
   ============================================================ */
(function (global) {
  'use strict';

  let wasmModule: any = null;
  const isTauri = () =>
    typeof window !== 'undefined' &&
    Boolean(window.__TAURI_INTERNALS__ || (window.__TAURI__ && (window.__TAURI__ as any).core));

  async function initWasm(wasmUrl?: any) {
    if (wasmModule) return wasmModule;
    try {
      const targetUrl = wasmUrl || ((window.__IS_REI_SUBDIR__ ? '../' : '') + 'js/wasm/pk_khmer_wasm.js');
      const mod = await import(/* @vite-ignore */ targetUrl);
      if (typeof mod.default === 'function') {
        await mod.default();
      }
      wasmModule = mod;
      return wasmModule;
    } catch (_) {
      return null;
    }
  }

  function normalizeInput(text: any) {
    if (wasmModule && typeof wasmModule.normalize_khmer_input === 'function') {
      return wasmModule.normalize_khmer_input(text == null ? '' : String(text));
    }
    if (typeof global.normalizeInput === 'function') {
      return global.normalizeInput(text);
    }
    return text == null ? '' : String(text);
  }

  function splitIntoTypingUnits(text: any, layoutId: any) {
    if (wasmModule && typeof wasmModule.split_khmer_units === 'function') {
      return Array.from(wasmModule.split_khmer_units(text == null ? '' : String(text), layoutId || 'nida'));
    }
    if (typeof global.splitIntoTypingUnits === 'function') {
      return global.splitIntoTypingUnits(text, layoutId);
    }
    return [];
  }

  function compareTypingSequence(produced: any, expected: any) {
    if (wasmModule && typeof wasmModule.compare_khmer_sequence === 'function') {
      return Boolean(wasmModule.compare_khmer_sequence(produced || '', expected || ''));
    }
    if (typeof global.compareTypingSequence === 'function') {
      return global.compareTypingSequence(produced, expected);
    }
    return produced === expected;
  }

  async function invokeTauri(cmd: any, args: any) {
    if (!isTauri()) return null;
    const invoker = (window.__TAURI__ && (window.__TAURI__ as any).core && (window.__TAURI__ as any).core.invoke)
      || (window.__TAURI_INTERNALS__ && (window.__TAURI_INTERNALS__ as any).invoke);
    if (typeof invoker !== 'function') return null;
    return invoker(cmd, args || {});
  }

  const bridge: any = {
    get backend() {
      if (isTauri()) return 'tauri-v2';
      if (wasmModule) return 'wasm';
      if (typeof window !== 'undefined' && window.PK_ASM && window.PK_ASM.ready) return 'wasm-bytecode';
      return 'js-fallback';
    },
    isTauri,
    initWasm,
    invokeTauri,
    normalizeInput,
    splitIntoTypingUnits,
    compareTypingSequence,
  };

  if (typeof window !== 'undefined') {
    window.PKRustBridge = bridge;
    if (window.__PK_USE_WASM__ === true) {
      initWasm();
    }
  }
  if (typeof global !== 'undefined') {
    global.PKRustBridge = bridge;
  }
})(typeof window !== 'undefined' ? window : (globalThis as Record<string, any>));
