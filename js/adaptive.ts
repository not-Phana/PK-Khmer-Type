/* ============================================================
   PK Khmer Type — Phase 8 Adaptive Typing Practice
   ============================================================
   An intelligent, additive personal typing trainer that:
   - Observes learner keystrokes in real time
   - Tracks unit-level performance across multiple signals
     (accuracy, response time, error frequency, recent trends)
   - Evaluates performance states with evidence guardrails
     (locked, active, strong, needs-practice, weak, improving, focus)
   - Dynamically generates natural words using ONLY unlocked letters
   - Weights weak and newly unlocked letters higher while keeping
     strong letters present in rotation
   - Gradually unlocks new letters upon sustained mastery
   - Measures before vs after improvement
   - Completely isolates English US, Khmer NiDA, and Standard Khmer
   - 100% offline, privacy-first, zero telemetry
   ============================================================ */

(function(global){
  'use strict';

  const STORAGE_KEY = 'pk_adaptive_state_v1';
  const VALID_LAYOUTS = ['english', 'nida', 'standard'];
  const KHMER_COMPOUND_VOWELS = (typeof window !== 'undefined' && window.KHMER_COMPOUND_VOWELS) || (typeof global !== 'undefined' && global.KHMER_COMPOUND_VOWELS) || ['\u17BB\u17C6', '\u17BB\u17C7', '\u17B6\u17C6', '\u17C1\u17C7', '\u17C4\u17C7'];

  function getTypingUnits(text: any, layoutId: any) {
    if (typeof global !== 'undefined' && typeof global.splitIntoTypingUnits === 'function') {
      return global.splitIntoTypingUnits(text, layoutId);
    }
    if (typeof splitIntoTypingUnits === 'function') {
      return splitIntoTypingUnits(text, layoutId);
    }
    if (typeof window !== 'undefined' && typeof window.splitIntoTypingUnits === 'function') {
      return window.splitIntoTypingUnits(text, layoutId);
    }
    if (!text) return [];
    const normFn = (typeof global !== 'undefined' && typeof global.normalizeInput === 'function')
      ? global.normalizeInput
      : (typeof normalizeInput === 'function' ? normalizeInput : (typeof window !== 'undefined' && typeof window.normalizeInput === 'function' ? window.normalizeInput : null));
    const normalized = normFn ? normFn(text) : String(text).normalize('NFD');
    const units: any[] = [];
    let i = 0;
    while (i < normalized.length) {
      if ((layoutId === 'nida' || layoutId === 'standard') && i + 1 < normalized.length) {
        const pair = normalized.slice(i, i + 2);
        if (KHMER_COMPOUND_VOWELS.includes(pair)) {
          units.push(pair);
          i += 2;
          continue;
        }
      }
      const code = normalized.codePointAt(i) ?? 0;
      const ch: any = String.fromCodePoint(code);
      units.push(ch);
      i += ch.length;
    }
    return units;
  }

  // Letter / logical typing unit progressions
  const PROGRESSIONS = {
    // English US progression specified by user:
    // E N I A R L T O S U D Y C G H P M K B W F Z V X Q J
    english: [
      'e', 'n', 'i', 'a', 'r', 'l',
      't', 'o', 's', 'u', 'd', 'y',
      'c', 'g', 'h', 'p', 'm', 'k',
      'b', 'w', 'f', 'z', 'v', 'x',
      'q', 'j'
    ],
    // Khmer NiDA progressive logical typing units:
    // Home row anchors -> vowels -> consonants -> coengs -> compound units
    nida: [
      'ថ', 'ក', 'ដ', 'ង', 'ហ', 'ស', 'ល', 'ញ', 'ា', 'ើ',
      'េ', 'រ', 'ត', 'យ', 'ុ', 'ិ', 'ោ', 'ច', 'វ', 'ប',
      'ន', 'ម', '់', '។', 'ខ', 'ឆ', 'ផ', 'ឋ', 'ៀ', 'ឹ',
      'ុំ', '្', 'គ', 'ជ', 'ទ', 'ធ', 'ភ', 'ឌ', 'ណ', 'អ',
      'ី', 'ូ', 'ែ', 'ៃ', 'ួ', 'ៅ', 'ាំ', 'ំ', 'ះ', 'ៗ',
      '៉', '៊', '៍', '៏', '័', '៌', '៛'
    ],
    // Standard Khmer layout progression
    standard: [
      'ថ', 'ក', 'ដ', 'ង', 'ហ', 'ស', 'ល', 'ញ', 'ា', 'ើ',
      'េ', 'រ', 'ត', 'យ', 'ុ', 'ិ', 'ោ', 'ច', 'វ', 'ប',
      'ន', 'ម', '់', '។', 'ខ', 'ឆ', 'ផ', 'ឋ', 'ៀ', 'ឹ',
      'ុំ', '្', 'គ', 'ជ', 'ទ', 'ធ', 'ភ', 'ឌ', 'ណ', 'អ',
      'ី', 'ូ', 'ែ', 'ៃ', 'ួ', 'ៅ', 'ាំ', 'ំ', 'ះ', 'ៗ',
      '៉', '៊', '៍', '៏', '័', '៌', '៛'
    ]
  };

  // Initial active sets (Stage 1)
  const INITIAL_ACTIVE_SETS = {
    english: ['e', 'n', 'i', 'a', 'r', 'l'],
    nida: ['ថ', 'ក', 'ដ', 'ង', 'ហ', 'ស', 'ល', 'ញ', 'ា', 'ើ'],
    standard: ['ថ', 'ក', 'ដ', 'ង', 'ហ', 'ស', 'ល', 'ញ', 'ា', 'ើ']
  };

  // Performance evaluation thresholds
  const CONFIG = {
    targetCompletionUnitsPerLetter: 20, // 20 correct typing units required for 100% completion per letter (Hard Rule 13)
    minEvidenceAttempts: 4,      // Must have >= 4 attempts before classifying as weak/needs-practice
    minUnlockAttemptsPerUnit: 20,// All active units must reach 20 units (100% completion) to unlock next
    minStageSessions: 2,         // Must complete at least 2 sessions in stage before next unlocks
    strongAccuracyThreshold: 92, // >= 92% accuracy -> Strong (GREEN)
    needsPracticeThreshold: 80,  // 80% to 91% -> Needs Practice (YELLOW)
    weakAccuracyThreshold: 80,   // < 80% -> Weak (RED)
    slowResponseRatio: 1.5,      // > 1.5x average response time -> Needs Practice
    unlockMinAvgAccuracy: 90,    // Unlocked active units must average >= 90%
    maxRecentAttempts: 10,       // Sliding window for recent accuracy & trend
    defaultDrillWords: 16,       // Standard adaptive drill length in words
    weightWeak: 4.0,             // Weak letters appear 4x more frequently
    weightNew: 3.5,              // Newly unlocked letter appears 3.5x more frequently
    weightNeedsPractice: 2.2,    // Needs practice appears 2.2x more frequently
    weightStrong: 1.0            // Strong letters stay present at base rate
  };

  /* ---------- Deterministic PRNG (Mulberry32) ---------- */
  function mulberry32(a: any) {
    const asm = (typeof window !== 'undefined' && window.PK_ASM) || (typeof global !== 'undefined' && global.PK_ASM);
    if (asm && asm.ready && typeof asm.mulberry32 === 'function') {
      return asm.mulberry32(a);
    }
    return function() {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- Normalize Layout ID ---------- */
  function normalizeLayout(id: any) {
    if (!id) return 'english';
    const clean = String(id).toLowerCase().trim();
    if (clean === 'en' || clean === 'us' || clean === 'english') return 'english';
    if (clean === 'nida' || clean === 'khmer-nida') return 'nida';
    return 'standard';
  }

  /* ---------- State Persistence ---------- */
  function getFreshState(layoutId: any) {
    const l = normalizeLayout(layoutId);
    const initial = (INITIAL_ACTIVE_SETS[l] || INITIAL_ACTIVE_SETS.english).slice();
    return {
      version: '1.0.0',
      layoutId: l,
      stage: 1,
      stageSessions: 0,
      unlockedUnits: initial,
      focusUnit: null,
      newlyUnlockedUnit: null,
      sessionsCompleted: 0,
      totalUnitsTyped: 0,
      unitStats: {},
      sessionHistory: []
    };
  }

  function loadAllAdaptiveStates() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {
      console.warn('PK_ADAPTIVE: load state error', e);
    }
    return {
      english: getFreshState('english'),
      nida: getFreshState('nida'),
      standard: getFreshState('standard')
    };
  }

  function saveAllAdaptiveStates(states: any) {
    if (typeof window !== 'undefined' && window.__isResettingProgress) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(states));
    } catch (e) {
      console.warn('PK_ADAPTIVE: save state error', e);
    }
  }

  function sanitizeAdaptiveState(layoutId: any, state: any) {
    if (!state || !Array.isArray(state.unlockedUnits)) return;
    const l = normalizeLayout(layoutId);
    const initial = (INITIAL_ACTIVE_SETS[l] || INITIAL_ACTIVE_SETS.english).slice();
    const progression = PROGRESSIONS[l] || PROGRESSIONS.english;

    // Retain initial active set
    const validUnlocked: any[] = [];
    for (const u of state.unlockedUnits) {
      if (initial.includes(u) && !validUnlocked.includes(u)) {
        validUnlocked.push(u);
      }
    }
    for (const u of initial) {
      if (!validUnlocked.includes(u)) validUnlocked.push(u);
    }

    // Sequentially verify each subsequent letter beyond initial set:
    // It can ONLY remain unlocked if ALL preceding letters in validUnlocked have reached 100% completion!
    for (let i = initial.length; i < progression.length; i++) {
      const candidate = progression[i];
      if (!state.unlockedUnits.includes(candidate)) {
        break; // Stop at first locked letter in sequential progression
      }
      let allPrecedingMastered = true;
      for (const req of validUnlocked) {
        const reqState = getUnitState(l, req, state);
        const reqStat = (state.unitStats && state.unitStats[req]) || {};
        const reqTarget = reqState.targetUnits || CONFIG.targetCompletionUnitsPerLetter || 20;
        const isMastered = reqStat.everMastered || (reqState.completedUnits >= reqTarget && reqState.completion === 100);
        if (!isMastered) {
          allPrecedingMastered = false;
          break;
        }
      }
      if (allPrecedingMastered) {
        validUnlocked.push(candidate);
      } else {
        // Preceding letter is incomplete (< 100%); relock candidate and all subsequent
        break;
      }
    }

    state.unlockedUnits = validUnlocked;
    state.stage = Math.max(1, validUnlocked.length - initial.length + 1);
    if (state.newlyUnlockedUnit && !validUnlocked.includes(state.newlyUnlockedUnit)) {
      state.newlyUnlockedUnit = null;
    }
    if (state.focusUnit && !validUnlocked.includes(state.focusUnit)) {
      state.focusUnit = null;
    }
  }

  function loadAdaptiveState(layoutId: any) {
    const l = normalizeLayout(layoutId);
    const all = loadAllAdaptiveStates();
    if (!all[l] || !all[l].unlockedUnits) {
      all[l] = getFreshState(l);
      saveAllAdaptiveStates(all);
    } else {
      const prevCount = all[l].unlockedUnits.length;
      sanitizeAdaptiveState(l, all[l]);
      if (all[l].unlockedUnits.length !== prevCount) {
        saveAllAdaptiveStates(all);
      }
    }
    return all[l];
  }

  function saveAdaptiveState(layoutId: any, state: any) {
    const l = normalizeLayout(layoutId);
    const all = loadAllAdaptiveStates();
    all[l] = state;
    saveAllAdaptiveStates(all);
  }

  function resetAdaptiveState(layoutId: any) {
    if (!layoutId) {
      saveAllAdaptiveStates({});
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch (e) {}
      return {};
    }
    const l = normalizeLayout(layoutId);
    const all = loadAllAdaptiveStates();
    all[l] = getFreshState(l);
    saveAllAdaptiveStates(all);
    return all[l];
  }

  /* ---------- Vocabulary Access ---------- */
  function getVocabList(layoutId: any) {
    const l = normalizeLayout(layoutId);
    if (l === 'english') {
      if (typeof global.ENGLISH_ADAPTIVE_WORDS !== 'undefined' && Array.isArray(global.ENGLISH_ADAPTIVE_WORDS)) {
        return global.ENGLISH_ADAPTIVE_WORDS;
      }
      try {
        const mod = require('../data/adaptive-vocab.js');
        if (mod && mod.ENGLISH_ADAPTIVE_WORDS) return mod.ENGLISH_ADAPTIVE_WORDS;
      } catch (e) {}
      return ['air', 'alien', 'all', 'an', 'are', 'area', 'ear', 'earn', 'era', 'ill', 'in', 'inn', 'inner', 'lane', 'lean', 'liar', 'lie', 'line', 'linen', 'nail', 'near', 'rail', 'rain', 'ran', 'rare', 'real', 'rear', 'rein', 'learn', 'linear', 'aerial', 'arena'];
    }

    // Khmer vocab
    if (typeof global.KHMER_ADAPTIVE_WORDS !== 'undefined' && Array.isArray(global.KHMER_ADAPTIVE_WORDS)) {
      return global.KHMER_ADAPTIVE_WORDS;
    }
    try {
      const mod = require('../data/adaptive-vocab.js');
      if (mod && mod.KHMER_ADAPTIVE_WORDS) return mod.KHMER_ADAPTIVE_WORDS;
    } catch (e) {}
    return ['អាវ', 'តា', 'យាយ', 'មាន', 'ខាន', 'បាន', 'ចាន', 'តារា', 'កាច', 'សាលា', 'កាក់', 'ដាក់', 'កូន', 'ដើរ', 'ឆាប់', 'ភ្នំ', 'ទៅ', 'មក', 'រត់', 'យូរ', 'ទិញ', 'ពីរ', 'ដេក', 'ដែក', 'ស្គាល់', 'ស្អាត', 'កម្ពុជា', 'បញ្ជី', 'សង្ឃ', 'សម្បត្តិ', 'ត្រី', 'ក្រៅ', 'ខ្លា', 'ឆ្កែ', 'ផ្លូវ', 'ម្ហូប', 'ស្ងួត', 'ក្បាល', 'ញាតិ', 'ញញឹម', 'អ្នក', 'អាន'];
  }

  /* ---------- Multi-Signal Performance State Classifier ---------- */
  function getLayoutAverageResponseMs(layoutId: any, state: any) {
    const l = normalizeLayout(layoutId);
    const s = state || loadAdaptiveState(l);
    let totalMs = 0;
    let count = 0;
    for (const u in s.unitStats) {
      const st = s.unitStats[u];
      if (st && st.avgResponseMs && st.attempts >= 3) {
        totalMs += st.avgResponseMs;
        count++;
      }
    }
    return count > 0 ? (totalMs / count) : 350; // default baseline 350ms
  }

  /* ---------- Keyboard & Finger Awareness ---------- */
  const FINGER_DISPLAY_NAMES: Record<string, any> = {
    lp: 'Left pinky finger',
    lr: 'Left ring finger',
    lm: 'Left middle finger',
    li: 'Left index finger',
    lt: 'Left thumb',
    rt: 'Right thumb',
    ri: 'Right index finger',
    rm: 'Right middle finger',
    rr: 'Right ring finger',
    rp: 'Right pinky finger'
  };

  const DEFAULT_KEY_FINGER = {
    grave:'lp', k1:'lp', k2:'lr', k3:'lm', k4:'li', k5:'li',
    k6:'ri', k7:'ri', k8:'rm', k9:'rr', k0:'rp', minus:'rp', equal:'rp', backspace:'rp',
    tab:'lp', q:'lp', w:'lr', e:'lm', r:'li', t:'li', y:'ri', u:'ri', i:'rm', o:'rr',
    p:'rp', bracketL:'rp', bracketR:'rp', enter:'rp',
    caps:'lp', a:'lp', s:'lr', d:'lm', f:'li', g:'li', h:'ri', j:'ri', k:'rm', l:'rr',
    semicolon:'rp', quote:'rp', backslash:'rp',
    shiftL:'lp', extra:'lp', z:'lp', x:'lr', c:'lm', v:'li', b:'li', n:'ri', m:'ri',
    comma:'rm', period:'rr', slash:'rp', shiftR:'rp',
    ctrlL:'lt', win:'lp', alt:'lt', space:'rt', altgr:'rt', ctrlR:'rp'
  };

  function resolveKeyAndFinger(layoutId: any, unit: any) {
    if (!unit) return { keyId: 'unknown', layer: 'base', finger: 'unknown', fingerName: 'Finger' };
    let keyId = String(unit).toLowerCase();
    let layer = 'base';
    if (typeof global.resolveCharLocation === 'function') {
      try {
        const loc = global.resolveCharLocation(unit);
        if (loc) {
          keyId = loc.id;
          layer = loc.layer || 'base';
        }
      } catch (e) {}
    }
    let finger = 'unknown';
    const kf = (typeof global.window !== 'undefined' && global.window.KEY_FINGER) ||
               (typeof global.KEY_FINGER !== 'undefined' ? global.KEY_FINGER : null) ||
               DEFAULT_KEY_FINGER;
    if (kf && (kf as Record<string, any>)[keyId]) {
      finger = (kf as Record<string, any>)[keyId];
    } else if (typeof global.resolveFinger === 'function') {
      try {
        finger = global.resolveFinger(keyId);
      } catch (e) {}
    }
    const fingerName = FINGER_DISPLAY_NAMES[finger] || 'Finger';
    return { keyId, layer, finger, fingerName };
  }

  /**
   * Classify unit state using multi-signal evidence:
   * Returns: { unit, keyId, finger, fingerName, state, accuracy, attempts, mistakes, avgResponseMs, recentAccuracy, trend, label, priorityLevel, priorityScore }
   * States: 'locked' | 'active' | 'strong' | 'normal' | 'needs-practice' | 'weak' | 'improving' | 'focus'
   */
  function getUnitState(layoutId: any, unit: any, explicitState: any) {
    const l = normalizeLayout(layoutId);
    const s = explicitState || loadAdaptiveState(l);
    const unlockedSet = new Set((s.unlockedUnits || []).map((u: any) => u.toLowerCase()));
    const uLower = String(unit).toLowerCase();
    const loc = resolveKeyAndFinger(l, unit);

    if (!unlockedSet.has(uLower)) {
      return {
        unit: unit,
        keyId: loc.keyId,
        layer: loc.layer,
        finger: loc.finger,
        fingerName: loc.fingerName,
        state: 'locked',
        label: 'Locked',
        isUnlocked: false,
        completion: 0,
        completedUnits: 0,
        targetUnits: CONFIG.targetCompletionUnitsPerLetter || 20,
        accuracy: 0,
        attempts: 0,
        mistakes: 0,
        avgResponseMs: 0,
        recentAccuracy: 0,
        trend: 0,
        priorityLevel: 'none',
        priorityScore: 0
      };
    }

    const st = (s && s.unitStats && s.unitStats[uLower]) || {
      attempts: 0,
      mistakes: 0,
      correct: 0,
      completedUnits: 0,
      recentAttempts: [],
      avgResponseMs: 0,
      lastPracticed: null
    };

    // Lookup Phase 7 cumulative progress if available
    let p7Attempts = 0;
    let p7Mistakes = 0;
    let p7AvgMs = 0;
    let p7Recent: any[] = [];
    if (typeof global.PK_PROGRESS !== 'undefined') {
      try {
        if (typeof global.PK_PROGRESS.getAllCharsProgress === 'function') {
          const chars = global.PK_PROGRESS.getAllCharsProgress(l);
          const chData = chars ? (chars[unit] || chars[uLower]) : null;
          if (chData) {
            p7Attempts = chData.attempts || 0;
            p7Mistakes = chData.incorrect || 0;
            p7AvgMs = chData.avgResponseTimeMs || 0;
            if (chData.recentPerformance && Array.isArray(chData.recentPerformance)) {
              p7Recent = chData.recentPerformance;
            }
          }
        }
      } catch (e) {}
    }

    const adaptiveAttempts = st.attempts || 0;
    const adaptiveMistakes = st.mistakes || 0;
    const adaptiveCorrect = st.correct !== undefined ? st.correct : Math.max(0, adaptiveAttempts - adaptiveMistakes);
    const hasAdaptiveAttempts = adaptiveAttempts > 0;

    const attempts = hasAdaptiveAttempts ? adaptiveAttempts : p7Attempts;
    const mistakes = hasAdaptiveAttempts ? adaptiveMistakes : p7Mistakes;
    const correct = hasAdaptiveAttempts ? adaptiveCorrect : Math.max(0, attempts - mistakes);
    const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : 100;
    let avgResponseMs = hasAdaptiveAttempts ? (st.avgResponseMs || 0) : (p7AvgMs || 0);
    const layoutAvgMs = getLayoutAverageResponseMs(l, s);

    // Completion percentage (Strict 100% unlock, dynamic +2%/+3% / -1%..-4%)
    const targetUnits = CONFIG.targetCompletionUnitsPerLetter || 20;
    let completion = 0;
    let completedUnits = 0;
    if (st.completion !== undefined) {
      completion = Math.min(100, Math.max(0, Math.round(st.completion)));
      completedUnits = Math.min(targetUnits, Math.floor((completion / 100) * targetUnits));
    } else if (st.completedUnits !== undefined) {
      completedUnits = Math.min(targetUnits, Math.max(0, st.completedUnits));
      completion = Math.min(100, Math.floor((completedUnits / targetUnits) * 100));
    } else {
      completedUnits = Math.min(targetUnits, Math.max(0, st.correct || 0));
      completion = Math.min(100, Math.floor((completedUnits / targetUnits) * 100));
    }

    // Dynamic Mastery Score (Speed-dependent on correct, -3% on mistake)
    let score = 0;
    if (typeof st.score === 'number') {
      score = Math.min(100, Math.max(0, Math.round(st.score)));
    } else if (st.everMastered || completion >= 100) {
      score = 100;
    } else {
      score = completion;
    }

    // Calculate recent window accuracy and trend
    const recent = (st.recentAttempts && st.recentAttempts.length > 0)
      ? st.recentAttempts
      : p7Recent;
    let recentAccuracy = accuracy;
    let recentMistakes = 0;
    if (recent.length > 0) {
      const recentCorrect = recent.filter(Boolean).length;
      recentAccuracy = Math.round((recentCorrect / recent.length) * 100);
      recentMistakes = recent.length - recentCorrect;
    }
    const trend = recentAccuracy - accuracy;

    // Check focus
    const isFocus = (s.focusUnit && s.focusUnit.toLowerCase() === uLower);
    const isNewlyUnlocked = (s.newlyUnlockedUnit && s.newlyUnlockedUnit.toLowerCase() === uLower);

    // Priority score calculation (Deterministic, Explainable)
    let priorityScore = 0;
    if (attempts >= CONFIG.minEvidenceAttempts) {
      if (accuracy < 70) priorityScore += 120 + (70 - accuracy) * 2.5;
      else if (accuracy < 80) priorityScore += 75 + (80 - accuracy) * 2;
      else if (accuracy < 88) priorityScore += 40 + (88 - accuracy) * 1.5;
      else if (accuracy < 92) priorityScore += 15;

      priorityScore += recentMistakes * 10;
      if (avgResponseMs > layoutAvgMs * 1.3 && avgResponseMs > 0) {
        priorityScore += Math.min(25, Math.round(((avgResponseMs - layoutAvgMs) / 100) * 8));
      }
      if (trend < -5) priorityScore += Math.min(20, Math.abs(trend));
      if (isNewlyUnlocked && attempts < 8) priorityScore += 55;
    } else {
      if (isNewlyUnlocked) priorityScore += 50;
      else if (attempts === 0) priorityScore += 20;
      else priorityScore += 10;
    }

    let priorityLevel = 'none';
    if (priorityScore >= 80) priorityLevel = 'very high';
    else if (priorityScore >= 50) priorityLevel = 'high';
    else if (priorityScore >= 25) priorityLevel = 'moderate';
    else if (priorityScore > 0) priorityLevel = 'low';

    // State determination
    let finalState = 'active';
    let label = 'Active';

    if (attempts === 0 || attempts < CONFIG.minEvidenceAttempts) {
      finalState = isFocus ? 'focus' : 'active';
      label = isFocus ? 'Focus' : 'Active';
      return {
        unit: unit,
        keyId: loc.keyId,
        layer: loc.layer,
        finger: loc.finger,
        fingerName: loc.fingerName,
        state: finalState,
        label: label,
        isUnlocked: true,
        isNewlyUnlocked: isNewlyUnlocked,
        completion: completion,
        completedUnits: completedUnits,
        targetUnits: targetUnits,
        score: score,
        accuracy: accuracy,
        attempts: attempts,
        adaptiveAttempts: adaptiveAttempts,
        mistakes: mistakes,
        avgResponseMs: avgResponseMs,
        recentAccuracy: recentAccuracy,
        trend: trend,
        insufficientEvidence: true,
        priorityScore: priorityScore,
        priorityLevel: priorityLevel,
        priority: priorityLevel.replace(/\s+/g, '-')
      };
    }

    if (recent.length >= 3 && trend >= 10 && accuracy < CONFIG.needsPracticeThreshold && recentAccuracy >= 80) {
      finalState = 'improving';
      label = 'Improving';
    } else if (accuracy < CONFIG.weakAccuracyThreshold || recentMistakes >= 3) {
      finalState = 'weak';
      label = 'Weak';
    } else if (accuracy < CONFIG.strongAccuracyThreshold || (avgResponseMs > layoutAvgMs * CONFIG.slowResponseRatio && attempts >= 5)) {
      finalState = 'needs-practice';
      label = 'Needs Practice';
    } else if (accuracy >= CONFIG.strongAccuracyThreshold) {
      finalState = 'strong';
      label = 'Strong';
    } else {
      finalState = 'normal';
      label = 'Normal';
    }

    if (isFocus) {
      finalState = 'focus';
      label = 'Focus';
    }

    return {
      unit: unit,
      keyId: loc.keyId,
      layer: loc.layer,
      finger: loc.finger,
      fingerName: loc.fingerName,
      state: finalState,
      label: label,
      isUnlocked: true,
      isNewlyUnlocked: isNewlyUnlocked,
      completion: completion,
      completedUnits: completedUnits,
      targetUnits: targetUnits,
      score: score,
      accuracy: accuracy,
      attempts: attempts,
      adaptiveAttempts: adaptiveAttempts,
      mistakes: mistakes,
      avgResponseMs: avgResponseMs,
      recentAccuracy: recentAccuracy,
      trend: trend,
      insufficientEvidence: false,
      priorityScore: priorityScore,
      priorityLevel: priorityLevel,
      priority: priorityLevel.replace(/\s+/g, '-')
    };
  }

  function getAllUnitsStatus(layoutId: any) {
    const l = normalizeLayout(layoutId);
    const progression = PROGRESSIONS[l] || PROGRESSIONS.english;
    const s = loadAdaptiveState(l);
    return progression.map(u => getUnitState(l, u, s));
  }

  /* ---------- Weak-Key Focus System Analyzer ---------- */
  function evaluateWeaknesses(layoutId: any, explicitState?: any) {
    const l = normalizeLayout(layoutId);
    const s = explicitState || loadAdaptiveState(l);
    const unlockedUnits = (s.unlockedUnits || INITIAL_ACTIVE_SETS[l]).slice();

    const evaluated = unlockedUnits.map((u: any) => getUnitState(l, u, s));

    // Sort active units by priority score descending
    const sorted = evaluated.slice().sort((a: any, b: any) => b.priorityScore - a.priorityScore);

    // Filter units that have genuine weakness evidence (attempts >= minEvidenceAttempts)
    const struggling = sorted.filter((u: any) => !u.insufficientEvidence && (u.state === 'weak' || u.state === 'needs-practice' || u.priorityScore >= 35));

    // Primary focus determination:
    // 1. If newlyUnlockedUnit is set and incomplete, it has highest focus priority
    let focus = null;
    if (s.newlyUnlockedUnit) {
      const newUnitState = evaluated.find((u: any) => u.unit.toLowerCase() === s.newlyUnlockedUnit.toLowerCase());
      if (newUnitState && newUnitState.completion < 100) {
        focus = newUnitState;
      }
    }
    // 2. Struggling units (weak / needs-practice with sufficient evidence)
    if (!focus && struggling.length > 0) {
      focus = struggling[0];
    } else if (!focus && s.focusUnit) {
      const explicit = evaluated.find((u: any) => u.unit.toLowerCase() === s.focusUnit.toLowerCase());
      if (explicit) focus = explicit;
    }

    // Needs practice: other weak / needs-practice units
    const needsPractice = sorted.filter((u: any) => (!focus || u.unit !== focus.unit) && !u.insufficientEvidence && (u.state === 'weak' || u.state === 'needs-practice' || u.priorityScore >= 25));
    const weakList = sorted.filter((u: any) => !u.insufficientEvidence && (u.state === 'weak' || u.priorityScore >= 70));
    const strong = evaluated.filter((u: any) => u.state === 'strong');
    const improving = evaluated.filter((u: any) => u.state === 'improving');

    // Finger pattern detection: check if 2+ weak/needs-practice units share a finger
    const allStruggling = [focus, ...needsPractice].filter(Boolean);
    const fingerBuckets: Record<string, any> = {};
    allStruggling.forEach(u => {
      if (u.finger && u.finger !== 'unknown') {
        if (!fingerBuckets[u.finger]) fingerBuckets[u.finger] = { name: u.fingerName, keys: [] };
        fingerBuckets[u.finger].keys.push(u.unit.toUpperCase());
      }
    });

    let fingerPattern = null;
    for (const f in fingerBuckets) {
      if (fingerBuckets[f].keys.length >= 2) {
        fingerPattern = {
          finger: f,
          fingerName: fingerBuckets[f].name,
          keys: fingerBuckets[f].keys,
          message: `${fingerBuckets[f].name} needs additional practice.`
        };
        break;
      }
    }

    return {
      layoutId: l,
      stage: s.stage || 1,
      focus: focus,
      primaryFocus: focus,
      needsPractice: needsPractice,
      weakList: weakList,
      strong: strong,
      improving: improving,
      fingerPattern: fingerPattern,
      allUnits: evaluated
    };
  }

  function getWeakKeyFocus(layoutId: any) {
    return evaluateWeaknesses(layoutId);
  }

  /* Explainable Recommendations Engine */
  function getRecommendationExplanation(layoutId: any, explicitState?: any) {
    const l = normalizeLayout(layoutId);
    const w = evaluateWeaknesses(l, explicitState);
    const s = explicitState || loadAdaptiveState(l);

    if (s.newlyUnlockedUnit) {
      const u = (w.allUnits || []).find((x: any) => x.unit.toLowerCase() === s.newlyUnlockedUnit.toLowerCase());
      if (u && u.completion < 100) {
        return {
          code: 'new_letter',
          reasonEn: `Targeting newly introduced character "${u.unit}" (${u.completedUnits}/${u.targetUnits} required for mastery).`,
          reasonKm: `កំពុងហ្វឹកហាត់តួអក្សរដែលទើបតែដោះសោថ្មី "${u.unit}" (${u.completedUnits}/${u.targetUnits} ដើម្បីស្ទាត់ជំនាញ)។`,
          targetUnit: u.unit,
          confidence: 'high'
        };
      }
    }

    if (w.focus && !w.focus.insufficientEvidence && (w.focus.state === 'weak' || w.focus.priorityScore >= 35)) {
      const acc = Math.round(w.focus.accuracy || 0);
      const attempts = w.focus.attempts || 0;
      return {
        code: 'weak_key',
        reasonEn: `Practice recommended: "${w.focus.unit}" showed lower accuracy (${acc}% over ${attempts} attempts).`,
        reasonKm: `ការណែនាំ៖ "${w.focus.unit}" មានកម្រិតសុក្រឹតភាពទាប (${acc}% ក្នុងចំណោមការវាយ ${attempts} ដង)។`,
        targetUnit: w.focus.unit,
        confidence: attempts >= 8 ? 'high' : 'moderate'
      };
    }

    if (w.fingerPattern) {
      return {
        code: 'finger_coordination',
        reasonEn: `Finger coordination: ${w.fingerPattern.fingerName} has multiple struggling keys (${w.fingerPattern.keys.join(', ')}).`,
        reasonKm: `ការសម្របសម្រួលម្រាមដៃ៖ ${w.fingerPattern.fingerName} មានគ្រាប់ចុចជាច្រើនដែលត្រូវហ្វឹកហាត់ (${w.fingerPattern.keys.join(', ')})។`,
        targetUnit: w.fingerPattern.keys[0],
        confidence: 'high'
      };
    }

    const lowDataUnits = (w.allUnits || []).filter((u: any) => u.isUnlocked && u.attempts < (CONFIG.minEvidenceAttempts || 4));
    if (lowDataUnits.length > 0) {
      const u = lowDataUnits[0];
      return {
        code: 'insufficient_data',
        reasonEn: `Need more practice: Complete at least ${CONFIG.minEvidenceAttempts || 4} attempts on "${u.unit}" before evaluating weakness.`,
        reasonKm: `ត្រូវការហ្វឹកហាត់បន្ថែម៖ វាយយ៉ាងតិច ${CONFIG.minEvidenceAttempts || 4} ដងលើ "${u.unit}" មុនពេលវាយតម្លៃ។`,
        targetUnit: u.unit,
        confidence: 'insufficient'
      };
    }

    if (w.strong && w.strong.length > 0 && (!w.needsPractice || w.needsPractice.length === 0)) {
      return {
        code: 'mastery_advancement',
        reasonEn: `Accuracy is high (over ${CONFIG.strongAccuracyThreshold}%). Advancing drill length and speed rhythm.`,
        reasonKm: `ភាពសុក្រឹតខ្ពស់ (លើសពី ${CONFIG.strongAccuracyThreshold}%)។ បន្តទៅកាន់ល្បឿន និងចង្វាក់ថ្មី។`,
        targetUnit: null,
        confidence: 'high'
      };
    }

    return {
      code: 'general_flow',
      reasonEn: 'Consolidating home row flow and muscle memory across current active keys.',
      reasonKm: 'ពង្រឹងចង្វាក់ម្រាមដៃ និងការចងចាំសាច់ដុំលើគ្រាប់ចុចសកម្មទាំងអស់។',
      targetUnit: null,
      confidence: 'moderate'
    };
  }

  /* ---------- Controlled Letter Unlocking Logic ---------- */
  /**
   * Evaluates completion across current active units.
   * Hard Rules 10-13:
   * A new letter can unlock ONLY when every currently required active letter has reached 100% completion.
   * 99% completion must NOT unlock the next letter.
   * 100% completion MUST unlock the next letter when all active letters are complete.
   */
  function checkCanUnlockNext(layoutId: any) {
    const l = normalizeLayout(layoutId);
    const s = loadAdaptiveState(l);
    const progression = PROGRESSIONS[l] || PROGRESSIONS.english;
    const active = s.unlockedUnits || [];

    if (active.length >= progression.length) {
      return { canUnlock: false, reason: 'All letters in progression already unlocked' };
    }

    const requiredUnits = CONFIG.targetCompletionUnitsPerLetter || 20;

    for (const u of active) {
      const uState = getUnitState(l, u, s);
      const isComplete = (uState.completedUnits >= requiredUnits) && (uState.completion === 100);
      if (!isComplete) {
        return {
          canUnlock: false,
          reason: `Letter "${u.toUpperCase()}" is at ${uState.completion}% completion (${uState.completedUnits}/${requiredUnits}). Every active letter must reach 100% completion to unlock the next letter.`
        };
      }
    }

    const nextIndex = active.length;
    const nextUnit = progression[nextIndex];
    return { canUnlock: true, nextUnit: nextUnit, currentStage: s.stage || 1 };
  }

  function unlockNextLetter(layoutId: any) {
    const l = normalizeLayout(layoutId);
    const check = checkCanUnlockNext(l);
    if (!check.canUnlock || !check.nextUnit) return { unlocked: false, reason: check.reason };

    const s = loadAdaptiveState(l);
    s.unlockedUnits.push(check.nextUnit);
    s.newlyUnlockedUnit = check.nextUnit;
    s.focusUnit = check.nextUnit;
    s.stage = (s.stage || 1) + 1;
    s.stageSessions = 0;

    // Newly unlocked letter starts at 0/20 (0% completion)
    const nextULower = check.nextUnit.toLowerCase();
    if (!s.unitStats[nextULower]) {
      s.unitStats[nextULower] = {
        attempts: 0,
        mistakes: 0,
        correct: 0,
        completedUnits: 0,
        completion: 0,
        score: 0,
        recentAttempts: [],
        avgResponseMs: 0,
        lastPracticed: null
      };
    } else {
      s.unitStats[nextULower].completedUnits = 0;
      s.unitStats[nextULower].completion = 0;
      s.unitStats[nextULower].score = 0;
      s.unitStats[nextULower].correct = 0;
      s.unitStats[nextULower].attempts = 0;
      s.unitStats[nextULower].mistakes = 0;
    }

    saveAdaptiveState(l, s);

    return {
      unlocked: true,
      unit: check.nextUnit,
      stage: s.stage,
      totalUnlocked: s.unlockedUnits.length,
      totalPossible: (PROGRESSIONS[l] || PROGRESSIONS.english).length
    };
  }

  /* =====================================================================
     PHASE C: KHMER PHONOTACTIC SYLLABLE GENERATOR & ADAPTIVE PARITY
     ===================================================================== */
  const KHMER_CONSONANTS_A_SERIES = new Set([
    'ក', 'ខ', 'ច', 'ឆ', 'ដ', 'ឋ', 'ណ', 'ត', 'ថ', 'ប', 'ផ', 'ស', 'ហ', 'ឡ', 'អ'
  ]);
  const KHMER_CONSONANTS_O_SERIES = new Set([
    'គ', 'ឃ', 'ង', 'ជ', 'ឈ', 'ញ', 'ឌ', 'ឍ', 'ទ', 'ធ', 'ន', 'ព', 'ភ', 'ម', 'យ', 'រ', 'ល', 'វ'
  ]);
  const KHMER_DEPENDENT_VOWELS = new Set([
    'ា', 'ិ', 'ី', 'ឹ', 'ឺ', 'ុ', 'ូ', 'ួ', 'ើ', 'ឿ', 'ៀ', 'េ', 'ែ', 'ៃ', 'ោ', 'ៅ', 'ុំ', 'ុះ', 'េះ', 'ោះ', 'ាំ'
  ]);
  const KHMER_DIACRITICS = new Set([
    'ំ', 'ះ', 'ៈ', '៉', '៊', '់', '៌', '៍', '៎', '៏', '័', '៑'
  ]);
  // Chuon Nath authentic permissible subscript clusters
  const KHMER_VALID_SUBSCRIPTS: Record<string, any> = {
    'ក': ['រ', 'ខ', 'ក', 'ល', 'ស'],
    'ខ': ['ល', 'រ', 'វ'],
    'គ': ['រ', 'ល', 'វ'],
    'ង': ['ក', 'ខ'],
    'ច': ['រ', 'វ', 'ក', 'ឆ'],
    'ឆ': ['ល', 'រ'],
    'ជ': ['រ', 'វ', 'ជ', 'ញ'],
    'ញ': ['ជ', 'ញ'],
    'ដ': ['រ', 'ឋ', 'ដ'],
    'ត': ['រ', 'វ', 'ត', 'ម'],
    'ថ': ['ល', 'រ', 'វ'],
    'ទ': ['រ', 'វ', 'ទ', 'ម'],
    'ធ': ['រ', 'ម', 'វ'],
    'ន': ['ត', 'ថ', 'ទ', 'ធ', 'រ', 'ន'],
    'ប': ['រ', 'ល', 'ត', 'ប'],
    'ផ': ['ល', 'រ', 'ក'],
    'ព': ['រ', 'ល', 'ព'],
    'ភ': ['រ', 'ល'],
    'ម': ['ព', 'ភ', 'រ', 'ល', 'ន', 'ម'],
    'យ': ['រ', 'វ'],
    'រ': ['រ'],
    'ល': ['ក', 'ខ', 'ប', 'ល'],
    'វ': ['រ', 'ល'],
    'ស': ['ក', 'ខ', 'ដ', 'ត', 'ថ', 'ប', 'ផ', 'ម', 'យ', 'រ', 'ល', 'វ', 'ស', 'ង'],
    'ហ': ['ល', 'រ', 'វ', 'ម', 'ន'],
    'ឡ': [],
    'អ': ['រ']
  };

  function isKhmerLayout(layoutId: any) {
    const l = normalizeLayout(layoutId);
    return l === 'standard' || l === 'nida';
  }

  function generatePhonotacticKhmerSyllable(unlockedUnits: any, rng = Math.random, focusUnit = null) {
    const validUnits = (unlockedUnits || []).slice();
    const validSet = new Set(validUnits);
    validUnits.forEach((u: any) => {
      for (const ch of u) validSet.add(ch);
    });

    const consonants = validUnits.filter((u: any) => KHMER_CONSONANTS_A_SERIES.has(u) || KHMER_CONSONANTS_O_SERIES.has(u));
    if (!consonants.length) return '';

    const vowels = validUnits.filter((u: any) => KHMER_DEPENDENT_VOWELS.has(u));
    const diacritics = validUnits.filter((u: any) => KHMER_DIACRITICS.has(u));
    const hasCoeng = validSet.has('្');

    // 1. Select Onset Consonant (favor focusUnit if it's a consonant)
    let onset = null;
    if (focusUnit && (KHMER_CONSONANTS_A_SERIES.has(focusUnit) || KHMER_CONSONANTS_O_SERIES.has(focusUnit))) {
      onset = focusUnit;
    } else {
      const idx = Math.floor(rng() * consonants.length);
      onset = consonants[idx];
    }

    let syllable = onset;

    // 2. Optional Subscript Cluster (if Coeng is unlocked and permissible cluster exists)
    if (hasCoeng && rng() < 0.40) {
      const allowedSubs = KHMER_VALID_SUBSCRIPTS[onset] || [];
      const availableSubs = allowedSubs.filter((sub: any) => validSet.has(sub));
      if (availableSubs.length > 0) {
        const sub = availableSubs[Math.floor(rng() * availableSubs.length)];
        syllable += '្' + sub;
      }
    }

    // 3. Optional Dependent Vowel (favor focusUnit if it's a vowel)
    if (vowels.length > 0) {
      let chosenVowel = null;
      if (focusUnit && KHMER_DEPENDENT_VOWELS.has(focusUnit)) {
        chosenVowel = focusUnit;
      } else if (rng() < 0.85) {
        chosenVowel = vowels[Math.floor(rng() * vowels.length)];
      }
      if (chosenVowel) {
        syllable += chosenVowel;
      }
    }

    // 4. Optional Coda / Final Consonant (50% chance if consonants available)
    if (rng() < 0.50 && consonants.length > 0) {
      const possibleCodas = consonants.filter((c: any) => c !== 'ឡ' && c !== 'អ');
      if (possibleCodas.length > 0) {
        const coda = possibleCodas[Math.floor(rng() * possibleCodas.length)];
        syllable += coda;
      }
    }

    // 5. Optional Diacritic (if unlocked and no long vowel/coda conflict)
    if (diacritics.length > 0 && rng() < 0.20) {
      const dia = diacritics[Math.floor(rng() * diacritics.length)];
      if (!syllable.includes(dia) && !syllable.endsWith('្')) {
        syllable += dia;
      }
    }

    // 6. Zero-Leakage Gate: Verify every codepoint in syllable belongs strictly to validSet
    for (const ch of syllable) {
      if (!validSet.has(ch)) return '';
    }

    return syllable;
  }

  function generatePhonotacticKhmerWordStream(unlockedUnits: any, count = 20, rng = Math.random, focusUnit = null) {
    const stream: any[] = [];
    let attempts = 0;
    while (stream.length < count && attempts < count * 15) {
      attempts++;
      const syl = generatePhonotacticKhmerSyllable(unlockedUnits, rng, focusUnit);
      if (syl && syl.length > 0) {
        stream.push(syl);
      }
    }
    return stream;
  }

  /* ---------- Word Filtering & Weighting Generator ---------- */
  function getValidWordsForUnlocked(layoutId: any, unlockedUnits: any) {
    const l = normalizeLayout(layoutId);
    const vocab = getVocabList(l);
    const validUnits = (unlockedUnits || []).map((u: any) => u.toLowerCase());
    const validSet = new Set(validUnits);

    // For multi-codepoint units (like ុំ or ាំ), decompose into individual codepoints as well
    validUnits.forEach((u: any) => {
      for (const ch of u) validSet.add(ch);
    });

    const filtered = vocab.filter((w: any) => {
      const lower = w.toLowerCase();
      // For Khmer, characters might be multi-codepoint, but every character/unit must be in validSet
      for (const ch of lower) {
        if (!validSet.has(ch) && ch !== ' ') return false;
      }
      return true;
    });

    return filtered;
  }

  /**
   * Generates a targeted, natural adaptive drill:
   * - ONLY contains unlocked letters (locked letters NEVER appear)
   * - Weak letters receive higher frequency weighting
   * - Strong letters remain present in rotation
   * - Newly unlocked letters receive extra attention
   * - Deterministic with seed for testing
   */
  function generateAdaptiveDrill(layoutId: any, options = {}) {
    const l = normalizeLayout(layoutId);
    const s = loadAdaptiveState(l);
    const unlockedUnits = ((options as any).unlockedUnits && (options as any).unlockedUnits.length)
      ? (options as any).unlockedUnits
      : (s.unlockedUnits || INITIAL_ACTIVE_SETS[l]).slice();

    const unlockedSet = new Set(unlockedUnits.map((u: any) => u.toLowerCase()));
    const rng = mulberry32((options as any).seed !== undefined ? (options as any).seed : (Date.now() & 0xFFFFFFFF));
    const targetWordCount = (options as any).wordCount || CONFIG.defaultDrillWords;

    // Helper: Fisher-Yates shuffle with PRNG
    function shuffleArray(arr: any) {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const temp = copy[i];
        copy[i] = copy[j];
        copy[j] = temp;
      }
      return copy;
    }

    // Evaluate performance and determine focus + weak keys
    const evalRes = evaluateWeaknesses(l, s);
    let primaryWeakUnit = (options as any).focusUnit;
    if (!primaryWeakUnit && s.newlyUnlockedUnit && unlockedSet.has(s.newlyUnlockedUnit.toLowerCase())) {
      const nuState = getUnitState(l, s.newlyUnlockedUnit, s);
      if (nuState && nuState.completion < 100) {
        primaryWeakUnit = s.newlyUnlockedUnit;
      }
    }
    if (!primaryWeakUnit && evalRes.focus && evalRes.focus.unit) {
      primaryWeakUnit = evalRes.focus.unit;
    }
    if (!primaryWeakUnit && s.focusUnit && unlockedSet.has(s.focusUnit.toLowerCase())) {
      primaryWeakUnit = s.focusUnit;
    }
    if (!primaryWeakUnit && evalRes.needsPractice && evalRes.needsPractice.length > 0) {
      primaryWeakUnit = evalRes.needsPractice[0].unit;
    }
    if (!primaryWeakUnit) {
      // Find any active unit not yet at 100% completion (lowest completion / most needing practice)
      const incomplete = unlockedUnits.map((u: any) => getUnitState(l, u, s)).filter((st: any) => st && st.completion < 100);
      if (incomplete.length > 0) {
        incomplete.sort((a: any, b: any) => a.completion - b.completion || b.mistakes - a.mistakes);
        primaryWeakUnit = incomplete[0].unit;
      }
    }

    const primaryWeakLower = primaryWeakUnit ? primaryWeakUnit.toLowerCase() : null;
    const weakUnitsList = (evalRes.needsPractice || []).map((u: any) => u.unit.toLowerCase());

    // Get candidate words containing ONLY unlocked letters
    const validWords = getValidWordsForUnlocked(l, unlockedUnits);

    // Fallback safe: if active set is small or word choices are limited,
    // construct safe syllables / simple words made ONLY from unlocked units
    let candidatePool = validWords.slice();
    if (isKhmerLayout(l)) {
      // In Khmer layouts, generate phonotactically authentic syllables with zero letter leakage
      const khmerSyls = generatePhonotacticKhmerWordStream(unlockedUnits, 35, rng, primaryWeakUnit);
      khmerSyls.forEach(syl => {
        if (!candidatePool.includes(syl)) candidatePool.push(syl);
      });
    } else if (candidatePool.length < 8) {
      const anchors = unlockedUnits.slice(0, 4);
      anchors.forEach((a: any) => {
        unlockedUnits.forEach((b: any) => {
          if (a !== b) {
            candidatePool.push(a + b);
            candidatePool.push(b + a);
            candidatePool.push(a + b + a);
            candidatePool.push(b + a + b);
          }
        });
      });
    }

    // Partition candidate words into focus, weak, and maintenance pools
    const focusWords: any[] = [];
    const weakWords: any[] = [];
    const maintenanceWords: any[] = [];

    const weakSet = new Set(weakUnitsList);

    candidatePool.forEach((w: any) => {
      const lower = w.toLowerCase();
      const hasFocus = primaryWeakLower ? lower.includes(primaryWeakLower) : false;
      let hasWeak = false;
      for (const ch of lower) {
        if (weakSet.has(ch)) {
          hasWeak = true;
          break;
        }
      }

      if (hasFocus) {
        focusWords.push(w);
      } else if (hasWeak) {
        weakWords.push(w);
      } else {
        maintenanceWords.push(w);
      }
    });

    // If primary focus unit has limited words in vocabulary,
    // generate natural combinations of target unit + already unlocked anchor letters
    if (primaryWeakLower && focusWords.length < 12) {
      const anchors = unlockedUnits.filter((u: any) => u.toLowerCase() !== primaryWeakLower).slice(0, 5);
      anchors.forEach((a: any) => {
        const p1 = a + primaryWeakUnit;
        const p2 = primaryWeakUnit + a;
        const p3 = a + primaryWeakUnit + a;
        const p4 = primaryWeakUnit + a + primaryWeakUnit;
        if (!focusWords.includes(p1)) focusWords.push(p1);
        if (!focusWords.includes(p2)) focusWords.push(p2);
        if (!focusWords.includes(p3)) focusWords.push(p3);
        if (!focusWords.includes(p4)) focusWords.push(p4);
      });
    }

    const selectedWords: any[] = [];
    const usedWords = new Set();

    if (focusWords.length > 0) {
      // Bucketing focus words by length to provide rhythmic, natural pacing (short, medium, rich)
      const shortFocus = shuffleArray(focusWords.filter(w => w.length <= 3));
      const medFocus = shuffleArray(focusWords.filter(w => w.length >= 4 && w.length <= 5));
      const richFocus = shuffleArray(focusWords.filter(w => w.length >= 6));

      const maintPool = shuffleArray(maintenanceWords.length ? maintenanceWords : (weakWords.length ? weakWords : candidatePool));
      const weakPool = shuffleArray(weakWords);

      let sIdx = 0, mIdx = 0, rIdx = 0, maintIdx = 0, weakIdx = 0;

      function getNextFocusWord(bucketOrder: any) {
        for (const b of bucketOrder) {
          if (b === 'short') {
            while (sIdx < shortFocus.length) {
              const w = shortFocus[sIdx++];
              if (!usedWords.has(w)) { usedWords.add(w); return w; }
            }
          } else if (b === 'med') {
            while (mIdx < medFocus.length) {
              const w = medFocus[mIdx++];
              if (!usedWords.has(w)) { usedWords.add(w); return w; }
            }
          } else if (b === 'rich') {
            while (rIdx < richFocus.length) {
              const w = richFocus[rIdx++];
              if (!usedWords.has(w)) { usedWords.add(w); return w; }
            }
          }
        }
        // Fallback: any unused focus word
        const unused = focusWords.filter(w => !usedWords.has(w));
        if (unused.length > 0) {
          const w = unused[Math.floor(rng() * unused.length)];
          usedWords.add(w);
          return w;
        }
        // If all focus words used, cycle with minimal repeat
        return focusWords[Math.floor(rng() * focusWords.length)];
      }

      function getNextMaintenanceWord() {
        while (maintIdx < maintPool.length) {
          const w = maintPool[maintIdx++];
          if (!usedWords.has(w)) { usedWords.add(w); return w; }
        }
        while (weakIdx < weakPool.length) {
          const w = weakPool[weakIdx++];
          if (!usedWords.has(w)) { usedWords.add(w); return w; }
        }
        const nonFocusUnused = candidatePool.filter((w: any) => (!primaryWeakLower || !w.toLowerCase().includes(primaryWeakLower)) && !usedWords.has(w));
        if (nonFocusUnused.length > 0) {
          const w = nonFocusUnused[Math.floor(rng() * nonFocusUnused.length)];
          usedWords.add(w);
          return w;
        }
        return getNextFocusWord(['med', 'short', 'rich']);
      }

      // Fill drill with ~80% focus words (13/16) and ~20% maintenance words (3/16 from previous letters)
      for (let i = 0; i < targetWordCount; i++) {
        // Maintenance slots placed at rhythmic intervals: e.g. positions 4, 9, 14
        const isMaintenanceSlot = (i % 5 === 4) && (maintPool.length > 0);
        let cand: any = null;
        if (isMaintenanceSlot) {
          cand = getNextMaintenanceWord();
        } else {
          // Rhythmic pacing alternating short, medium, and rich words
          const rhythm = (i % 3 === 0)
            ? ['short', 'med', 'rich']
            : ((i % 3 === 1) ? ['med', 'short', 'rich'] : ['rich', 'med', 'short']);
          cand = getNextFocusWord(rhythm);
        }

        // Avoid immediate consecutive repeats
        if (selectedWords.length > 0 && cand === selectedWords[selectedWords.length - 1] && candidatePool.length > 1) {
          const alt: any = candidatePool.find((w: any) => w !== cand && !usedWords.has(w)) || candidatePool.find((w: any) => w !== cand);
          if (alt) cand = alt;
        }
        selectedWords.push(cand);
      }
    } else {
      // General practice across all active units when no specific focus unit is designated
      const shuffledCandidates = shuffleArray(candidatePool);
      let candIdx = 0;
      for (let i = 0; i < targetWordCount; i++) {
        let cand = null;
        while (candIdx < shuffledCandidates.length) {
          const w = shuffledCandidates[candIdx++];
          if (!usedWords.has(w)) {
            cand = w;
            usedWords.add(w);
            break;
          }
        }
        if (!cand) cand = candidatePool[i % candidatePool.length];
        if (selectedWords.length > 0 && cand === selectedWords[selectedWords.length - 1] && candidatePool.length > 1) {
          cand = candidatePool[(i + 1) % candidatePool.length];
        }
        selectedWords.push(cand);
      }
    }

    // Convert into exercise text and key sequences
    const fullText = selectedWords.join(' ');
    const chars: any[] = [];
    const layers: any[] = [];
    const keyIds: any[] = [];

    const units = getTypingUnits(fullText, l);

    // Map through resolveCharLocation if available
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      chars.push(u);
      let loc = null;
      if (typeof global !== 'undefined' && typeof global.resolveCharLocation === 'function') {
        loc = global.resolveCharLocation(u);
      } else if (typeof resolveCharLocation === 'function') {
        loc = resolveCharLocation(u);
      } else if (typeof window !== 'undefined' && typeof window.resolveCharLocation === 'function') {
        loc = window.resolveCharLocation(u);
      }
      layers.push(loc ? loc.layer : 'base');
      keyIds.push(loc ? loc.id : (u === ' ' || u === '\u200B' ? 'space' : u.toLowerCase()));
    }

    // Snapshot target unit beforeStats for Before/After measurement
    const focusState = primaryWeakUnit ? getUnitState(l, primaryWeakUnit, s) : null;
    const beforeStats = focusState ? {
      unit: primaryWeakUnit,
      accuracy: focusState.accuracy,
      attempts: focusState.attempts,
      mistakes: focusState.mistakes,
      avgResponseMs: focusState.avgResponseMs,
      timestamp: Date.now()
    } : null;

    s.focusUnit = primaryWeakUnit;
    saveAdaptiveState(l, s);

    return {
      id: 'adaptive_' + Date.now(),
      isAdaptive: true,
      layoutId: l,
      title: `Adaptive Practice — Stage ${s.stage || 1}`,
      subtitle: `Focus: ${primaryWeakUnit ? primaryWeakUnit.toUpperCase() : 'Mixed'} (${focusState ? focusState.label : 'Active'}) · Available: ${unlockedUnits.map((u: any) => u.toUpperCase()).join(' ')}`,
      words: selectedWords,
      exerciseText: fullText,
      chars: chars,
      layers: layers,
      keyIds: keyIds,
      sections: [
        {
          id: 'sec_adaptive_1',
          type: 'adaptive',
          title: 'Adaptive Practice',
          startIndex: 0,
          endIndex: Math.max(0, chars.length - 1),
          totalUnits: chars.length
        }
      ],
      unlockedUnits: unlockedUnits,
      targetUnits: primaryWeakUnit ? [primaryWeakUnit] : [],
      focusUnit: primaryWeakUnit,
      focusTarget: evalRes.focus,
      needsPractice: evalRes.needsPractice,
      strongUnits: evalRes.strong,
      fingerPattern: evalRes.fingerPattern,
      beforeStats: beforeStats,
      newlyIntroduced: s.newlyUnlockedUnit
    };
  }

  /* ---------- Real-Time In-Session Tracking & Adaptation ---------- */
  function recordStroke(layoutId: any, unit: any, isCorrect: any, responseTimeMs: any) {
    if (!unit) return;
    const l = normalizeLayout(layoutId);
    const s = loadAdaptiveState(l);
    const u = unit.toLowerCase();

    if (!s.unitStats[u]) {
      s.unitStats[u] = {
        attempts: 0,
        mistakes: 0,
        correct: 0,
        completion: 0,
        completedUnits: 0,
        recentAttempts: [],
        avgResponseMs: 0,
        lastPracticed: null
      };
    }

    const st = s.unitStats[u];
    st.attempts = (st.attempts || 0) + 1;
    const target = CONFIG.targetCompletionUnitsPerLetter || 20;



    if (isCorrect) {
      st.correct = (st.correct || 0) + 1;
      const curScore = (typeof st.score === 'number')
        ? st.score
        : (st.everMastered || (st.completion >= 100))
          ? 100
          : (st.completion || 0);

      // Speed-dependent gain on correct keystroke:
      // Fast (<300ms): +5%
      // Normal (300–600ms): +3%
      // Slow (600–1000ms): +2%
      // Very Slow (>1000ms or unmeasured): +1%
      let gain = 3;
      if (typeof responseTimeMs === 'number' && responseTimeMs > 0) {
        if (responseTimeMs < 300) {
          gain = 5;
        } else if (responseTimeMs <= 600) {
          gain = 3;
        } else if (responseTimeMs <= 1000) {
          gain = 2;
        } else {
          gain = 1;
        }
      }
      st.score = Math.min(100, curScore + gain);

      if (st.everMastered) {
        st.completion = 100;
        st.completedUnits = target;
      } else {
        st.completedUnits = Math.min(target, (st.completedUnits || 0) + 1);
        st.completion = Math.min(100, Math.round((st.completedUnits / target) * 100));
        if (st.completion >= 100 || st.score >= 100) {
          st.everMastered = true;
          st.completion = 100;
          st.completedUnits = target;
        }
      }
    } else {
      st.mistakes = (st.mistakes || 0) + 1;
      const curScore = (typeof st.score === 'number')
        ? st.score
        : (st.everMastered || (st.completion >= 100))
          ? 100
          : (st.completion || 0);
      st.score = Math.max(0, curScore - 3);

      if (st.everMastered) {
        st.completion = 100;
        st.completedUnits = target;
      }
    }

    // Update sliding recent window
    if (!st.recentAttempts) st.recentAttempts = [];
    st.recentAttempts.push(!!isCorrect);
    if (st.recentAttempts.length > CONFIG.maxRecentAttempts) {
      st.recentAttempts.shift();
    }

    // Update exponential moving average of response time
    if (responseTimeMs && responseTimeMs > 0 && responseTimeMs < 10000) {
      if (!st.avgResponseMs || st.avgResponseMs === 0) {
        st.avgResponseMs = responseTimeMs;
      } else {
        st.avgResponseMs = Math.round(st.avgResponseMs * 0.8 + responseTimeMs * 0.2);
      }
    }
    st.lastPracticed = Date.now();
    s.totalUnitsTyped = (s.totalUnitsTyped || 0) + 1;

    saveAdaptiveState(l, s);
    return getUnitState(l, u, s);
  }

  /* ---------- Session Completion & Before/After Measurement ---------- */
  function completeAdaptiveSession(layoutId: any, drillDef: any, sessionResult = {}) {
    const l = normalizeLayout(layoutId);
    const s = loadAdaptiveState(l);

    s.sessionsCompleted = (s.sessionsCompleted || 0) + 1;
    s.stageSessions = (s.stageSessions || 0) + 1;

    const focusUnit = (drillDef && drillDef.focusUnit) || s.focusUnit || s.unlockedUnits[0];
    const beforeStats = (drillDef && drillDef.beforeStats) || null;
    const afterState = getUnitState(l, focusUnit, s);

    let diffPct = 0;
    if (beforeStats && beforeStats.accuracy !== undefined) {
      diffPct = afterState.accuracy - beforeStats.accuracy;
    }

    // Check if new letter can be unlocked (Hard Rules 10-12: 100% completion on all active letters)
    const unlockCheck = checkCanUnlockNext(l);
    let unlockedNew = false;
    let unlockedUnit = null;

    if (unlockCheck.canUnlock && unlockCheck.nextUnit) {
      const unlockRes = unlockNextLetter(l);
      if (unlockRes.unlocked) {
        unlockedNew = true;
        unlockedUnit = unlockRes.unit;
        // Keep in-memory s synchronized with unlocked units and stage so subsequent saveAdaptiveState preserves it
        const fresh = loadAdaptiveState(l);
        s.unlockedUnits = fresh.unlockedUnits.slice();
        s.stage = fresh.stage;
        s.newlyUnlockedUnit = fresh.newlyUnlockedUnit;
        s.focusUnit = fresh.focusUnit;
        s.stageSessions = 0;
      }
    }

    // Record session history
    const historyEntry = {
      timestamp: Date.now(),
      stage: s.stage || 1,
      focusUnit: focusUnit,
      accuracy: (sessionResult as any).accuracy || 100,
      wpm: (sessionResult as any).wpm || 0,
      mistakes: (sessionResult as any).mistakes || 0,
      timeSec: (sessionResult as any).timeSec || 0,
      unlockedNew: unlockedNew ? unlockedUnit : null,
      beforeAccuracy: beforeStats ? beforeStats.accuracy : null,
      afterAccuracy: afterState.accuracy,
      diffPct: diffPct
    };

    if (!s.sessionHistory) s.sessionHistory = [];
    s.sessionHistory.push(historyEntry);
    if (s.sessionHistory.length > 50) s.sessionHistory.shift();

    // Re-evaluate weaknesses after the session (Requirements 2, 7, 8)
    const evalRes = evaluateWeaknesses(l, s);
    // If the focus unit improved and another weakness has higher priority, change focus!
    if (evalRes.focus && evalRes.focus.unit && evalRes.focus.unit.toLowerCase() !== focusUnit.toLowerCase()) {
      s.focusUnit = evalRes.focus.unit;
    }

    saveAdaptiveState(l, s);

    // Group current letter performance
    const allStatuses = getAllUnitsStatus(l).filter(u => u.isUnlocked);
    const strongLetters = allStatuses.filter(u => u.state === 'strong').map(u => u.unit.toUpperCase());
    const needsPracticeLetters = allStatuses.filter(u => u.state === 'needs-practice' || u.state === 'weak').map(u => u.unit.toUpperCase());
    const weakLetters = allStatuses.filter(u => u.state === 'weak').map(u => u.unit.toUpperCase());

    return {
      layoutId: l,
      stage: s.stage || 1,
      practiceLetters: s.unlockedUnits.map((u: any) => u.toUpperCase()),
      strongLetters: strongLetters,
      needsPracticeLetters: needsPracticeLetters,
      weakLetters: weakLetters,
      focusUnit: focusUnit ? focusUnit.toUpperCase() : null,
      accuracy: (sessionResult as any).accuracy || 100,
      wpm: (sessionResult as any).wpm || 0,
      mistakes: (sessionResult as any).mistakes || 0,
      timeSec: (sessionResult as any).timeSec || 0,
      newLetterUnlocked: unlockedNew ? unlockedUnit!.toUpperCase() : null,
      fingerPattern: evalRes.fingerPattern,
      weakAnalysis: evalRes,
      beforeAfter: {
        unit: focusUnit ? focusUnit.toUpperCase() : null,
        beforeAccuracy: beforeStats ? beforeStats.accuracy : 100,
        afterAccuracy: afterState.accuracy,
        diffPct: diffPct
      }
    };
  }

  /* ============================================================
     UI CONTROLLER & INTERACTION ENGINE
     ============================================================ */
  let activeSession: any = null;
  let highlightedAdaptiveKeyId: any = null;
  let highlightedAdaptiveModId: any = null;

  function renderLetterStrip(containerEl: any, layoutId: any) {
    const l = normalizeLayout(layoutId || (typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'english'));
    const container = containerEl || (typeof document !== 'undefined' ? document.getElementById('adaptiveLetterStrip') : null);
    if (!container) return;

    const s = loadAdaptiveState(l);
    const statuses = getAllUnitsStatus(l);
    container.innerHTML = '';

    statuses.forEach(st => {
      const isZero = st.isUnlocked && ((st.adaptiveAttempts !== undefined ? st.adaptiveAttempts === 0 : st.attempts === 0) || (st.completedUnits === 0 && ((st as any).correct || 0) === 0 && st.attempts === 0));
      const displayScore = (typeof st.score === 'number') ? st.score : (st.completion || 0);
      const isWeak = st.isUnlocked && !isZero && (displayScore < CONFIG.weakAccuracyThreshold);
      const isMastered = st.isUnlocked && !isZero && (displayScore >= CONFIG.strongAccuracyThreshold);
      const isImproving = st.isUnlocked && !isZero && !isWeak && !isMastered && (st.state === 'improving');
      const isNeedsPractice = st.isUnlocked && !isZero && !isWeak && !isMastered && !isImproving;
      const isFocusPill = !isZero && (st.unit === s.focusUnit || st.state === 'focus');

      const isKm = typeof document !== 'undefined' && document.documentElement.classList.contains('site-km-mode');
      let pillStateClass = 'as-locked';
      let statusLabel = isKm ? 'បានចាក់សោ' : 'Locked';

      if (st.isUnlocked) {
        if (isZero) {
          pillStateClass = 'as-active as-zero';
          statusLabel = isKm ? 'សកម្ម (ថ្មី)' : 'Active (New)';
        } else if (isWeak) {
          pillStateClass = 'as-weak';
          statusLabel = isKm ? `ខ្សោយ (${displayScore}%)` : `Weak (${displayScore}%)`;
        } else if (isMastered) {
          pillStateClass = 'as-mastered as-strong';
          statusLabel = isKm ? `ស្ទាត់ (${displayScore}%)` : `Mastered (${displayScore}%)`;
        } else if (isImproving) {
          pillStateClass = 'as-advancing as-improving';
          statusLabel = isKm ? `កំពុងរីកចម្រើន (${displayScore}%)` : `Improving (${displayScore}%)`;
        } else {
          pillStateClass = 'as-learning as-needs-practice';
          statusLabel = isKm ? `ត្រូវហ្វឹកហាត់បន្ថែម (${displayScore}%)` : `Needs Practice (${displayScore}%)`;
        }
      }

      const pill = document.createElement('div');
      pill.className = `as-pill ${pillStateClass}` + (isFocusPill ? ' as-focus' : '');
      pill.setAttribute('data-unit', st.unit);

      const charSpan = document.createElement('span');
      charSpan.className = 'as-pill-char';
      charSpan.textContent = st.unit.toUpperCase();

      const statSpan = document.createElement('span');
      statSpan.className = 'as-pill-stat';
      if (!st.isUnlocked) {
        statSpan.innerHTML = (typeof pkIcon === 'function') ? pkIcon('lock', 10) : '';
      } else if (isZero) {
        statSpan.textContent = '0%';
      } else {
        statSpan.textContent = `${displayScore}%`;
      }

      const dot = document.createElement('span');
      dot.className = 'as-pill-dot';

      // Mini progress bar for Keybr-style visual mastery tracking
      const barTrack = document.createElement('div');
      barTrack.className = 'as-pill-bar-track';
      if (st.isUnlocked) {
        const barFill = document.createElement('div');
        barFill.className = 'as-pill-bar-fill';
        if (barFill.style) {
          const displayPct = isZero ? 0 : Math.min(100, Math.max(0, displayScore));
          barFill.style.width = `${displayPct}%`;
        }
        barTrack.appendChild(barFill);
      }

      // Tooltip on hover
      const tooltip = document.createElement('div');
      tooltip.className = 'as-tooltip';

      const lblMastery = isKm ? 'ភាពស្ទាត់៖' : 'Mastery:';
      const lblAccuracy = isKm ? 'សុក្រឹតភាព៖' : 'Accuracy:';
      const lblMilestone = isKm ? 'វឌ្ឍនភាពដំណាក់កាល៖' : 'Stage Milestone:';
      const lblSpeed = isKm ? 'ល្បឿនមធ្យម៖' : 'Avg Speed:';
      const lblTrend = isKm ? 'និន្នាការ៖' : 'Trend:';
      const lockedHint = isKm ? 'ដោះសោនៅពេលអក្សរសកម្មទាំងអស់ឡើងដល់ 100%' : 'Unlocks when all active letters reach 100%';

      tooltip.innerHTML = `
        <div style="font-weight:700;color:var(--gold-bright);">${st.unit.toUpperCase()} · ${statusLabel}</div>
        ${st.isUnlocked ? `<div>${lblMastery} <b>${isZero ? '0%' : displayScore + '%'}</b></div>
        <div>${lblAccuracy} <b>${st.accuracy}%</b> (${(st as any).correct}/${st.attempts})</div>
        <div>${lblMilestone} <b>${st.completion}%</b> (${st.completedUnits}/${st.targetUnits})</div>
        <div>${lblSpeed} <b>${st.avgResponseMs > 0 ? st.avgResponseMs + 'ms' : '—'}</b></div>
        <div>${lblTrend} <b>${isZero ? '—' : (st.trend > 0 ? '+' + st.trend : st.trend) + '%'}</b></div>` : `<div>${lockedHint}</div>`}
      `;

      pill.setAttribute('aria-label', `${st.unit.toUpperCase()} ${statusLabel}: ${st.isUnlocked ? `${displayScore}% mastery, ${st.accuracy}% accuracy` : 'Locked'}`);

      pill.appendChild(charSpan);
      pill.appendChild(statSpan);
      if (st.isUnlocked && !isZero) pill.appendChild(dot);
      if (st.isUnlocked) pill.appendChild(barTrack);
      pill.appendChild(tooltip);
      container.appendChild(pill);
    });
  }

  function updateSidebarCard(layoutId?: any) {
    if (typeof document === 'undefined') return;
    const l = normalizeLayout(layoutId || (typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'english'));
    const subEl = document.getElementById('adaptiveSidebarSub');
    if (!subEl) return;
    const isKm = document.documentElement.classList.contains('site-km-mode');
    const s = loadAdaptiveState(l);
    const activeLetters = s.unlockedUnits.slice(0, 6).map((u: any) => u.toUpperCase()).join(' ');
    const more = s.unlockedUnits.length > 6 ? ` +${s.unlockedUnits.length - 6}` : '';
    subEl.textContent = isKm ? `ដំណាក់កាល ${s.stage} · ${activeLetters}${more}` : `Stage ${s.stage} · ${activeLetters}${more}`;
  }

  /* ---------- Weak-Key Focus HUD & Inline Toast ---------- */
  function updateAdaptiveFocusHud(layoutId: any) {
    if (typeof document === 'undefined') return;
    const l: any = normalizeLayout(layoutId || (activeSession ? activeSession.layoutId : currentLayoutId));
    const evalRes = evaluateWeaknesses(l);
    const isKm = document.documentElement.classList.contains('site-km-mode');

    const focusChip = document.getElementById('afhFocusChip');
    if (focusChip) {
      if (evalRes.focus && evalRes.focus.unit) {
        focusChip.textContent = evalRes.focus.unit.toUpperCase();
        focusChip.title = isKm
          ? `អាទិភាព៖ ${evalRes.focus.priorityLevel} · សុក្រឹតភាព៖ ${evalRes.focus.accuracy}%`
          : `Priority: ${evalRes.focus.priorityLevel} · Accuracy: ${evalRes.focus.accuracy}%`;
      } else {
        focusChip.textContent = '—';
      }
    }

    const weakChips = document.getElementById('afhWeakChips');
    if (weakChips) {
      weakChips.innerHTML = '';
      if (evalRes.needsPractice && evalRes.needsPractice.length > 0) {
        evalRes.needsPractice.forEach((w: any) => {
          const chip = document.createElement('span');
          chip.className = `afh-weak-chip ${w.state === 'needs-practice' ? 'needs-practice' : ''}`;
          chip.textContent = `${w.unit.toUpperCase()} ${w.accuracy}%`;
          chip.title = isKm
            ? `${w.label} · កំហុស៖ ${w.mistakes} · ល្បឿន៖ ${w.avgResponseMs}ms`
            : `${w.label} · Mistakes: ${w.mistakes} · Speed: ${w.avgResponseMs}ms`;
          weakChips.appendChild(chip);
        });
      } else {
        const healthy = document.createElement('span');
        healthy.className = 'afh-healthy-chip';
        healthy.textContent = isKm ? 'គ្រាប់ចុចសកម្មទាំងអស់ល្អប្រសើរ' : 'All active keys healthy';
        weakChips.appendChild(healthy);
      }
    }

    const fingerGroup = document.getElementById('afhFingerGroup');
    const fingerNote = document.getElementById('afhFingerNote');
    if (fingerGroup && fingerNote) {
      if (evalRes.fingerPattern) {
        fingerGroup.hidden = false;
        fingerNote.textContent = evalRes.fingerPattern.message;
      } else {
        fingerGroup.hidden = true;
        fingerNote.textContent = '';
      }
    }

    const expEl = document.getElementById('afhExplanation');
    if (expEl) {
      const exp = getRecommendationExplanation(l);
      expEl.textContent = isKm ? exp.reasonKm : exp.reasonEn;
    }
  }

  let roundToastTimer: any = null;
  function showInlineRoundToast(summaryResult: any) {
    if (typeof document === 'undefined') return;
    const toast = document.getElementById('adaptiveRoundToast');
    if (!toast) return;

    if (roundToastTimer) clearTimeout(roundToastTimer);
    toast.hidden = false;
    toast.style.opacity = '1';
    const isKm = document.documentElement.classList.contains('site-km-mode');
    if (summaryResult && summaryResult.newLetterUnlocked) {
      toast.textContent = isKm
        ? `បានដោះសោ '${summaryResult.newLetterUnlocked.toUpperCase()}'! · សុក្រឹតភាព ${summaryResult.accuracy}% · ផ្ដោតលើ៖ ${summaryResult.focusUnit || '—'}`
        : `Unlocked '${summaryResult.newLetterUnlocked.toUpperCase()}'! · ${summaryResult.accuracy}% Accuracy · Focus: ${summaryResult.focusUnit || '—'}`;
    } else {
      toast.textContent = isKm
        ? `បញ្ចប់ជុំ · សុក្រឹតភាព ${summaryResult ? summaryResult.accuracy : 100}% · ផ្ដោតលើ៖ ${(summaryResult && summaryResult.focusUnit) || '—'}`
        : `Round Complete · ${summaryResult ? summaryResult.accuracy : 100}% Accuracy · Focus: ${(summaryResult && summaryResult.focusUnit) || '—'}`;
    }

    roundToastTimer = setTimeout(() => {
      toast.style.transition = 'opacity 0.4s ease';
      toast.style.opacity = '0';
      setTimeout(() => {
        toast.hidden = true;
        toast.style.transition = '';
        toast.style.opacity = '1';
      }, 400);
    }, 2200);
  }

  function renderAdaptiveChars() {
    if (typeof document === 'undefined') return;
    const charRow = document.getElementById('adaptiveCharRow');
    if (!charRow || !activeSession || !activeSession.drill) return;
    charRow.innerHTML = '';
    const chars = activeSession.drill.chars;
    const idx = activeSession.index;
    const start = Math.max(0, idx - 2);
    const end = Math.min(chars.length, start + 10);

    for (let i = start; i < end; i++) {
      const s = document.createElement('span');
      const ch = chars[i];
      s.className = 'lc-char' + (i < idx ? ' done' : (i === idx ? ' current' : '')) + (ch === ' ' ? ' lc-space' : '');
      const keyId = activeSession.drill.keyIds && activeSession.drill.keyIds[i];
      const fid = (keyId && typeof KEY_FINGER !== 'undefined' && KEY_FINGER[keyId]) ? KEY_FINGER[keyId] : '';
      if (fid && ch !== ' ') s.dataset.finger = fid;
      s.textContent = ch === ' ' ? '␣' : ch;
      charRow.appendChild(s);
    }
  }

  function updateAdaptiveKeyHighlight() {
    if (highlightedAdaptiveKeyId && typeof keyEls !== 'undefined' && keyEls[highlightedAdaptiveKeyId]) {
      keyEls[highlightedAdaptiveKeyId].classList.remove('lesson-target');
    }
    if (highlightedAdaptiveModId && typeof keyEls !== 'undefined' && keyEls[highlightedAdaptiveModId]) {
      keyEls[highlightedAdaptiveModId].classList.remove('modifier-target');
    }
    highlightedAdaptiveKeyId = null;
    highlightedAdaptiveModId = null;

    if (!window.adaptiveActive || !activeSession || activeSession.index >= activeSession.drill.chars.length) {
      if (typeof setActiveFinger === 'function') setActiveFinger(null);
      return;
    }

    const keyId = activeSession.drill.keyIds[activeSession.index];
    const layer = activeSession.drill.layers[activeSession.index] || 'base';

    if (keyId && typeof keyEls !== 'undefined' && keyEls[keyId]) {
      highlightedAdaptiveKeyId = keyId;
      keyEls[keyId].classList.add('lesson-target');
    }

    if (typeof modifierInfoFor === 'function') {
      const mod = modifierInfoFor(keyId, layer);
      if (mod && mod.targetKey && typeof keyEls !== 'undefined' && keyEls[mod.targetKey]) {
        highlightedAdaptiveModId = mod.targetKey;
        keyEls[mod.targetKey].classList.add('modifier-target');
      }
    }

    if (typeof setActiveFinger === 'function') {
      setActiveFinger(keyId, layer);
    }
  }
  window.updateAdaptiveKeyHighlight = updateAdaptiveKeyHighlight;
  window.highlightAdaptiveTarget = updateAdaptiveKeyHighlight;

  function updateAdaptiveProgress() {
    if (!activeSession || typeof document === 'undefined') return;
    const total = activeSession.drill.chars.length;
    const idx = activeSession.index;
    const fillEl = document.getElementById('adaptiveProgressFill');
    if (fillEl) {
      fillEl.style.width = total > 0 ? `${(idx / total) * 100}%` : '0%';
    }

    const attempts = idx + activeSession.mistakes;
    const accuracy = attempts > 0 ? Math.min(100, Math.max(0, Math.round((idx / attempts) * 100))) : 100;
    const elapsedSec = activeSession.startTime ? Math.max(0, (Date.now() - activeSession.startTime) / 1000) : 0;
    const rawWpm = (elapsedSec >= 0.5 && Number.isFinite(elapsedSec)) ? (idx / 5) / (elapsedSec / 60) : 0;
    const wpm = (Number.isFinite(rawWpm) && rawWpm >= 0) ? Math.min(180, Math.max(0, Math.round(rawWpm))) : 0;

    const accVal = document.getElementById('adaptiveAccVal');
    if (accVal) accVal.textContent = `${accuracy}%`;

    const wpmVal = document.getElementById('adaptiveWpmVal');
    if (wpmVal) wpmVal.textContent = String(wpm);

    const streakVal = document.getElementById('adaptiveStreakVal');
    if (streakVal) {
      const curScore = (activeSession.counter !== undefined) ? activeSession.counter : (activeSession.streak || 0);
      streakVal.textContent = String(curScore);
    }

    const mistakesVal = document.getElementById('adaptiveMistakesVal');
    if (mistakesVal) mistakesVal.textContent = String(activeSession.mistakes);
  }

  function startAdaptiveSession(layoutId: any, options = {}) {
    const l = normalizeLayout(layoutId || (typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'english'));

    // Cleanly exit normal lessons, race, or trials
    if (typeof lessonActive !== 'undefined' && lessonActive && typeof executeLessonExit === 'function') {
      executeLessonExit();
    }
    if (typeof trialActive !== 'undefined' && trialActive && typeof stopTrial === 'function') {
      stopTrial();
    }
    if (typeof raceReset === 'function') {
      raceReset();
    }
    if (typeof raceMode !== 'undefined' && raceMode && typeof exitRaceMode === 'function') {
      exitRaceMode();
    }

    const drill = generateAdaptiveDrill(l, options);
    const s = loadAdaptiveState(l);

    const wordRanges: any[] = [];
    if (drill && drill.words) {
      let curPos = 0;
      for (let i = 0; i < drill.words.length; i++) {
        const w = drill.words[i];
        const wUnits = getTypingUnits(w, l);
        const wLen = wUnits.length;
        const start = curPos;
        const end = curPos + wLen - 1;
        wordRanges.push({
          index: i,
          word: w,
          startIndex: start,
          endIndex: end,
          hadMistake: false,
          completed: false,
          scoreDelta: 0
        });
        curPos += wLen + 1; // +1 for the space separator between words
      }
    }

    const initStreak = (options && typeof (options as any).initialStreak === 'number')
      ? Math.max(0, (options as any).initialStreak)
      : (options && typeof (options as any).initialCounter === 'number')
        ? Math.max(0, (options as any).initialCounter)
        : 0;

    activeSession = {
      layoutId: l,
      drill: drill,
      wordRanges: wordRanges,
      index: 0,
      mistakes: 0,
      mistakeUnits: {},
      startTime: 0,
      acceptedUnits: [],
      streak: initStreak,
      lastStrokeTime: 0
    };
    if (typeof window !== 'undefined') window.adaptiveActive = true;

    // DOM panels
    if (typeof document !== 'undefined') {
      const panel = document.getElementById('adaptivePanel');
      const manuscript = document.getElementById('manuscript');
      const lessonPanel = document.getElementById('lessonPanel');

      if (lessonPanel) lessonPanel.hidden = true;
      if (manuscript) manuscript.hidden = true;
      if (panel) panel.hidden = false;

      const isKm = document.documentElement.classList.contains('site-km-mode');

      // Badges & top meta
      const stageBadge = document.getElementById('adaptiveStageBadge');
      if (stageBadge) stageBadge.textContent = isKm ? `ដំណាក់កាល ${s.stage}` : `Stage ${s.stage}`;

      const focusBadge = document.getElementById('adaptiveFocusBadge');
      const focusWrap = document.getElementById('adaptiveFocusWrap');
      const focusVal = document.getElementById('adaptiveFocusVal');
      if (drill.focusUnit) {
        if (focusBadge) {
          focusBadge.hidden = false;
          focusBadge.textContent = isKm ? `ផ្ដោតលើ៖ ${drill.focusUnit.toUpperCase()}` : `Focus: ${drill.focusUnit.toUpperCase()}`;
        }
        if (focusWrap) focusWrap.style.display = 'inline-flex';
        if (focusVal) focusVal.textContent = drill.focusUnit.toUpperCase();
      } else {
        if (focusBadge) focusBadge.hidden = true;
        if (focusWrap) focusWrap.style.display = 'none';
      }

      const countEl = document.getElementById('adaptiveUnlockedCount');
      if (countEl) {
        countEl.textContent = isKm
          ? `${s.unlockedUnits.length}/${(PROGRESSIONS[l] || []).length} សកម្ម`
          : `${s.unlockedUnits.length}/${(PROGRESSIONS[l] || []).length} Active`;
      }

      renderLetterStrip(null, l);
      updateAdaptiveFocusHud(l);
      renderAdaptiveChars();
      updateAdaptiveProgress();
      updateAdaptiveKeyHighlight();

      if (typeof clearText === 'function') clearText();

      // Scroll stage into view if newly starting (keeping full keyboard visible)
      if (!options || !(options as any).isAutoAdvance) {
        const doAdaptiveScroll = () => {
          const bWrap = document.getElementById('boardWrap');
          if (panel && !panel.hidden && bWrap) {
            const currentScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
            const vh = window.innerHeight || document.documentElement.clientHeight || 800;
            const boardRect = bWrap.getBoundingClientRect();
            const boardBottom = currentScrollY + boardRect.bottom;
            const panelTop = currentScrollY + panel.getBoundingClientRect().top;
            const targetY = Math.max(0, Math.max(panelTop - 8, boardBottom - vh + 12));
            window.scrollTo({ top: targetY, behavior: 'smooth' });
          }
        };
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(doAdaptiveScroll);
        }
        setTimeout(doAdaptiveScroll, 80);
      }
    }
  }

  function adaptiveHandleChar(val: any, el: any, stroke: any) {
    if ((typeof window !== 'undefined' && !window.adaptiveActive) || !activeSession) return;
    if (activeSession.index >= activeSession.drill.chars.length) return;

    const expected = activeSession.drill.chars[activeSession.index];
    if (!expected) return;

    const compFn = (typeof global !== 'undefined' && typeof global.compareTypingSequence === 'function')
      ? global.compareTypingSequence
      : (typeof compareTypingSequence === 'function' ? compareTypingSequence : (typeof window !== 'undefined' && typeof window.compareTypingSequence === 'function' ? window.compareTypingSequence : null));

    let isMatch = compFn
      ? compFn(val, expected)
      : (val === expected);
    let advanceUnits = 1;
    let acceptedVal = val;
    let acceptedExpected = expected;

    if (!isMatch && (activeSession.index + 1 < activeSession.drill.chars.length)) {
      const nextPair = expected + activeSession.drill.chars[activeSession.index + 1];
      if (typeof compareTypingSequence === 'function' && compareTypingSequence(val, nextPair)) {
        isMatch = true;
        advanceUnits = 2;
        acceptedExpected = nextPair;
      }
    }

    const now = Date.now();
    if (!activeSession.startTime) {
      activeSession.startTime = now;
      activeSession.lastStrokeTime = now;
    }
    const responseTimeMs = activeSession.lastStrokeTime ? Math.max(20, Math.min(5000, now - activeSession.lastStrokeTime)) : 200;
    activeSession.lastStrokeTime = now;

    // Record stroke in adaptive engine
    recordStroke(activeSession.layoutId, acceptedExpected, isMatch, responseTimeMs);

    // Record in Phase 6 Real-time tracker if available
    if (typeof PK_TRACKER !== 'undefined' && typeof PK_TRACKER.recordTypingUnit === 'function') {
      PK_TRACKER.recordTypingUnit({
        layout: activeSession.layoutId,
        lessonId: 'adaptive-stage-' + (loadAdaptiveState(activeSession.layoutId).stage || 1),
        exerciseId: 'adaptive-drill',
        unitIndex: activeSession.index,
        expected: acceptedExpected,
        produced: acceptedVal,
        correct: isMatch,
        strokeKeyId: stroke ? stroke.id : null,
        strokeLayer: stroke ? stroke.layer : null,
        expectedKeyId: activeSession.drill.keyIds[activeSession.index],
        expectedLayer: activeSession.drill.layers[activeSession.index]
      });
    }

    if (isMatch) {
      // Evaluate word completion if this character is the end of a word
      if (activeSession.wordRanges) {
        const curWord: any = activeSession.wordRanges.find(
          (wr: any) => activeSession.index >= wr.startIndex && activeSession.index <= wr.endIndex
        );
        if (curWord && activeSession.index === curWord.endIndex && !curWord.completed) {
          curWord.completed = true;
          const prev = (typeof activeSession.streak === 'number') ? activeSession.streak : 0;
          if (curWord.hadMistake) {
            activeSession.streak = Math.max(0, prev - 10);
          } else {
            activeSession.streak = prev + 10;
          }
          curWord.scoreDelta = activeSession.streak - prev;
        }
      }

      activeSession.acceptedUnits.push({
        index: activeSession.index,
        count: advanceUnits,
        val: acceptedVal,
        expected: acceptedExpected
      });
      if (typeof insertText === 'function') insertText(val);
      if (typeof recordKeystroke === 'function') recordKeystroke(true);
      activeSession.index += advanceUnits;

      if (el) {
        el.classList.add('correct');
        setTimeout(() => el.classList.remove('correct'), 260);
      }
      if (typeof emberBurst === 'function') emberBurst(el, null, 5, null);
      if (typeof runeRing === 'function') runeRing(el);

      if (activeSession.index >= activeSession.drill.chars.length) {
        finishAdaptiveSession();
      } else {
        renderAdaptiveChars();
        updateAdaptiveProgress();
        updateAdaptiveKeyHighlight();
        renderLetterStrip(null, activeSession.layoutId);
      }
    } else {
      activeSession.mistakes++;
      if (activeSession.wordRanges) {
        const curWord: any = activeSession.wordRanges.find(
          (wr: any) => activeSession.index >= wr.startIndex && activeSession.index <= wr.endIndex
        );
        if (curWord) {
          curWord.hadMistake = true;
        }
      }
      activeSession.mistakeUnits[expected] = (activeSession.mistakeUnits[expected] || 0) + 1;
      if (typeof recordKeystroke === 'function') recordKeystroke(false);

      if (el) {
        el.classList.add('wrong');
        setTimeout(() => el.classList.remove('wrong'), 300);
      }

      if (typeof document !== 'undefined') {
        const curChar = document.querySelector('#adaptiveCharRow .lc-char.current');
        if (curChar) {
          curChar.classList.add('shake');
          setTimeout(() => curChar.classList.remove('shake'), 300);
        }
      }
      updateAdaptiveProgress();
      renderLetterStrip(null, activeSession.layoutId);
    }
  }

  function adaptiveHandleBackspace() {
    if ((typeof window !== 'undefined' && !window.adaptiveActive) || !activeSession) return;
    if (activeSession.index <= 0 || !activeSession.acceptedUnits.length) return;

    const last = activeSession.acceptedUnits.pop();
    const count = (last && last.count) || 1;
    activeSession.index = Math.max(0, activeSession.index - count);

    // If backspacing into an already completed word, revert the scoreDelta
    if (activeSession.wordRanges) {
      const curWord: any = activeSession.wordRanges.find(
        (wr: any) => activeSession.index === wr.endIndex && wr.completed
      );
      if (curWord) {
        activeSession.streak = Math.max(0, (activeSession.streak || 0) - curWord.scoreDelta);
        curWord.completed = false;
        curWord.scoreDelta = 0;
      }
    }

    if (typeof backspaceText === 'function') {
      backspaceText(last.val);
    }
    if (typeof PK_TRACKER !== 'undefined' && typeof PK_TRACKER.recordBackspace === 'function') {
      PK_TRACKER.recordBackspace({
        layout: activeSession.layoutId,
        lessonId: 'adaptive-stage-' + (loadAdaptiveState(activeSession.layoutId).stage || 1)
      });
    }

    renderAdaptiveChars();
    updateAdaptiveProgress();
    updateAdaptiveKeyHighlight();
  }

  function finishAdaptiveSession() {
    if (!activeSession || !activeSession.drill || !activeSession.drill.chars) return;
    const totalChars = activeSession.drill.chars.length;
    if (totalChars === 0) return;
    const attempts = totalChars + activeSession.mistakes;
    if (attempts === 0) return;
    const elapsed = Math.max(0.5, (Date.now() - (activeSession.startTime || Date.now())) / 1000);
    const accuracy = Math.min(100, Math.max(0, Math.round((totalChars / attempts) * 100)));
    const rawWpm = (elapsed >= 0.5 && Number.isFinite(elapsed)) ? (totalChars / 5) / (elapsed / 60) : 0;
    const wpm = (Number.isFinite(rawWpm) && rawWpm >= 0) ? Math.min(180, Math.max(0, Math.round(rawWpm))) : 0;
    const currentLayoutId = activeSession.layoutId;

    const summaryResult = completeAdaptiveSession(activeSession.layoutId, activeSession.drill, {
      accuracy: accuracy,
      wpm: wpm,
      mistakes: activeSession.mistakes,
      timeSec: elapsed
    });

    // Record in Phase 7 Progress
    if (typeof PK_PROGRESS !== 'undefined' && typeof PK_PROGRESS.recordLessonAttempt === 'function') {
      PK_PROGRESS.recordLessonAttempt({
        layoutId: activeSession.layoutId,
        lessonId: 'adaptive-stage-' + summaryResult.stage,
        levelId: 'adaptive',
        accuracy: accuracy,
        wpm: wpm,
        timeSec: elapsed,
        mistakes: activeSession.mistakes,
        corrections: activeSession.acceptedUnits.length,
        units: totalChars,
        threshold: 85,
        sections: activeSession.drill.sections || []
      });
    }

    // Audio & visuals
    if (typeof playChime === 'function') playChime();
    if (typeof confettiBurst === 'function') {
      const rect = (typeof boardWrap !== 'undefined' && boardWrap ? boardWrap : document.body).getBoundingClientRect();
      confettiBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.3, accuracy === 100 ? 36 : 24);
    }
    if (typeof streakCelebrationBurst === 'function') {
      streakCelebrationBurst(accuracy === 100 ? 42 : 28, null);
    }

    // Continuous uninterrupted practice: seamlessly start next round and display clean inline feedback
    // Modal popup completely removed per user request: zero modal popups
    startAdaptiveSession(currentLayoutId, { isAutoAdvance: true });
    showInlineRoundToast(summaryResult);
  }

  function showAdaptiveSummaryModal(res: any) {
    // Intentionally completely removed per user request: No modal popups in Adaptive Practice
    if (typeof document === 'undefined') return;
    const existing = document.querySelector('.adaptive-complete-overlay');
    if (existing) existing.remove();
  }

  function exitSession(keepSummary = false) {
    if (typeof window !== 'undefined') window.adaptiveActive = false;
    activeSession = null;
    if (roundToastTimer) {
      clearTimeout(roundToastTimer);
      roundToastTimer = null;
    }

    if (highlightedAdaptiveKeyId && typeof keyEls !== 'undefined' && keyEls[highlightedAdaptiveKeyId]) {
      keyEls[highlightedAdaptiveKeyId].classList.remove('lesson-target');
    }
    if (highlightedAdaptiveModId && typeof keyEls !== 'undefined' && keyEls[highlightedAdaptiveModId]) {
      keyEls[highlightedAdaptiveModId].classList.remove('modifier-target');
    }
    highlightedAdaptiveKeyId = null;
    highlightedAdaptiveModId = null;
    if (typeof setActiveFinger === 'function') setActiveFinger(null);

    if (typeof document !== 'undefined') {
      const panel = document.getElementById('adaptivePanel');
      const manuscript = document.getElementById('manuscript');
      if (panel) panel.hidden = true;
      if (manuscript) manuscript.hidden = false;

      if (!keepSummary) {
        const overlay = document.querySelector('.adaptive-complete-overlay');
        if (overlay) overlay.remove();
      }

      updateSidebarCard();
      if (typeof renderLessonStrip === 'function') renderLessonStrip();
    }
  }

  // DOM Event Bindings
  function initDOMBindings() {
    if (typeof document === 'undefined') return;

    const exitBtn = document.getElementById('adaptiveExitBtn');
    if (exitBtn) {
      exitBtn.addEventListener('click', () => exitSession(false));
    }

    const resetBtn = document.getElementById('adaptiveResetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', async () => {
        const ok = (typeof templeConfirm === 'function')
          ? await templeConfirm('Reset Adaptive Practice progress for this layout? You will restart from the initial letters at 0% completion.', { title: 'Reset Adaptive Progress?', danger: true, confirmLabel: 'Yes, reset' })
          : confirm('Reset Adaptive Practice progress for this layout?');
        if (!ok) return;
        const activeL: any = (activeSession && activeSession.layoutId) || (typeof window !== 'undefined' && window.currentLayoutId) || (typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'english');
        const l = normalizeLayout(activeL);
        resetAdaptiveState(l);
        renderLetterStrip(null, l);
        updateSidebarCard();
        startAdaptiveSession(l);
      });
    }

    const lshBtn = document.getElementById('lshAdaptiveBtn');
    if (lshBtn) {
      lshBtn.addEventListener('click', () => {
        const activeL: any = (activeSession && activeSession.layoutId) || (typeof window !== 'undefined' && window.currentLayoutId) || (typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'english');
        startAdaptiveSession(activeL);
      });
    }

    const startBtn = document.getElementById('adaptiveStartBtn');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        const activeL: any = (activeSession && activeSession.layoutId) || (typeof window !== 'undefined' && window.currentLayoutId) || (typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'english');
        startAdaptiveSession(activeL);
      });
    }

    updateSidebarCard();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initDOMBindings);
    } else {
      initDOMBindings();
    }
  }

  // Expose global methods
  if (typeof window !== 'undefined') {
    window.adaptiveHandleChar = adaptiveHandleChar;
    window.adaptiveHandleBackspace = adaptiveHandleBackspace;
  }

  function refreshLang() {
    const l = normalizeLayout(typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'english');
    updateSidebarCard(l);
    renderLetterStrip(null, l);
    updateAdaptiveFocusHud(l);
    if (activeSession && typeof document !== 'undefined') {
      const isKm = document.documentElement.classList.contains('site-km-mode');
      const stageBadge = document.getElementById('adaptiveStageBadge');
      if (stageBadge && activeSession.drill) {
        const s = loadAdaptiveState(l);
        stageBadge.textContent = isKm ? `ដំណាក់កាល ${s.stage}` : `Stage ${s.stage}`;
      }
      const focusBadge = document.getElementById('adaptiveFocusBadge');
      if (focusBadge && activeSession.drill && activeSession.drill.focusUnit) {
        focusBadge.textContent = isKm ? `ផ្ដោតលើ៖ ${activeSession.drill.focusUnit.toUpperCase()}` : `Focus: ${activeSession.drill.focusUnit.toUpperCase()}`;
      }
      const countEl = document.getElementById('adaptiveUnlockedCount');
      if (countEl) {
        const s = loadAdaptiveState(l);
        countEl.textContent = isKm
          ? `${s.unlockedUnits.length}/${(PROGRESSIONS[l] || []).length} សកម្ម`
          : `${s.unlockedUnits.length}/${(PROGRESSIONS[l] || []).length} Active`;
      }
    }
  }

  /* ============================================================
     EXPORTED API
     ============================================================ */
  const api: any = {
    PROGRESSIONS,
    INITIAL_ACTIVE_SETS,
    CONFIG,
    loadAdaptiveState,
    saveAdaptiveState,
    resetAdaptiveState,
    sanitizeAdaptiveState,
    getUnitState,
    getAllUnitsStatus,
    checkCanUnlockNext,
    unlockNextLetter,
    getValidWordsForUnlocked,
    generateAdaptiveDrill,
    generatePhonotacticKhmerSyllable,
    generatePhonotacticKhmerWordStream,
    recordStroke,
    completeAdaptiveSession,
    getVocabList,
    normalizeLayout,
    renderLetterStrip,
    updateSidebarCard,
    startAdaptiveSession,
    exitSession,
    refreshLang,
    adaptiveHandleChar,
    adaptiveHandleBackspace,
    showAdaptiveSummaryModal,
    evaluateWeaknesses,
    getWeakKeyFocus,
    getRecommendationExplanation,
    resolveKeyAndFinger,
    getActiveSession: () => activeSession,
    getStreak: () => activeSession ? (activeSession.streak || 0) : 0,
    setStreak: (val: any) => {
      if (activeSession) {
        activeSession.streak = Math.max(0, val);
        updateAdaptiveProgress();
      }
    },
    getCounter: () => activeSession ? (activeSession.streak || 0) : 0,
    setCounter: (val: any) => {
      if (activeSession) {
        activeSession.streak = Math.max(0, val);
        updateAdaptiveProgress();
      }
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.PK_ADAPTIVE = api;

})(typeof window !== 'undefined' ? window : global);
