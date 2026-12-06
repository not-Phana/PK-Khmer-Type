// Shared Node tooling type declarations for scripts/*.ts & tests/*.test.ts

declare module "vite" {
  export interface ViteUserConfig {
    base?: string;
    plugins?: Array<Record<string, unknown>>;
    [key: string]: unknown;
  }
  export function defineConfig(
    config: ViteUserConfig | ((env: { mode: string }) => ViteUserConfig)
  ): ViteUserConfig;
  export function loadEnv(mode: string, envDir: string, prefixes?: string | string[]): Record<string, string>;
}

// Allow test sandboxes & VM helpers to inspect globals cleanly in strict TS
declare var global: typeof globalThis & Record<string, any>;
declare var window: Record<string, any>;
declare var WebAssembly: any;
declare var normalizeInput: (text: string | null | undefined) => string;
declare var splitIntoTypingUnits: (text: string, layoutId?: string) => string[];
declare var compareTypingSequence: (produced: string, expected: string) => boolean;
declare var tokenizeTextForLayout: (text: string, layoutId?: string) => string[];
declare var seqWords: (...args: any[]) => any;
