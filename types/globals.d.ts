// Shared browser ambient declarations for strict TypeScript global scripts

interface PKWindowEnv {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

interface PKAsmEngine {
  ready: boolean;
  backend: string;
  byteLength: number;
  init: () => Promise<boolean>;
  mulberry32: (seed: number) => () => number;
  fastWpm: (correctChars: number, elapsedMs: number) => number;
  fastAccuracy: (correct: number, total: number) => number;
  fastNeedsNormalize: (str: string) => boolean;
}

interface PKRustBridgeApi {
  init: () => Promise<boolean>;
  readonly backend: string;
  readonly ready: boolean;
  normalizeInput: (text: string) => string;
  splitIntoTypingUnits: (text: string, layoutId?: string) => string[];
  compareTypingSequence: (produced: string, expected: string) => boolean;
  mulberry32: (seed: number) => () => number;
}

interface SupabaseAuthResult {
  data: Record<string, any>;
  error: { message?: string; status?: number } | null;
}

interface SupabaseQueryBuilder {
  select: (columns?: string) => SupabaseQueryBuilder;
  insert: (values: unknown) => SupabaseQueryBuilder;
  upsert: (values: unknown, opts?: Record<string, unknown>) => SupabaseQueryBuilder;
  update: (values: unknown) => SupabaseQueryBuilder;
  delete: () => SupabaseQueryBuilder;
  eq: (col: string, val: unknown) => SupabaseQueryBuilder;
  order: (col: string, opts?: Record<string, unknown>) => SupabaseQueryBuilder;
  limit: (n: number) => SupabaseQueryBuilder;
  single: () => Promise<SupabaseAuthResult>;
  maybeSingle: () => Promise<SupabaseAuthResult>;
  then: Promise<SupabaseAuthResult>["then"];
}

interface SupabaseClientLike {
  auth: {
    getSession: () => Promise<{ data: { session: Record<string, any> | null }; error: unknown }>;
    getUser: () => Promise<{ data: { user: Record<string, any> | null }; error: unknown }>;
    onAuthStateChange: (cb: (event: string, session: Record<string, any> | null) => void) => { data: { subscription: { unsubscribe: () => void } } };
    signInWithPassword: (creds: Record<string, unknown>) => Promise<SupabaseAuthResult>;
    signUp: (creds: Record<string, unknown>) => Promise<SupabaseAuthResult>;
    signInWithOAuth: (opts: Record<string, unknown>) => Promise<SupabaseAuthResult>;
    signOut: () => Promise<{ error: unknown }>;
    updateUser: (attrs: Record<string, unknown>) => Promise<SupabaseAuthResult>;
    resetPasswordForEmail: (email: string, opts?: Record<string, unknown>) => Promise<SupabaseAuthResult>;
  };
  from: (table: string) => SupabaseQueryBuilder;
  storage: {
    from: (bucket: string) => Record<string, (...args: any[]) => Promise<SupabaseAuthResult>>;
  };
  rpc: (fn: string, params?: Record<string, unknown>) => Promise<SupabaseAuthResult>;
}

declare const supabase: {
  createClient: (url: string, key: string, options?: Record<string, unknown>) => SupabaseClientLike;
};

// Three.js UMD global loaded in Documents/ and welcome.html
declare const THREE: Record<string, any>;

// Universal UMD / Node-VM compatibility declarations for browser modules
declare const global: typeof globalThis & Record<string, any>;
declare const module: { exports?: unknown } | undefined;
declare const require: (id: string) => any;
declare const Buffer: { from: (data: string, enc?: string) => Uint8Array & { toString: (enc?: string) => string } };
declare const process: { env?: Record<string, string | undefined> } | undefined;

// Cross-script browser globals exposed across js/*.ts and data/*.ts
declare var LESSONS: Record<string, any>;
declare var LESSON_SETS: Record<string, any>;
declare var LEVELS: any[];
declare var LEVEL_SETS: Record<string, any>;
declare var CURRICULUM_BUNDLE: Record<string, any>;
declare var ENGLISH_ADAPTIVE_WORDS: string[];
declare var KHMER_ADAPTIVE_WORDS: string[];
declare var TOTAL_LESSONS_ALL_LAYOUTS: number;

declare var PK_TRACKER: Record<string, any>;
declare var PK_CUSTOM_LESSONS: Record<string, any>;
declare var PK_ADAPTIVE: Record<string, any>;
declare var PK_REVIEW: Record<string, any>;
declare var PK_FEEDBACK: Record<string, any>;
declare var PK_PROGRESS: Record<string, any>;

declare var activeLessonKey: string | null;
declare var adaptiveActive: boolean;
declare var soundToggle: HTMLButtonElement | null;
declare var statsModal: HTMLElement | null;

declare var adaptiveHandleChar: (...args: any[]) => any;
declare var adaptiveHandleBackspace: (...args: any[]) => any;
declare var stopAdaptive: (...args: any[]) => any;
declare var stopLesson: (...args: any[]) => any;
declare var restartLesson: (...args: any[]) => any;
declare var renderLessonControlsHtml: (...args: any[]) => string;
declare var renderStats: (...args: any[]) => any;
declare var refreshProfileUI: (...args: any[]) => any;
declare var resolveLayout: (id?: string) => Record<string, any>;
declare var playKeySound: (...args: any[]) => any;
declare var playHolographicChime: (...args: any[]) => any;
declare var getAudio: () => AudioContext | null;
declare var setSwitchUI: (el: HTMLElement | null, on: boolean) => void;
declare var showGrandmasterVaultFanfareModal: (...args: any[]) => any;
declare var openLearnMoreHub: (...args: any[]) => any;
declare var updateRaceKeyHighlight: (...args: any[]) => any;

declare var chrome: Record<string, any> | undefined;
declare var firebase: Record<string, any> | undefined;
declare var fbDb: Record<string, any> | undefined;

interface Navigator {
  standalone?: boolean;
}

interface Window {
  __PK_VITE_ENV__?: PKWindowEnv;
  __PK_NO_ENV_FILE?: boolean;
  __IS_REI__?: boolean;
  __IS_REI_SUBDIR__?: boolean;
  __PK_STANDALONE_OFFLINE?: boolean;
  __PK_EMBEDDED_KEYBOARD?: Record<string, unknown>;
  __PK_EMBEDDED_LITERATURE?: Record<string, unknown>;
  __PK_SWARM_CURSOR_LOADED?: boolean;
  PK_ASM?: PKAsmEngine;
  PKRustBridge?: PKRustBridgeApi;
  webkitAudioContext?: typeof AudioContext;
  [key: string]: any;
}

// Allow globalThis dynamic property lookup for UMD global assignments in strict mode
declare var self: Window & typeof globalThis & Record<string, any>;
