var WORD_BANK: any = window.WORD_BANK || ['អាវ','តា','យាយ','មាន','ខាន','បាន','ចាន','តារា','កាច'];
var WORD_BANK_EN: any = window.WORD_BANK_EN || ['cat','dog','sun','run','desk','lamp','fish','bird','tree','king','fast','slow','jump','walk','hand','word','type','game','song','play'];
window.WORD_BANK = WORD_BANK;
window.WORD_BANK_EN = WORD_BANK_EN;
var collapsedLevels: any = null;
var LEVEL_SETS: Record<string, any>, LEVELS: any[], LESSON_SETS: Record<string, any>, LESSONS: Record<string, any>, TOTAL_LESSONS_ALL_LAYOUTS: number;

function escapeHtml(str: any){
  if(str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
/* ============================================================
   PK Khmer Type — Structured Lessons, Levels & Remedial Drills
   ============================================================ */

const STANDARD_ROWS = [ROW1, ROW2, ROW3, ROW4, ROW5];
const KEY_BY_ID: Record<string, any> = {};
STANDARD_ROWS.forEach(row=> row.forEach(k=>{ if(k.kind==='glyph') KEY_BY_ID[k.id] = k; }));

/* Parallel key tables for the NiDA and English layouts, used to build
   their own (home-row-focused) lesson courses further below. */
function buildKeyById(rows: any){
  const map: Record<string, any> = {};
  rows.forEach((row: any)=> row.forEach((k: any)=>{ if(k.kind==='glyph') map[k.id] = k; }));
  return map;
}
const KEY_BY_ID_NIDA = buildKeyById([ROW1_NIDA, ROW2_NIDA, ROW3_NIDA, ROW4_NIDA, ROW5_NIDA]);
const KEY_BY_ID_EN = buildKeyById([ROW1_EN, ROW2_EN, ROW3_EN, ROW4_EN, ROW5_EN]);

function charFor(id: any, layer: any){
  if(id === 'space') return 'Space';
  const table = (currentLayoutId==='nida') ? KEY_BY_ID_NIDA
    : (currentLayoutId==='english') ? KEY_BY_ID_EN
    : KEY_BY_ID;
  const k = table[id];
  if(!k) return '';
  const lyr = layer || 'base';
  const v = k[lyr];
  return (v !== undefined && v !== '') ? v : (k.base || '');
}

function formatDisplayGlyph(ch: any){
  if(!ch) return '';
  if(ch === ' ') return 'Space';
  const code = ch.codePointAt(0);
  // Khmer combining marks (Coeng 0x17D2, vowels 0x17B4-0x17BD, diacritics 0x17C6-0x17D3)
  // Need a base dotted circle (◌ U+25CC) so they render legibly instead of collapsing into a dot
  if((code >= 0x17B4 && code <= 0x17D3) || code === 0x17DD){
    return '\u25CC' + ch;
  }
  return ch;
}

const FINGER_LABELS: Record<string, any> = {
  lp:'Left Pinky', lr:'Left Ring', lm:'Left Middle', li:'Left Index',
  ri:'Right Index', rm:'Right Middle', rr:'Right Ring', rp:'Right Pinky',
  lt:'Left Thumb', rt:'Right Thumb'
};
const FINGER_LABELS_KM: Record<string, any> = {
  lp:'ម្រាមកូនឆ្វេង', lr:'ម្រាមនាងឆ្វេង', lm:'ម្រាមកណ្ដាលឆ្វេង', li:'ម្រាមចង្អុលឆ្វេង',
  ri:'ម្រាមចង្អុលស្ដាំ', rm:'ម្រាមកណ្ដាលស្ដាំ', rr:'ម្រាមនាងស្ដាំ', rp:'ម្រាមកូនស្ដាំ',
  lt:'មេដៃឆ្វេង', rt:'មេដៃស្ដាំ'
};
function fingerLabel(id: any){
  const isKm = typeof document !== 'undefined' && document.documentElement.classList.contains('site-km-mode');
  const fid = KEY_FINGER[id];
  if(isKm && FINGER_LABELS_KM[fid]) return FINGER_LABELS_KM[fid];
  return FINGER_LABELS[fid] || '';
}

const KEY_LABELS: Record<string, any> = {
  semicolon:';', quote:"'", backslash:'\\', comma:',', period:'.', slash:'/',
  grave:'`', minus:'-', equal:'=', bracketL:'[', bracketR:']', space:'Space'
};
function keyLabel(id: any){
  if(id === 'space') return 'Space';
  if(KEY_LABELS[id]) return KEY_LABELS[id];
  if(/^k\d$/.test(id)) return id.slice(1);
  return id.toUpperCase();
}

/* Return required space layer: 'base' on English and NiDA ZWSP (\u200B), 'shift' on Standard / visible space */
function spaceLayerFor(table: any, ch: any){
  if(typeof currentLayoutId !== 'undefined' && currentLayoutId === 'english') return 'base';
  if(table && table === KEY_BY_ID_EN) return 'base';
  if((typeof currentLayoutId !== 'undefined' && currentLayoutId === 'nida') || (table && table === KEY_BY_ID_NIDA)){
    if(ch === '\u200B') return 'base';
    return 'shift';
  }
  return 'shift';
}
function spaceEntry(table?: any, ch = ' '){
  return { id: 'space', layer: spaceLayerFor(table, ch), ch: ch };
}

/* entry = one drillable {key id, layer, character} triple.
   Reads from `table` when given (used for the NiDA/English home-row
   courses further below), falling back to the standard Khmer table. */
function entriesFromIds(ids: any, layer: any, table?: any){
  const src = table || KEY_BY_ID;
  return ids.map((id: any)=> {
    if(id === 'space') return spaceEntry(table);
    const k = src[id];
    const v = k ? k[layer] : undefined;
    const ch = (v !== undefined && v !== '') ? v : '';
    return {id, layer, ch};
  }).filter((e: any)=> e.ch);
}
function resolveCharLocation(ch: any, table?: any){
  const src = table || ((typeof currentLayoutId !== 'undefined' && currentLayoutId==='nida') ? KEY_BY_ID_NIDA
    : (typeof currentLayoutId !== 'undefined' && currentLayoutId==='english') ? KEY_BY_ID_EN
    : KEY_BY_ID);
  if(!src) return null;
  if(ch === ' ' || ch === '\u200B') return spaceEntry(src, ch);
  if(ch === '្' && (src === KEY_BY_ID || (typeof currentLayoutId !== 'undefined' && currentLayoutId === 'standard'))){
    return { id: 'space', layer: 'base', ch: '្' };
  }
  for(const id in src){
    const k = src[id];
    if(k.base===ch) return {id, layer:'base', ch};
    if(k.shift===ch) return {id, layer:'shift', ch};
    if(k.ctrl===ch) return {id, layer:'ctrl', ch};
    if(k.altgr===ch) return {id, layer:'altgr', ch};
  }
  return null;
}
if(typeof window !== 'undefined'){
  window.resolveCharLocation = resolveCharLocation;
}
function materialize(entries: any, sections?: any){
  return {
    chars: entries.map((e: any)=> e.ch),
    layers: entries.map((e: any)=> e.layer),
    keyIds: entries.map((e: any)=> e.id),
    sections: sections || [
      { id: 'sec_1', type: 'drill', title: 'Exercise 1', startIndex: 0, endIndex: Math.max(0, entries.length - 1), totalUnits: entries.length }
    ]
  };
}
function pickRandom(arr: any){ return arr[Math.floor(Math.random()*arr.length)]; }

function shuffled(arr: any){
  const a = arr.slice();
  for(let i=a.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}

/* ---- exercise generators (operate on arrays of entries) ---- */

/* Introduce new keys strictly within their allowed content.
   If lesson examples are specified, LESSON EXAMPLES is the source of truth:
   content is generated strictly and exclusively from those example tokens.
   Never introduces or mixes characters from prior or unrelated lessons. */
function seqIntro(newEntries: any, priorEntries: any, opts={}){
  const soloReps = (opts as any).soloReps ?? 4;
  const examples = (opts as any).examples || [];
  const seq: any[] = [];
  const table = (opts as any).table;

  const pushToken = (tok: any) => {
    for(const ch of tok){
      if(ch === ' '){
        seq.push(spaceEntry(table));
      } else {
        const loc = resolveCharLocation(ch, table);
        if(loc) seq.push(loc);
        else seq.push({ id: ch, layer: 'base', ch: ch });
      }
    }
  };

  // If examples are provided, strictly generate practice content from examples only
  if(examples && examples.length){
    // Pattern 1: Direct sequence (e.g. aa ;;)
    examples.forEach((ex: any) => {
      pushToken(ex);
      seq.push(spaceEntry(table));
    });

    // Pattern 2: Doubled pairs (e.g. aa aa ;; ;;)
    examples.forEach((ex: any) => {
      pushToken(ex);
      seq.push(spaceEntry(table));
      pushToken(ex);
      seq.push(spaceEntry(table));
    });

    // Pattern 3: Varied / reversed / alternating combinations (e.g. ;; aa ;; aa)
    if(examples.length >= 2){
      const rev = examples.slice().reverse();
      for(let r=0; r<2; r++){
        rev.forEach((ex: any) => {
          pushToken(ex);
          seq.push(spaceEntry(table));
        });
      }
      for(let r=0; r<2; r++){
        examples.forEach((ex: any) => {
          pushToken(ex);
          seq.push(spaceEntry(table));
        });
      }
    } else {
      for(let r=0; r<4; r++){
        pushToken(examples[0]);
        seq.push(spaceEntry(table));
      }
    }

    while(seq.length && seq[seq.length-1].ch === ' ') seq.pop();
    return seq;
  }

  // Fallback when no examples are provided: practice solely the new entries
  newEntries.forEach((e: any)=>{
    for(let r=0;r<soloReps;r++) seq.push(e);
    seq.push(spaceEntry(table));
  });

  if(newEntries.length >= 2){
    for(let r=0;r<2;r++){
      newEntries.forEach((e: any)=> seq.push(e));
      seq.push(spaceEntry(table));
    }
    newEntries.forEach((e: any)=>{
      seq.push(e); seq.push(e);
      seq.push(spaceEntry(table));
    });
  }

  while(seq.length && seq[seq.length-1].ch === ' ') seq.pop();
  return seq;
}

/* Fixed-length combinations repeated `count` times with spaced rhythm.
   When examples are provided, repetition is kept strictly within the examples. */
function seqCombo(pool: any, comboLen: any, count: any, examples?: any){
  const seq: any[] = [];
  if(examples && examples.length){
    const pushToken = (tok: any) => {
      for(const ch of tok){
        if(ch === ' ') seq.push(spaceEntry());
        else {
          const loc = resolveCharLocation(ch);
          if(loc) seq.push(loc);
        }
      }
    };
    const repeats = Math.max(2, Math.floor(count / examples.length));
    for(let i=0; i<repeats; i++){
      examples.forEach((ex: any) => {
        pushToken(ex);
        seq.push(spaceEntry());
      });
    }
    while(seq.length && seq[seq.length-1].ch === ' ') seq.pop();
    return seq;
  }
  for(let i=0;i<count;i++){
    for(let c=0;c<comboLen;c++) seq.push(pickRandom(pool));
    seq.push(spaceEntry());
  }
  while(seq.length && seq[seq.length-1].ch === ' ') seq.pop();
  return seq;
}

/* Randomized drill/review/test sequence with natural spaced 2-3 character syllables. */
function seqRandom(pool: any, length: any){
  const seq: any[] = []; let lastCh = null;
  let wordLen = 0;
  let targetChunk = 2 + (Math.random() > 0.5 ? 1 : 0);
  for(let i=0;i<length;i++){
    let e, tries=0;
    do{ e = pickRandom(pool); tries++; } while(e.ch===lastCh && pool.length>1 && tries<10);
    lastCh = e.ch;
    seq.push(e);
    wordLen++;
    if(wordLen >= targetChunk && i < length - 1){
      seq.push(spaceEntry());
      wordLen = 0;
      targetChunk = 2 + (Math.random() > 0.5 ? 1 : 0);
    }
  }
  while(seq.length && seq[seq.length-1].ch === ' ') seq.pop();
  return seq;
}

function getTypingUnits(text: any, layoutId: any) {
  if (typeof splitIntoTypingUnits === 'function') {
    return splitIntoTypingUnits(text, layoutId);
  }
  if (typeof window !== 'undefined' && typeof window.splitIntoTypingUnits === 'function') {
    return window.splitIntoTypingUnits(text, layoutId);
  }
  if (typeof global !== 'undefined' && typeof global.splitIntoTypingUnits === 'function') {
    return global.splitIntoTypingUnits(text, layoutId);
  }
  if (!text) return [];
  const compoundList = (typeof KHMER_COMPOUND_VOWELS !== 'undefined')
    ? KHMER_COMPOUND_VOWELS
    : ((typeof window !== 'undefined' && window.KHMER_COMPOUND_VOWELS) || (typeof global !== 'undefined' && global.KHMER_COMPOUND_VOWELS) || ['\u17BB\u17C6', '\u17BB\u17C7', '\u17B6\u17C6', '\u17C1\u17C7', '\u17C4\u17C7']);
  const normFn = (typeof normalizeInput === 'function')
    ? normalizeInput
    : (typeof window !== 'undefined' && typeof window.normalizeInput === 'function' ? window.normalizeInput : (typeof global !== 'undefined' && typeof global.normalizeInput === 'function' ? global.normalizeInput : null));
  const normalized = normFn ? normFn(text) : String(text).normalize('NFD');
  const units: any[] = [];
  let i = 0;
  while (i < normalized.length) {
    if ((layoutId === 'nida' || layoutId === 'standard') && i + 1 < normalized.length) {
      const pair = normalized.slice(i, i + 2);
      if (compoundList.includes(pair)) {
        units.push(pair);
        i += 2;
        continue;
      }
    }
    const code = normalized.codePointAt(i) ?? 0;
    const ch = String.fromCodePoint(code);
    units.push(ch);
    i += ch.length;
  }
  return units;
}

function seqWords(words: any, table?: any, layoutId?: any){
  const seq: any[] = [];
  const layout = layoutId || ((table === KEY_BY_ID_NIDA || (typeof currentLayoutId !== 'undefined' && currentLayoutId === 'nida')) ? 'nida'
               : (table === KEY_BY_ID_EN || (typeof currentLayoutId !== 'undefined' && currentLayoutId === 'english')) ? 'english'
               : 'standard');
  shuffled(words).forEach((w: any)=>{
    const units = getTypingUnits(w, layout);
    for(const u of units){
      const loc = resolveCharLocation(u, table);
      if(loc) seq.push(loc);
    }
    seq.push(spaceEntry(table));
  });
  while(seq.length && seq[seq.length-1].ch === ' ') seq.pop();
  return seq;
}
if(typeof window !== 'undefined') window.seqWords = seqWords;
if(typeof global !== 'undefined') global.seqWords = seqWords;

/* Intelligent mistake review: pairs each missed character with contrasting context keys.
   Never produces consecutive identical letters (e.g. never 'កក' or 'ក ក ក').
   Generates rhythmic, bite-sized Khmer syllables (2-3 chars) for maximum muscle memory. */
function seqReviewMistakes(missedEntries: any){
  if(!missedEntries || !missedEntries.length) return [];
  // Filter out any empty or whitespace entries
  const valid = missedEntries.filter((m: any) => m && m.ch && m.ch.trim() !== '');
  const targets = valid.length ? valid : missedEntries;
  if(!targets.length) return [];

  const seq: any[] = [];
  function addWord(arr: any){
    if(!arr || !arr.length) return;
    for(let i=0; i<arr.length; i++){
      const item = arr[i];
      if(!item || !item.ch) continue;
      seq.push(item);
    }
    seq.push(spaceEntry());
  }

  if(targets.length === 1){
    const m = targets[0];
    // Rhythmic cadence drills exclusively on the single missed character
    addWord([m, m, m]);
    addWord([m]);
    addWord([m, m]);
    addWord([m, m, m]);
    addWord([m, m]);
    addWord([m]);
    addWord([m, m]);
    addWord([m, m, m]);
    addWord([m]);
    addWord([m, m]);
    addWord([m, m, m, m]);
    addWord([m, m]);
    addWord([m]);
  } else if(targets.length === 2){
    const m1 = targets[0];
    const m2 = targets[1];
    // Focused combinations purely between the two missed keys
    addWord([m1, m1, m1]);
    addWord([m2, m2, m2]);
    addWord([m1, m2]);
    addWord([m2, m1]);
    addWord([m1, m1, m2]);
    addWord([m2, m2, m1]);
    addWord([m1, m2, m1]);
    addWord([m2, m1, m2]);
    addWord([m1, m2]);
    addWord([m2, m1]);
    addWord([m1, m1]);
    addWord([m2, m2]);
    addWord([m1, m2, m1, m2]);
  } else {
    // 3 or more missed characters: isolated bursts followed by pure combinations
    targets.forEach((m: any) => {
      addWord([m, m, m]);
    });
    for(let i = 0; i < targets.length; i++){
      const m1 = targets[i];
      const m2 = targets[(i + 1) % targets.length];
      addWord([m1, m2]);
      addWord([m2, m1]);
    }
    for(let i = 0; i < targets.length; i++){
      const m1 = targets[i];
      const m2 = targets[(i + 1) % targets.length];
      const m3 = targets[(i + 2) % targets.length];
      addWord([m1, m2, m3]);
    }
    for(let i = 0; i < targets.length; i++){
      const m1 = targets[i];
      const m2 = targets[(i + 1) % targets.length];
      addWord([m1, m1, m2]);
      addWord([m2, m2, m1]);
    }
  }

  while(seq.length && seq[seq.length-1].ch === ' ') seq.pop();
  return seq;
}

let LEVELS_STANDARD = [
  {id:1, title:'Level 1 · Home Row Basics'},
  {id:2, title:'Level 2 · Home Row Combinations'},
  {id:3, title:'Level 3 · Home Row + Shift'},
  {id:4, title:'Level 4 · Remaining Consonants'},
  {id:5, title:'Level 5 · Vowels & Signs'},
  {id:6, title:'Level 6 · Khmer Numerals'},
  {id:7, title:'Level 7 · Ctrl / AltGr Layers'},
  {id:8, title:'Level 8 · Full Keyboard & Mastery'},
];

let LEVELS_NIDA = [
  {id:1, title:'Level 1 · Beginner: Consonants & Core Vowels'},
  {id:2, title:'Level 2 · Intermediate: Subscripts (Coeng J)'},
  {id:3, title:'Level 3 · Advanced: Independent Vowels & Signs'},
  {id:4, title:'Level 4 · Master: Numerals & Fluid Prose'},
];

let LEVELS_ENGLISH = [
  {id:1, title:'Level 1 · Home Row Basics'},
  {id:2, title:'Level 2 · Home Row Combinations'},
  {id:3, title:'Level 3 · Top Row Reach'},
  {id:4, title:'Level 4 · Bottom Row Reach'},
  {id:5, title:'Level 5 · Shift Layer & Punctuation'},
  {id:6, title:'Level 6 · Full Keyboard Sentences'},
  {id:9, title:'Level 4 · Word Practice'},
];

window.LEVEL_SETS = LEVEL_SETS = {
  standard: LEVELS_STANDARD,
  nida: LEVELS_NIDA,
  english: LEVELS_ENGLISH,
};

window.LEVELS = LEVELS = LEVEL_SETS[currentLayoutId] || LEVELS_STANDARD;

function buildCourse(){
  const lessons: any[] = [];
  let nextId = 1;
  let pool: any[] = [];

  function addLesson(level: any, type: any, title: any, subtitle: any, generateFn: any, opts={}){
    const id = nextId++;
    const defaultThreshold = type==='test' ? 90 : type==='review' ? 88 : 85;
    lessons.push({
      id, level, type, title, subtitle,
      layer: (opts as any).newLayer || 'base',
      threshold: (opts as any).threshold ?? defaultThreshold,
      newIds: (opts as any).newIds || [],
      newLayer: (opts as any).newLayer || 'base',
      examples: (opts as any).examples || [],
      generate: generateFn,
    });
    return id;
  }
  const modLabel = {base:'No modifier', shift:'Hold Shift', ctrl:'Hold Ctrl', altgr:'Hold AltGr'};

  /* ===== LEVEL 1 — Home Row Basics (Lessons 1-8) =====
     Starts strictly with Anchor Keys F & J (ថ & ញ). No G (ង) or H (ហ) until later! */

  // Lesson 1: Index Anchors F & J (Left Index = ថ, Right Index = ញ)
  {
    const ids = ['f', 'j'];
    const ex = ['ថ ថ', 'ញ ញ', 'ថថ ញញ', 'ថញ ញថ'];
    addLesson(1, 'intro', 'Home Row — Index Anchors (F & J)', 'Left Index F (ថ) · Right Index J (ញ)',
      ()=> materialize(seqIntro(entriesFromIds(ids,'base'), [], {soloReps:4, examples:ex})),
      {newIds:ids, newLayer:'base', examples:ex});
    pool = pool.concat(entriesFromIds(ids,'base'));
  }

  // Lesson 2: Middle Fingers D & K (Left Middle = ដ, Right Middle = ក)
  {
    const ids = ['d', 'k'];
    const ex = ['ដ ដ', 'ក ក', 'ដដ កក', 'ដក', 'កដ'];
    const priorSnap = pool.slice();
    addLesson(1, 'intro', 'Home Row — Middle Fingers (D & K)', 'Left Middle D (ដ) · Right Middle K (ក)',
      ()=> materialize(seqIntro(entriesFromIds(ids,'base'), priorSnap, {soloReps:4, examples:ex})),
      {newIds:ids, newLayer:'base', examples:ex});
    pool = pool.concat(entriesFromIds(ids,'base'));
  }

  // Lesson 3: 4 Keys Combined (F, J, D, K)
  {
    const ids = ['f', 'j', 'd', 'k'];
    const ex = ['ថដ', 'ញក', 'ដក', 'ថញ', 'កក', 'ដដ'];
    const snap = pool.slice();
    addLesson(1, 'combo', 'Home Row — 4 Keys Combined', 'Index & Middle Anchors · ថ ញ ដ ក',
      ()=> materialize(seqCombo(snap, 2, 8, ex)),
      {newIds:ids, newLayer:'base', examples:ex});
  }

  // Lesson 4: Index Reach G & H (Left Reach = ង, Right Reach = ហ)
  {
    const ids = ['g', 'h'];
    const ex = ['ង ង', 'ហ ហ', 'ថង', 'ញហ', 'ងហ', 'ហង'];
    const priorSnap = pool.slice();
    addLesson(1, 'intro', 'Home Row — Index Reach (G & H)', 'Left Reach G (ង) · Right Reach H (ហ)',
      ()=> materialize(seqIntro(entriesFromIds(ids,'base'), priorSnap, {soloReps:4, examples:ex})),
      {newIds:ids, newLayer:'base', examples:ex});
    pool = pool.concat(entriesFromIds(ids,'base'));
  }

  // Lesson 5: Center 6 Keys Combined (F, J, D, K, G, H)
  {
    const ids = ['g', 'h', 'f', 'j', 'd', 'k'];
    const ex = ['កក', 'ដក', 'ងហ', 'កង', 'ដង', 'ហង'];
    const snap = pool.slice();
    addLesson(1, 'combo', 'Home Row — Center 6 Keys', 'All Index & Middle Keys · ថ ញ ដ ក ង ហ',
      ()=> materialize(seqCombo(snap, 2, 9, ex)),
      {newIds:ids, newLayer:'base', examples:ex});
  }

  // Lesson 6: Ring Fingers S & L (Left Ring = ស, Right Ring = ល)
  {
    const ids = ['s', 'l'];
    const ex = ['ស ស', 'ល ល', 'សល', 'សក', 'លក', 'ហល'];
    const priorSnap = pool.slice();
    addLesson(1, 'intro', 'Home Row — Ring Fingers (S & L)', 'Left Ring S (ស) · Right Ring L (ល)',
      ()=> materialize(seqIntro(entriesFromIds(ids,'base'), priorSnap, {soloReps:4, examples:ex})),
      {newIds:ids, newLayer:'base', examples:ex});
    pool = pool.concat(entriesFromIds(ids,'base'));
  }

  // Lesson 7: Pinky Fingers & Vowel A (A, ;, ')
  {
    const ids = ['a', 'semicolon', 'quote'];
    const ex = ['កា', 'សា', 'ដា', 'លះ', 'សះ', 'កះ'];
    const priorSnap = pool.slice();
    addLesson(1, 'intro', "Home Row — Pinky Keys & Vowel A", "Left Pinky A (ា) · Right Pinky ; (ះ) & ' (់)",
      ()=> materialize(seqIntro(entriesFromIds(ids,'base'), priorSnap, {soloReps:4, examples:ex})),
      {newIds:ids, newLayer:'base', examples:ex});
    pool = pool.concat(entriesFromIds(ids,'base'));
  }

  // Lesson 8: Home Row Words — First real Khmer words entirely from Home Row!
  {
    const ids = ['f','j','d','k','g','h','s','l','a','semicolon','quote'];
    const ex = ['សាលា', 'កាក់', 'ដាក់', 'ហាល', 'កាល', 'ដក', 'កក', 'កា', 'សា'];
    addLesson(1, 'words', 'Home Row Words — Complete Home Row', 'Real Khmer words from Home Row keys',
      ()=> materialize(seqWords(ex)),
      {newIds:ids, newLayer:'base', examples:ex});
  }

  /* ===== LEVEL 2 — Home Row Combinations & Speed ===== */
  {
    const snap = pool.slice();
    const ex2 = ['កា', 'ដក', 'សា', 'លក', 'ថញ', 'ងហ'];
    addLesson(2,'combo','Two-Character Combos','Pairs drawn from the Home Row',
      ()=> materialize(seqCombo(snap, 2, 12, ex2)), {examples:ex2});

    const ex3 = ['កាក់', 'ដាក់', 'ហាល', 'កាល', 'ងាក'];
    addLesson(2,'combo','Three-Character Syllables','Triples and syllables from Home Row',
      ()=> materialize(seqCombo(snap, 3, 10, ex3)), {examples:ex3});

    const ex4 = ['សាលា', 'កកកក', 'ហាលកាល', 'ដកដាក់'];
    addLesson(2,'combo','Four-Character Flow','Four-character groups and words',
      ()=> materialize(seqCombo(snap, 4, 8, ex4)), {examples:ex4});

    const exWords = ['សាលា', 'កាក់', 'ដាក់', 'ហាល', 'កាល', 'ដក', 'កក', 'សះ', 'លះ'];
    addLesson(2,'words','Home Row Words Drill','Real Khmer vocabulary, typed from memory',
      ()=> materialize(seqWords(exWords)), {examples:exWords});

    addLesson(2,'review','Random Home Row Drill','Fully randomized order across all home keys',
      ()=> materialize(seqRandom(snap, 28)), {examples:['ថ', 'ញ', 'ដ', 'ក', 'ង', 'ហ', 'ស', 'ល']});

    addLesson(2,'test','Home Row Speed Test','Type as fast and accurately as you can',
      ()=> materialize(seqRandom(snap, 32)), {threshold:90, examples:['កាក់', 'ដាក់', 'សាលា', 'ហាល']});
  }

  /* ===== LEVEL 3 — Home Row + Shift ===== */
  const homeShiftGroups = [
    {label:'Index Anchors (F & J)', ids:['f','j'], ex:['ធ ធ', 'ុំ ុំ', 'ធុំ']},
    {label:'Middle Fingers (D & K)', ids:['d','k'], ex:['ឌ ឌ', 'គ គ', 'គក', 'ឌក']},
    {label:'Index Reach (G & H)', ids:['g','h'], ex:['ុះ ុះ', '៏ ៏']},
    {label:'Ring Fingers (S & L)', ids:['s','l'], ex:['ាំ ាំ', 'ឡ ឡ', 'ឡា']},
    {label:'Pinky Fingers (A, ;, \')', ids:['a','semicolon','quote'], ex:['ៃ ៃ', '៖ ៖', '៉ ៉', 'ដៃ']},
  ];
  homeShiftGroups.forEach(grp=>{
    const priorSnap = pool.slice();
    addLesson(3,'intro', `Home Row Shift — ${grp.label}`, `${modLabel.shift} · ${grp.ids.map(keyLabel).join(' ')}`,
      ()=> materialize(seqIntro(entriesFromIds(grp.ids,'shift'), priorSnap, {soloReps:4, examples:grp.ex})),
      {newIds:grp.ids, newLayer:'shift', examples:grp.ex});
    pool = pool.concat(entriesFromIds(grp.ids,'shift'));
  });
  {
    const snap = pool.slice();
    addLesson(3,'combo','Home Row + Shift Mix','Base and Shift characters mixed together',
      ()=> materialize(seqRandom(snap, 24)), {examples:['ធំ', 'គក', 'ឡា', 'ដៃ']});
    addLesson(3,'combo','Shift Combinations','Short combos using Shift characters',
      ()=> materialize(seqCombo(snap, 2, 10, ['ធុំ', 'គក'])), {examples:['ធុំ', 'គក']});
    addLesson(3,'test','Home Row + Shift Test','Accuracy test across Base and Shift',
      ()=> materialize(seqRandom(snap, 30)), {threshold:90, examples:['ធ', 'គ', 'ឌ', 'ឡ', 'ៃ']});
  }

  /* ===== LEVEL 4 — Remaining Consonants ===== */
  const remConsonantGroups = [
    {label:'Top Left (Q, T, Y)', ids:['q','t','y'], ex:['ឆ', 'ត', 'យ', 'យាយ']},
    {label:'P, R, Z (ផ, រ, ឋ)', ids:['p','r','z'], ex:['ផ', 'រ', 'ឋ', 'តារា']},
    {label:'Bottom Left (X, C, V)', ids:['x','c','v'], ex:['ខ', 'ច', 'វ', 'ខាន', 'ចាន']},
    {label:'Bottom Right (B, N, M, ,)', ids:['b','n','m','comma'], ex:['ប', 'ន', 'ម', 'អ', 'មាន', 'បាន']},
  ];
  remConsonantGroups.forEach((grp, gi)=>{
    const priorSnap = pool.slice();
    addLesson(4,'intro', `Consonants: ${grp.label}`, `${modLabel.base} · ${grp.ids.map(keyLabel).join(' ')}`,
      ()=> materialize(seqIntro(entriesFromIds(grp.ids,'base'), priorSnap, {soloReps:4, examples:grp.ex})),
      {newIds:grp.ids, newLayer:'base', examples:grp.ex});
    pool = pool.concat(entriesFromIds(grp.ids,'base'));
    const snap2 = pool.slice();
    addLesson(4,'combo', `Consonants ${gi+1} — Mixed Practice`, 'New characters mixed with everything learned',
      ()=> materialize(seqRandom(snap2, 20)), {examples:grp.ex});
  });

  /* ===== LEVEL 5 — Vowels & Signs ===== */
  const vowelGroups = [
    {label:'Vowels I & W (ិ & ឹ)', ids:['i','w'], ex:['តិច', 'ទឹក']},
    {label:'Vowels U & E (ុ & េ)', ids:['u','e'], ex:['ទុក', 'ដេក']},
    {label:'Vowels O & Brackets (ោ & ៀ / ឿ)', ids:['o','bracketL','bracketR'], ex:['គោ', 'រៀន']},
  ];
  vowelGroups.forEach((grp, gi)=>{
    let priorSnap = pool.slice();
    addLesson(5,'intro', `Vowels: ${grp.label}`, `${modLabel.base} · ${grp.ids.map(keyLabel).join(' ')}`,
      ()=> materialize(seqIntro(entriesFromIds(grp.ids,'base'), priorSnap, {soloReps:4, examples:grp.ex})),
      {newIds:grp.ids, newLayer:'base', examples:grp.ex});
    pool = pool.concat(entriesFromIds(grp.ids,'base'));

    priorSnap = pool.slice();
    const shiftEntries = entriesFromIds(grp.ids,'shift');
    if(shiftEntries.length){
      addLesson(5,'intro', `Vowels: ${grp.label} (Shift)`, `${modLabel.shift} · ${grp.ids.map(keyLabel).join(' ')}`,
        ()=> materialize(seqIntro(shiftEntries, priorSnap, {soloReps:4, examples:grp.ex})),
        {newIds:grp.ids, newLayer:'shift', examples:grp.ex});
      pool = pool.concat(shiftEntries);
    }
  });
  {
    const snap = pool.slice();
    addLesson(5,'combo','Vowels & Signs — Mixed Practice','Mixed with everything learned so far',
      ()=> materialize(seqRandom(snap, 26)), {examples:['ទឹក', 'ដេក', 'រៀន', 'មាន']});
    addLesson(5,'review','Review — Vowels & Signs','Only previously learned characters',
      ()=> materialize(seqRandom(snap, 28)), {examples:['ទឹក', 'រៀន', 'គោ']});
    addLesson(5,'test','Vowel & Sign Test','All vowels and signs learned so far',
      ()=> materialize(seqRandom(snap, 32)), {threshold:90, examples:['ទឹក', 'រៀន', 'គោ', 'ដេក']});
  }

  /* ===== LEVEL 6 — Khmer Numerals ===== */
  const numeralIds = ['k1','k2','k3','k4','k5','k6','k7','k8','k9','k0'];
  const numeralSteps = [
    {count:2, ex:['១', '២', '១២']},
    {count:4, ex:['៣', '៤', '៣៤', '១២៣']},
    {count:6, ex:['៥', '៦', '៥៦', '២០២៦']},
    {count:8, ex:['៧', '៨', '៧៨']},
    {count:10, ex:['៩', '០', '១០០', '២០២៦']},
  ];
  let taughtCount = 0;
  numeralSteps.forEach(step=>{
    const newIds = numeralIds.slice(taughtCount, step.count);
    const priorSnap = pool.slice();
    const isLast = step.count===10;
    const label = isLast ? 'All Numerals (១-០)' : `Numerals: ${step.count} Digits`;
    addLesson(6, isLast ? 'test' : 'intro', label,
      newIds.length ? `${modLabel.base} · ${newIds.map(keyLabel).join(' ')}` : 'The complete numeral set',
      ()=> materialize(seqIntro(entriesFromIds(newIds,'base'), priorSnap, {soloReps:4, mixWithPrior: taughtCount ? 6 : 0, examples:step.ex})),
      {newIds, newLayer:'base', threshold: isLast ? 90 : 85, examples:step.ex});
    pool = pool.concat(entriesFromIds(newIds,'base'));
    taughtCount = step.count;
  });

  /* ===== LEVEL 7 — Ctrl / AltGr Layers ===== */
  const ctrlIds = ['grave','k1','k2','k3','k4','k5','k7','k0','minus','semicolon','quote','backslash','m','comma','period','slash'];
  const ctrlChunks = [
    {name:'Ctrl Basics', ids:ctrlIds.slice(0,6), ex:['« »', '–']},
    {name:'Ctrl Practice', ids:ctrlIds.slice(6,11), ex:['៖', '’']},
    {name:'Ctrl Mixed Practice', ids:ctrlIds.slice(11), ex:['”', '…']},
  ];
  ctrlChunks.forEach(chunk=>{
    const priorSnap = pool.slice();
    addLesson(7,'intro', chunk.name, `${modLabel.ctrl} · ${chunk.ids.map(keyLabel).join(' ')}`,
      ()=> materialize(seqIntro(entriesFromIds(chunk.ids,'ctrl'), priorSnap, {soloReps:4, examples:chunk.ex})),
      {newIds:chunk.ids, newLayer:'ctrl', examples:chunk.ex});
    pool = pool.concat(entriesFromIds(chunk.ids,'ctrl'));
  });
  const altgrIds = ['e','r','t','u','i','o','p','a','s','j','k','l','quote','backslash'];
  const altgrChunks = [
    {name:'AltGr Basics', ids:altgrIds.slice(0,5), ex:['៛', '៚']},
    {name:'AltGr Practice', ids:altgrIds.slice(5,10), ex:['ឮ', 'ឭ']},
    {name:'AltGr Mixed Practice', ids:altgrIds.slice(10), ex:['ឰ', 'ឪ']},
  ];
  altgrChunks.forEach(chunk=>{
    const priorSnap = pool.slice();
    addLesson(7,'intro', chunk.name, `${modLabel.altgr} · ${chunk.ids.map(keyLabel).join(' ')}`,
      ()=> materialize(seqIntro(entriesFromIds(chunk.ids,'altgr'), priorSnap, {soloReps:4, examples:chunk.ex})),
      {newIds:chunk.ids, newLayer:'altgr', examples:chunk.ex});
    pool = pool.concat(entriesFromIds(chunk.ids,'altgr'));
  });
  {
    const ctrlAltgrPool = entriesFromIds(ctrlIds,'ctrl').concat(entriesFromIds(altgrIds,'altgr'));
    addLesson(7,'test','Ctrl + AltGr Review','Mixed Ctrl and AltGr characters',
      ()=> materialize(seqRandom(ctrlAltgrPool, 24)), {threshold:88, examples:['៛', '៚', 'ឮ', 'ឭ']});
  }

  /* ===== LEVEL 8 — Full Keyboard & Mastery ===== */
  {
    const fullWords = ['អាវ','តា','យាយ','មាន','ខាន','បាន','ចាន','តារា','កាច','សាលា','ទឹក','រៀន'];
    addLesson(8,'words','Word Practice','Real Khmer words, typed from memory',
      ()=> materialize(seqWords(fullWords)), {examples:fullWords.slice(0, 5)});

    const fullPool = pool.slice();
    addLesson(8,'combo','Full Keyboard — Warm-up','Random characters across the whole keyboard',
      ()=> materialize(seqRandom(fullPool, 28)), {examples:['សាលា', 'កាក់', 'ទឹក']});
    addLesson(8,'combo','Full Keyboard — Combos','Longer combinations across every layer',
      ()=> materialize(seqCombo(fullPool, 4, 8, ['សាលា', 'កាក់'])), {examples:['សាលា', 'កាក់']});

    const homeRowIds = ['f','j','d','k','g','h','s','l','a','semicolon','quote'];
    addLesson(8,'test','Home Row Test','Final test — Home Row only',
      ()=> materialize(seqRandom(entriesFromIds(homeRowIds,'base'), 26)), {threshold:92, examples:['កាក់', 'សាលា', 'ដាក់']});
    addLesson(8,'test','Home Row + Shift Test','Final test — Home Row, Base + Shift',
      ()=> materialize(seqRandom(fullPool.filter(e=> homeRowIds.includes(e.id)), 28)), {threshold:92, examples:['ធ', 'ុំ', 'ឌ', 'គ']});
    addLesson(8,'test','Khmer Character Test','Final test — all consonants & vowels',
      ()=> materialize(seqRandom(fullPool.filter(e=> e.layer==='base'||e.layer==='shift'), 32)), {threshold:90, examples:['រៀន', 'ទឹក', 'សាលា']});
    addLesson(8,'test','Khmer Numeral Test','Final test — all numerals',
      ()=> materialize(seqRandom(entriesFromIds(numeralIds,'base'), 22)), {threshold:92, examples:['១២៣', '២០២៦']});
    addLesson(8,'test','Full Keyboard Test','Final test — every layer combined',
      ()=> materialize(seqRandom(fullPool, 36)), {threshold:90, examples:['សាលា', '១២៣', '៛']});
    addLesson(8,'test','Final Khmer Typing Test','The ultimate test — words, then the full keyboard',
      ()=> materialize(seqWords(fullWords).concat(seqRandom(fullPool, 18))), {threshold:90, examples:['សាលា', 'ទឹក', 'រៀន']});
  }

  return lessons;
}

/* Home-row-only course reused for NiDA and English layouts */
function buildHomeRowCourse(table: any, idOffset: any, wordBank: any){
  const lessons: any[] = [];
  let nextId = idOffset + 1;
  let pool: any[] = [];

  function addLesson(level: any, type: any, title: any, subtitle: any, generateFn: any, opts={}){
    const id = nextId++;
    const defaultThreshold = type==='test' ? 90 : type==='review' ? 88 : 85;
    lessons.push({
      id, level, type, title, subtitle,
      layer: (opts as any).newLayer || 'base',
      threshold: (opts as any).threshold ?? defaultThreshold,
      newIds: (opts as any).newIds || [],
      newLayer: (opts as any).newLayer || 'base',
      examples: (opts as any).examples || [],
      generate: generateFn,
    });
    return id;
  }
  const modLabel = {base:'No modifier', shift:'Hold Shift'};

  // 1. F & J
  {
    const ids = ['f', 'j'];
    const ex = entriesFromIds(ids, 'base', table).map((e: any)=> e.ch + e.ch);
    addLesson(1, 'intro', 'Home Row — Index Anchors (F & J)', `${modLabel.base} · ${ids.map(keyLabel).join(' ')}`,
      ()=> materialize(seqIntro(entriesFromIds(ids,'base',table), [], {soloReps:4, examples:ex, table})),
      {newIds:ids, newLayer:'base', examples:ex});
    pool = pool.concat(entriesFromIds(ids,'base',table));
  }
  // 2. D & K
  {
    const ids = ['d', 'k'];
    const ex = entriesFromIds(ids, 'base', table).map((e: any)=> e.ch + e.ch);
    addLesson(1, 'intro', 'Home Row — Middle Fingers (D & K)', `${modLabel.base} · ${ids.map(keyLabel).join(' ')}`,
      ()=> materialize(seqIntro(entriesFromIds(ids,'base',table), [], {soloReps:4, examples:ex, table})),
      {newIds:ids, newLayer:'base', examples:ex});
    pool = pool.concat(entriesFromIds(ids,'base',table));
  }
  // 3. F, J, D, K Combos
  {
    const ids = ['f', 'j', 'd', 'k'];
    const snap = pool.slice();
    addLesson(1, 'combo', 'Home Row — 4 Keys Combined', 'Index & Middle · F J D K',
      ()=> materialize(seqCombo(snap, 2, 8)),
      {newIds:ids, newLayer:'base', examples:[]});
  }
  // 4. S & L
  {
    const ids = ['s', 'l'];
    const ex = entriesFromIds(ids, 'base', table).map((e: any)=> e.ch + e.ch);
    addLesson(1, 'intro', 'Home Row — Ring Fingers (S & L)', `${modLabel.base} · ${ids.map(keyLabel).join(' ')}`,
      ()=> materialize(seqIntro(entriesFromIds(ids,'base',table), [], {soloReps:4, examples:ex, table})),
      {newIds:ids, newLayer:'base', examples:ex});
    pool = pool.concat(entriesFromIds(ids,'base',table));
  }
  // 5. Pinkies A & ;
  {
    const ids = ['a', 'semicolon'];
    const ex = entriesFromIds(ids, 'base', table).map((e: any)=> e.ch + e.ch);
    addLesson(1, 'intro', 'Home Row — Pinky Fingers (A & ;)', `${modLabel.base} · ${ids.map(keyLabel).join(' ')}`,
      ()=> materialize(seqIntro(entriesFromIds(ids,'base',table), [], {soloReps:4, examples:ex, table})),
      {newIds:ids, newLayer:'base', examples:ex});
    pool = pool.concat(entriesFromIds(ids,'base',table));
  }
  // 6. Core 8-Key Combos
  {
    const ids = ['a', 's', 'd', 'f', 'j', 'k', 'l', 'semicolon'];
    const snap = pool.slice();
    addLesson(1, 'combo', 'Home Row — 8 Core Keys Combined', 'Pinkies to Anchors · A S D F J K L ;',
      ()=> materialize(seqCombo(snap, 2, 8)),
      {newIds:ids, newLayer:'base', examples:[]});
  }
  // 7. G & H (Index Reaches from Anchors)
  {
    const ids = ['g', 'h'];
    const ex = entriesFromIds(ids, 'base', table).map((e: any)=> e.ch + e.ch);
    addLesson(2, 'intro', 'Home Row — Index Reach (G & H)', `${modLabel.base} · ${ids.map(keyLabel).join(' ')}`,
      ()=> materialize(seqIntro(entriesFromIds(ids,'base',table), [], {soloReps:4, examples:ex, table})),
      {newIds:ids, newLayer:'base', examples:ex});
    pool = pool.concat(entriesFromIds(ids,'base',table));
  }

  // Level 2 Combos & Tests
  {
    const snap = pool.slice();
    addLesson(2,'combo','Two-Character Combos','Pairs drawn from the Home Row', ()=> materialize(seqCombo(snap, 2, 12)));
    addLesson(2,'combo','Three-Character Combos','Triples drawn from the Home Row', ()=> materialize(seqCombo(snap, 3, 10)));
    addLesson(2,'review','Random Home Row Drill','Fully randomized order', ()=> materialize(seqRandom(snap, 28)));
    addLesson(2,'test','Home Row Speed Test','Type as fast and accurately as you can', ()=> materialize(seqRandom(snap, 32)), {threshold:90});
  }

  // Level 3 Shift
  const shiftEntries = entriesFromIds(['f','j','d','k','g','h','s','l','a','semicolon'], 'shift', table);
  if(shiftEntries.length){
    const priorSnap = pool.slice();
    addLesson(3, 'intro', 'Home Row Shift', 'Hold Shift · Home row keys',
      ()=> materialize(seqIntro(shiftEntries, priorSnap, {soloReps:4, table})),
      {newIds:shiftEntries.map((e: any)=>e.id), newLayer:'shift'});
    pool = pool.concat(shiftEntries);
    const snap = pool.slice();
    addLesson(3,'test','Home Row + Shift Test','Accuracy test across Base and Shift', ()=> materialize(seqRandom(snap, 30)), {threshold:90});
  }

  // Words
  if(wordBank && wordBank.length){
    addLesson(9,'words','Word Practice','Real words, typed from memory', ()=> materialize(seqWords(wordBank, table)), {examples:wordBank.slice(0,4)});
  }

  return lessons;
}

/* Complete, pedagogical 4-level Khmer NiDA typing course */
function buildNidaCourse(){
  const lessons: any[] = [];
  let nextId = 10001;
  const table = KEY_BY_ID_NIDA;

  function addLesson(level: any, type: any, title: any, subtitle: any, generateFn: any, opts={}){
    const id = nextId++;
    const defaultThreshold = type==='test' ? 90 : type==='review' ? 88 : 85;
    lessons.push({
      id, level, type, title, subtitle,
      layer: (opts as any).newLayer || 'base',
      threshold: (opts as any).threshold ?? defaultThreshold,
      newIds: (opts as any).newIds || [],
      newLayer: (opts as any).newLayer || 'base',
      examples: (opts as any).examples || [],
      generate: generateFn,
    });
    return id;
  }

  /* ===== LEVEL 1: Beginner — Foundation & Home Row ===== */

  // Lesson 10001 (Level 1, intro): Home Row Consonant Anchors
  {
    const ids = ['k', 'j', 'd', 'f', 'g', 'h', 'l', 's'];
    const ex = ['កក', 'គក', 'ដក', 'ថក', 'ធរ', 'សស', 'ហល', 'អក', 'ញញ'];
    addLesson(1, 'intro', 'Home Row — Consonant Anchors', 'K, J, D, F, H, L, S, G & Shift Consonants',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'base', examples: ex });
  }

  // Lesson 10002 (Level 1, intro): Home Row Vowels & Syllables
  {
    const ids = ['a', 'semicolon', 'quote', 'h'];
    const ex = ['កា', 'គា', 'ដា', 'ថាំ', 'សៃ', 'ដើ', 'គោះ', 'ដាក់', 'កាក់', 'សះ'];
    addLesson(1, 'intro', 'Home Row — Vowels & Syllables', 'ា, ាំ, ៃ, ើ, ោះ, ់, ះ',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'base', examples: ex });
  }

  // Lesson 10003 (Level 1, intro): Top Row Consonants & Core Vowels
  {
    const ids = ['t', 'r', 'y', 'u', 'i', 'o', 'e', 'w', 'q', 'p'];
    const ex = ['ទៅ', 'មក', 'រត់', 'យូរ', 'ទិញ', 'ពីរ', 'ដេក', 'ដែក', 'កូន', 'ដើរ', 'ឆាប់', 'ភ្នំ'];
    addLesson(1, 'intro', 'Top Row — Consonants & Core Vowels', 'T, R, Y, U, I, O, E, W, Q, P & Vowels',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'base', examples: ex });
  }

  // Lesson 10004 (Level 1, review): Bottom Row Consonants & Nasals
  {
    const ids = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];
    const ex = ['បង', 'ពូ', 'ជន', 'ចៅ', 'ខំ', 'វា', 'ចេក', 'ពាន', 'មាត់', 'ចំណី', 'ពិភព'];
    addLesson(1, 'review', 'Bottom Row — Consonants & Nasals', 'Z, X, C, V, B, N, M & Syllable Review',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'base', examples: ex });
  }

  /* ===== LEVEL 2: Intermediate — Subscripts & Coeng J System ===== */

  // Lesson 10005 (Level 2, intro): Subscripts — Coeng Key (J = ្)
  {
    const ids = ['j'];
    const ex = ['ត្រី', 'ក្រៅ', 'ខ្លា', 'ឆ្កែ', 'ផ្លូវ', 'ម្ហូប', 'ស្ងួត', 'ក្បាល'];
    addLesson(2, 'intro', 'Subscripts — Coeng Key (J = ្)', 'Base Consonant + J (្) + Subscript',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'base', examples: ex });
  }

  // Lesson 10006 (Level 2, combo): Subscripts — Shifted Consonants
  {
    const ids = ['j', 'k', 'x', 'c', 't', 'f', 'p', 'g'];
    const ex = ['ស្គាល់', 'ស្អាត', 'កម្ពុជា', 'បញ្ជី', 'សង្ឃ', 'សម្បត្តិ', 'បន្ទប់'];
    addLesson(2, 'combo', 'Subscripts — Shifted Consonants', 'J (្) followed by Shifted Consonants (្គ, ្ឃ, ្ជ, ្ទ, ្ធ, ្ភ, ្អ)',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'base', examples: ex });
  }

  // Lesson 10007 (Level 2, words): Subscripts — Complex Vowels
  {
    const ids = ['bracketL', 'y', 'v', 'o'];
    const ex = ['ត្រៀម', 'ខ្មៅ', 'ឆ្លើយ', 'ភ្លើង', 'ជ្រៅ', 'ក្មេង', 'ស្លៀក', 'ព្រៃ', 'ជ្រឿន', 'ព្រួយ'];
    addLesson(2, 'words', 'Subscripts — Complex Vowels', 'Sequential Typing: Consonant + Coeng + Vowel',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'base', examples: ex });
  }

  // Lesson 10008 (Level 2, test): Advanced Subscript Clusters
  {
    const ex = ['សង្គ្រាម', 'កន្ត្រៃ', 'អន្តរជាតិ', 'មន្ត្រី', 'សាស្ត្រា', 'កណ្តុរ', 'សម្ព័ន្ធ'];
    addLesson(2, 'test', 'Advanced Subscript Clusters', 'Multi-Tier Clusters & Compound Orthography',
      () => materialize(seqWords(ex, table)),
      { examples: ex, threshold: 90 });
  }

  /* ===== LEVEL 3: Advanced — Independent Vowels & Diacritics ===== */

  // Lesson 10009 (Level 3, intro): Independent Vowels (ស្រៈពេញតួ)
  {
    const ids = ['minus', 'equal', 'bracketR', 'backslash'];
    const ex = ['ឥឡូវ', 'ឪពុក', 'ឲ្យ', 'ឧត្តម', 'ឱកាស', 'ឯកសារ', 'ឬស្សី', 'ឮសូរ'];
    addLesson(3, 'intro', 'Independent Vowels (ស្រៈពេញតួ)', 'ឥ, ឲ, ឪ, ឧ, ឯ, ឱ, ឦ, ឫ, ឬ, ឮ, ឭ',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'base', examples: ex });
  }

  // Lesson 10010 (Level 3, intro): Consonant Shifters (មូសិកទន្ត & ត្រីស័ព្ទ)
  {
    const ids = ['quote', 'slash'];
    const ex = ['ប៉ា', 'ម៉ាក់', 'ស៊ុប', 'ហ៊ាន', 'ប៉ះ', 'ម៉ោង', 'ស៊ី', 'ហ៊ីង'];
    addLesson(3, 'intro', 'Consonant Shifters & Registers', 'Muusikatoan (Shift+\') & Triisap (/)',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'shift', examples: ex });
  }

  // Lesson 10011 (Level 3, combo): Diacritical Marks & Tone Signs
  {
    const ids = ['k6', 'k7', 'k8', 'minus', 'quote'];
    const ex = ['ទូរស័ព្ទ', 'អាទិត្យ', 'ដ៏ល្អ', 'ព័ត៌មាន', 'សព្វថ្ងៃ', 'ប្រយ័ត្ន'];
    addLesson(3, 'combo', 'Diacritical Marks & Tone Signs', 'Tandakhât (៍), Samiyok Sanna (័), Asda (៏), Robat (៌)',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'shift', examples: ex });
  }

  // Lesson 10012 (Level 3, test): Advanced Vocabulary & Diacritic Mastery
  {
    const ex = ['ឯកឧត្តម', 'ព័ត៌មានវិទ្យា', 'ទូរស័ព្ទដៃ', 'ថ្ងៃអាទិត្យ', 'ស៊ុបមាន់', 'ប៉ះពាល់', 'ប្រយ័ត្នប្រយែង'];
    addLesson(3, 'test', 'Advanced Vocabulary & Diacritic Mastery', 'Integrating Shifters, Signs & Independent Vowels',
      () => materialize(seqWords(ex, table)),
      { examples: ex, threshold: 90 });
  }

  /* ===== LEVEL 4: Master — Numerals, Punctuation & Fluency ===== */

  // Lesson 10013 (Level 4, intro): Khmer Numerals & Symbols
  {
    const ids = ['k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8', 'k9', 'k0'];
    const ex = ['១២៣៤៥', '៦៧៨៩០', '៥០០០៛', '២៥០០០៛', 'ផ្សេងៗ', 'ញឹកៗ', 'តិចៗ', '២០២៦'];
    addLesson(4, 'intro', 'Khmer Numerals & Symbols', '១ ២ ៣ ៤ ៥ ៦ ៧ ៨ ៩ ០ & ៛, ៗ',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'base', examples: ex });
  }

  // Lesson 10014 (Level 4, combo): Khmer Punctuation & Quotations
  {
    const ids = ['period', 'grave', 'semicolon'];
    const ex = ['«ចំណេះវិជ្ជាជាទ្រព្យ»។', 'សួស្តី! តើសុខសប្បាយទេ?', 'ភ្នំពេញ៖ រាជធានីនៃកម្ពុជា។'];
    addLesson(4, 'combo', 'Khmer Punctuation & Quotations', 'Khan (.), Bariyoosan (Shift+.), Quotes (« »), Colon (៖)',
      () => materialize(seqWords(ex, table)),
      { newIds: ids, newLayer: 'base', examples: ex });
  }

  // Lesson 10015 (Level 4, words): Fluent Practical Sentences
  {
    const ex = [
      'ខ្ញុំរៀនវាយអក្សរខ្មែរលើកុំព្យូទ័រ។',
      'ភាសាខ្មែរមានអក្សរស្រស់ស្អាតណាស់។',
      'សាលារៀននៅជិតផ្ទះរបស់ខ្ញុំ។',
      'យើងទាំងអស់គ្នាស្រឡាញ់ប្រទេសកម្ពុជា។'
    ];
    addLesson(4, 'words', 'Fluent Practical Sentences', 'Everyday Khmer Prose & Proper Spacing',
      () => materialize(seqWords(ex, table)),
      { examples: ex });
  }

  // Lesson 10016 (Level 4, test): Comprehensive Khmer NiDA Speed & Mastery Test
  {
    const ex = [
      'ភាសាខ្មែរជាភាសាផ្លូវការនៃព្រះរាជាណាចក្រកម្ពុជា។',
      'ការហ្វឹកហាត់វាយអក្សរលើក្តារចុចនីដាជួយឱ្យយើងវាយបានរហ័សនិងត្រឹមត្រូវ។',
      'ចូរអង្គុយឱ្យត្រង់ខ្លួន ហើយដាក់ម្រាមដៃលើជួរដេកដើមជានិច្ច។'
    ];
    addLesson(4, 'test', 'Comprehensive Khmer NiDA Mastery Test', 'Full Keyboard Navigation, Accuracy & Speed',
      () => materialize(seqWords(ex, table)),
      { examples: ex, threshold: 92 });
  }

  return lessons;
}

function createLessonModel(rawLesson: any, exercisesMap: any, layoutId: any, levelObj: any){
  let newIds: any[] = [];
  let newLayer = 'base';
  if(Array.isArray(rawLesson.newKeys)){
    newIds = rawLesson.newKeys.map((k: any) => (typeof k === 'string' ? k : (k.keyId || ''))).filter(Boolean);
    if(rawLesson.newKeys[0] && typeof rawLesson.newKeys[0] === 'object' && rawLesson.newKeys[0].layer){
      newLayer = rawLesson.newKeys[0].layer;
    }
  }

  const refs = rawLesson.exerciseRefs || rawLesson.exercises || [];
  const hasExplicitExamples = Array.isArray(rawLesson.examples) && rawLesson.examples.length > 0;
  const examples = hasExplicitExamples ? rawLesson.examples.slice() : [];

  const threshold = rawLesson.accuracyTarget
    || (rawLesson.masteryCriteria && rawLesson.masteryCriteria.accuracy)
    || rawLesson.threshold
    || 85;

  return {
    id: rawLesson.id,
    level: rawLesson.level,
    title: rawLesson.title,
    titleKm: rawLesson.titleKm || rawLesson.title,
    subtitle: rawLesson.subtitle || rawLesson.description || (levelObj ? levelObj.title : ''),
    type: rawLesson.type || 'drill',
    threshold: threshold,
    newKeys: Array.isArray(rawLesson.newKeys) ? rawLesson.newKeys.slice() : [],
    newIds: newIds,
    newLayer: newLayer,
    layoutId: layoutId,
    examples: examples,
    hasExplicitExamples: hasExplicitExamples,
    unlockRequirements: rawLesson.unlockRequirements || null,
    generate: function(){
      const currentTable = (layoutId === 'nida') ? KEY_BY_ID_NIDA
        : (layoutId === 'english') ? KEY_BY_ID_EN
        : KEY_BY_ID;
      const entries: any[] = [];
      const sections: any[] = [];
      let unitOffset = 0;

      // When explicit examples are defined, LESSON EXAMPLES is the strict source of truth.
      // Every character generated must strictly be among the characters in examples.
      let allowedChars: any = null;
      if(hasExplicitExamples && examples.length){
        allowedChars = new Set();
        examples.forEach((ex: any) => {
          for(const ch of String(ex)) allowedChars.add(ch);
        });
        allowedChars.add(' ');
      }

      refs.forEach((eid: any, idx: any) => {
        const ex = exercisesMap[eid];
        if(!ex || !ex.content) return;
        let rawContent = Array.isArray(ex.content) ? ex.content.join(' ') : ex.content;
        if(!rawContent) return;

        // If explicit examples govern this lesson, filter out unauthorized words
        if(allowedChars){
          const validWords = rawContent.split(/\s+/).filter((w: any) => {
            if(!w) return false;
            for(const c of w){
              if(!allowedChars.has(c)) return false;
            }
            return true;
          });
          if(validWords.length > 0){
            rawContent = validWords.join(' ');
          } else {
            // Generate rhythmic combinations strictly from examples
            const exList = examples;
            const chunks: any[] = [];
            chunks.push(exList.join(' '));
            chunks.push(exList.map((x: any) => `${x} ${x}`).join(' '));
            if(exList.length >= 2){
              chunks.push(exList.slice().reverse().join(' '));
              chunks.push(exList.join(' '));
            } else {
              chunks.push(exList[0] + ' ' + exList[0]);
            }
            rawContent = chunks.join(' ');
          }
        }

        const units = (typeof splitIntoTypingUnits === 'function')
          ? splitIntoTypingUnits(rawContent, layoutId)
          : rawContent.split('');

        if(!units.length) return;
        if(entries.length > 0 && entries[entries.length - 1].ch !== ' ' && units[0] !== ' '){
          entries.push(spaceEntry(currentTable));
          unitOffset++;
        }
        const start = unitOffset;

        for(let i=0; i<units.length; i++){
          const u = units[i];
          const loc = resolveCharLocation(u, currentTable);
          if(loc){
            entries.push(loc);
          } else {
            entries.push({ id: 'space', layer: 'base', ch: u });
          }
          unitOffset++;
        }

        const end = Math.max(start, unitOffset - 1);
        sections.push({
          id: eid,
          type: ex.type || 'drill',
          title: ex.title || (ex.type ? ex.type.toUpperCase() : `Exercise ${idx + 1}`),
          startIndex: start,
          endIndex: end,
          totalUnits: (end - start + 1)
        });
      });

      if(!entries.length){
        const fallbackText = Array.isArray(examples) ? examples.join(' ') : (typeof examples === 'string' ? examples : '');
        if(fallbackText){
          const units = (typeof splitIntoTypingUnits === 'function')
            ? splitIntoTypingUnits(fallbackText, layoutId)
            : fallbackText.split('');
          for(let i=0; i<units.length; i++){
            const u = units[i];
            const loc = resolveCharLocation(u, currentTable);
            entries.push(loc || { id: 'space', layer: 'base', ch: u });
          }
          sections.push({
            id: rawLesson.id + '-main',
            type: rawLesson.type || 'drill',
            title: rawLesson.title || 'Main Drill',
            startIndex: 0,
            endIndex: Math.max(0, entries.length - 1),
            totalUnits: entries.length
          });
        }
      }

      return materialize(entries, sections);
    }
  };
}

let LESSONS_STANDARD = buildCourse();
let LESSONS_NIDA = buildNidaCourse();
let LESSONS_ENGLISH = buildHomeRowCourse(KEY_BY_ID_EN, 20000, WORD_BANK_EN);
window.LESSON_SETS = LESSON_SETS = { standard: LESSONS_STANDARD, nida: LESSONS_NIDA, english: LESSONS_ENGLISH };
window.LESSONS = LESSONS = LESSON_SETS[currentLayoutId] || LESSONS_STANDARD;

function initCurriculumFromData(layoutId: any, levelsData: any, lessonsData: any, exercisesData: any){
  if(!levelsData || !lessonsData || !exercisesData) return null;
  const actualLevels = Array.isArray(levelsData) ? levelsData : (levelsData.levels || []);
  const actualLessons = Array.isArray(lessonsData) ? lessonsData : (lessonsData.lessons || []);
  const actualExercises = (exercisesData && exercisesData.exercises) ? exercisesData.exercises : exercisesData;

  const exMap = Array.isArray(actualExercises)
    ? actualExercises.reduce((acc, ex)=>{ acc[ex.id] = ex; return acc; }, {})
    : actualExercises;

  const lvlMap: Record<string, any> = {};
  actualLevels.forEach((lvl: any) => lvlMap[lvl.id] = lvl);

  const compiledLessons = actualLessons.map((l: any) => createLessonModel(l, exMap, layoutId, lvlMap[l.level]));

  if(layoutId === 'standard'){
    LEVELS_STANDARD.length = 0;
    LEVELS_STANDARD.push(...actualLevels);
    LESSONS_STANDARD.length = 0;
    LESSONS_STANDARD.push(...compiledLessons);
    LESSON_SETS.standard = LESSONS_STANDARD;
    LEVEL_SETS.standard = LEVELS_STANDARD;
  } else if(layoutId === 'nida'){
    LEVELS_NIDA.length = 0;
    LEVELS_NIDA.push(...actualLevels);
    LESSONS_NIDA.length = 0;
    LESSONS_NIDA.push(...compiledLessons);
    LESSON_SETS.nida = LESSONS_NIDA;
    LEVEL_SETS.nida = LEVELS_NIDA;
  } else if(layoutId === 'english'){
    LEVELS_ENGLISH.length = 0;
    LEVELS_ENGLISH.push(...actualLevels);
    LESSONS_ENGLISH.length = 0;
    LESSONS_ENGLISH.push(...compiledLessons);
    LESSON_SETS.english = LESSONS_ENGLISH;
    LEVEL_SETS.english = LEVELS_ENGLISH;
  }

  if(currentLayoutId === layoutId){
    window.LESSONS = LESSONS = LESSON_SETS[layoutId];
    window.LEVELS = LEVELS = LEVEL_SETS[layoutId];
    if(typeof defaultCollapsedLevels === 'function') collapsedLevels = defaultCollapsedLevels();
    if(typeof lessonStrip !== 'undefined' && lessonStrip && typeof renderLessonStrip === 'function') renderLessonStrip();
    if(typeof updateMasteryStat === 'function') updateMasteryStat();
  }

  window.TOTAL_LESSONS_ALL_LAYOUTS = TOTAL_LESSONS_ALL_LAYOUTS =
    (LESSON_SETS.standard ? LESSON_SETS.standard.length : 0) +
    (LESSON_SETS.nida ? LESSON_SETS.nida.length : 0) +
    (LESSON_SETS.english ? LESSON_SETS.english.length : 0);

  return compiledLessons;
}

function initCurriculumFromBundle(){
  const cData = (typeof window !== 'undefined' && window.CURRICULUM_DATA)
    ? window.CURRICULUM_DATA
    : (typeof global !== 'undefined' && global.CURRICULUM_DATA)
    ? global.CURRICULUM_DATA
    : null;
  if(!cData) return;
  if(cData.standard){
    initCurriculumFromData('standard', cData.standard.levels, cData.standard.lessons, cData.standard.exercises);
  }
  if(cData.nida){
    initCurriculumFromData('nida', cData.nida.levels, cData.nida.lessons, cData.nida.exercises);
  }
  if(cData.english){
    initCurriculumFromData('english', cData.english.levels, cData.english.lessons, cData.english.exercises);
  }
}

async function loadAllCurricula(){
  try {
    const basePrefix = (typeof window !== "undefined" && window.__IS_REI_SUBDIR__) ? "../" : "";
    const fetchCurriculum = async (layout: any) => {
      const [lvRes, lsRes, exRes] = await Promise.all([
        fetch(`${basePrefix}data/curriculum/${layout}/levels.json`).catch(()=>null),
        fetch(`${basePrefix}data/curriculum/${layout}/lessons.json`).catch(()=>null),
        fetch(`${basePrefix}data/curriculum/${layout}/exercises.json`).catch(()=>null)
      ]);
      if(lvRes && lvRes.ok && lsRes && lsRes.ok && exRes && exRes.ok){
        const [levels, lessons, exercises] = await Promise.all([
          lvRes.json(), lsRes.json(), exRes.json()
        ]);
        initCurriculumFromData(layout, levels, lessons, exercises);
      }
    };
    await Promise.all([fetchCurriculum('standard'), fetchCurriculum('nida'), fetchCurriculum('english')]);
    if(typeof restoreSavedLessonSession === 'function' && !lessonActive){
      restoreSavedLessonSession();
    }
  } catch(err){
    console.warn('loadAllCurricula fallback to bundled data:', err);
  }
}
window.initCurriculumFromData = initCurriculumFromData;
window.initCurriculumFromBundle = initCurriculumFromBundle;
window.loadAllCurricula = loadAllCurricula;

/* Total lesson count across every layout's course — used for stats
   like "Lessons Crafted" that should reflect everything on the site,
   not just whichever layout happens to be selected right now. */
window.TOTAL_LESSONS_ALL_LAYOUTS = TOTAL_LESSONS_ALL_LAYOUTS = (LESSON_SETS.standard ? LESSON_SETS.standard.length : 0) + (LESSON_SETS.nida ? LESSON_SETS.nida.length : 0) + (LESSON_SETS.english ? LESSON_SETS.english.length : 0);


let lessonActive = false;
let currentLesson: any = null;
let lessonChars: any[] = [];
let lessonLayers: any[] = [];
let lessonKeyIds: any[] = [];
let lessonIndex = 0;
let lessonMistakes = 0;
let lessonMistakeChars: Record<string, any> = {};   // ch -> count of mistakes this attempt, for adaptive drilling + Review Mistakes
let lessonAcceptedUnits: any[] = [];  // Stack of accepted {index, val, expected} units for reliable Backspace
let lessonPartialStroke: any = null; // Partial keystroke state for multi-step compound vowels
let lessonStartTime = 0;
let lessonTimerStarted = false;
let lessonTimerInterval: any = null;
let lessonTimeLeft = 0;
let lessonHasTimer = false;
let remedialActive = false;    // true while running an ad-hoc "Review Mistakes" drill

const COURSE_LESSON_STATES: Record<string, any> = {
  standard: null,
  nida: null,
  english: null
};

function suspendLessonForLayoutSwitch(prevLayout: any){
  if(!lessonActive || !currentLesson) return;
  document.querySelectorAll('.lesson-complete-overlay').forEach(el => el.remove());

  COURSE_LESSON_STATES[prevLayout] = {
    lesson: currentLesson,
    chars: lessonChars,
    layers: lessonLayers,
    keyIds: lessonKeyIds,
    sections: lessonSections,
    index: lessonIndex,
    mistakes: lessonMistakes,
    mistakeChars: Object.assign({}, lessonMistakeChars),
    acceptedUnits: Array.from(lessonAcceptedUnits),
    remedialActive: remedialActive,
    startTime: lessonStartTime,
    activeTime: (typeof PK_TRACKER !== 'undefined' && typeof PK_TRACKER.getLiveLessonMetrics === 'function')
      ? (PK_TRACKER.getLiveLessonMetrics()?.activeTimeSec || 0)
      : 0,
    layoutId: prevLayout
  };

  lessonActive = false;
  currentLesson = null;
  remedialActive = false;
  if(lessonPanel) lessonPanel.hidden = true;
  const mStash = document.getElementById('manuscript'); if(mStash) mStash.hidden = false;
  if(highlightedKeyId && keyEls[highlightedKeyId]){
    keyEls[highlightedKeyId].classList.remove('lesson-target');
  }
  highlightedKeyId = null;
  if(highlightedModifierKeyId && keyEls[highlightedModifierKeyId]){
    keyEls[highlightedModifierKeyId].classList.remove('modifier-target');
  }
  highlightedModifierKeyId = null;
  if(typeof setActiveFinger === 'function') setActiveFinger(null);
}

function restoreLessonAfterLayoutSwitch(newLayout: any){
  const saved = COURSE_LESSON_STATES[newLayout];
  if(!saved || !saved.lesson) return false;
  if(!saved.remedialActive && typeof isLessonLocked === 'function' && isLessonLocked(saved.lesson.id)){
    COURSE_LESSON_STATES[newLayout] = null;
    return false;
  }

  currentLesson = saved.lesson;
  lessonChars = saved.chars;
  lessonLayers = saved.layers;
  lessonKeyIds = saved.keyIds;
  lessonSections = saved.sections || [];
  lessonIndex = Math.max(0, Math.min(lessonChars.length, (typeof saved.index === 'number') ? saved.index : 0));
  lessonMistakes = saved.mistakes;
  lessonMistakeChars = saved.mistakeChars || {};
  lessonAcceptedUnits = saved.acceptedUnits || [];
  remedialActive = saved.remedialActive || false;
  lessonStartTime = saved.startTime;
  lessonActive = true;

  if(lessonTitleEl) lessonTitleEl.textContent = currentLesson.title;
  renderLessonMeta(currentLesson);
  if(lessonPanel) lessonPanel.hidden = false;
  const mRestore = document.getElementById('manuscript'); if(mRestore) mRestore.hidden = true;
  if(lessonStrip){
    lessonStrip.hidden = false;
    renderLessonStrip();
  }
  renderLessonChars();
  updateLessonProgress();
  updateLessonKeyHighlight();
  return true;
}

function resetAllCourseLessonStates(){
  COURSE_LESSON_STATES.standard = null;
  COURSE_LESSON_STATES.nida = null;
  COURSE_LESSON_STATES.english = null;
  clearActiveLessonSession();
  if(typeof document !== 'undefined'){
    document.querySelectorAll('.lesson-complete-overlay').forEach(el => el.remove());
  }
  if(lessonActive || currentLesson){
    executeLessonExit();
  }
}

/* ============================================================
   Persistent Active Lesson Session across page refreshes
   ============================================================ */
const ACTIVE_LESSON_KEY = 'pk_active_lesson_session';

function buildCustomLessonDef(lesson: any, targetLayout?: any){
  if(!lesson) return null;
  const isKm = (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList.contains('site-km-mode'));
  const activeLayout = (lesson.targetLayout && lesson.targetLayout !== 'any')
    ? lesson.targetLayout
    : (targetLayout || (typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'standard'));

  return {
    id: lesson.id,
    level: 'custom',
    title: lesson.title,
    titleKm: lesson.title,
    subtitle: lesson.description || (isKm ? 'មេរៀនផ្ទាល់ខ្លួនរបស់អ្នក' : 'Your Custom Practice Lesson'),
    subtitleKm: lesson.description || 'មេរៀនផ្ទាល់ខ្លួនរបស់អ្នក',
    type: 'custom',
    isCustom: true,
    difficulty: lesson.difficulty || 'beginner',
    targetLayout: activeLayout,
    threshold: 80,
    customLesson: lesson,
    generate: function(){
      const rawContent = (lesson.content || '').trim();
      const content = rawContent.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
      let units: any[] = [];
      if(typeof window !== 'undefined' && typeof window.splitIntoTypingUnits === 'function'){
        units = window.splitIntoTypingUnits(content, activeLayout);
      } else {
        units = Array.from(content);
      }
      const table = (activeLayout === 'nida' && typeof KEY_BY_ID_NIDA !== 'undefined') ? KEY_BY_ID_NIDA
        : (activeLayout === 'english' && typeof KEY_BY_ID_EN !== 'undefined') ? KEY_BY_ID_EN
        : (typeof KEY_BY_ID !== 'undefined' ? KEY_BY_ID : null);

      const entries = units.map(unit => {
        let loc = null;
        if(typeof window !== 'undefined' && typeof window.resolveCharLocation === 'function'){
          loc = window.resolveCharLocation(unit, table);
        }
        if(loc) return loc;
        return { id: 'space', layer: 'base', ch: unit };
      });

      return {
        chars: entries.map(e => e.ch),
        layers: entries.map(e => e.layer),
        keyIds: entries.map(e => e.id),
        sections: [
          {
            id: 'sec_custom_' + lesson.id,
            type: 'custom-drill',
            title: lesson.title,
            startIndex: 0,
            endIndex: Math.max(0, entries.length - 1),
            totalUnits: entries.length
          }
        ]
      };
    }
  };
}



let _activeLessonSaveTimer: any = null;

function _doSaveActiveLessonSession(){
  if(typeof window !== 'undefined' && window.__isResettingProgress) {
    return;
  }
  if(!lessonActive || !currentLesson || currentLesson.id === -1) {
    return;
  }
  if(!remedialActive && !currentLesson.isCustom && typeof isLessonLocked === 'function' && isLessonLocked(currentLesson.id)) {
    clearActiveLessonSession();
    return;
  }
  try {
    if(typeof localStorage === 'undefined') return;
    let customObj = null;
    if(currentLesson.isCustom){
      customObj = currentLesson.customLesson || null;
      if(!customObj && typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.get === 'function'){
        customObj = PK_CUSTOM_LESSONS.get(currentLesson.id);
      }
      if(!customObj){
        try {
          const rawCL = localStorage.getItem('khmerCustomLessons_v1');
          if(rawCL){
            const parsedCL = JSON.parse(rawCL);
            if(Array.isArray(parsedCL)){
              customObj = parsedCL.find(c => String(c.id) === String(currentLesson.id)) || null;
            }
          }
        } catch(_e){}
      }
    }
    const session = {
      layoutId: currentLayoutId,
      lessonId: currentLesson.id,
      isCustom: !!currentLesson.isCustom,
      customLesson: customObj,
      index: lessonIndex,
      mistakes: lessonMistakes,
      mistakeChars: lessonMistakeChars ? Object.assign({}, lessonMistakeChars) : {},
      acceptedUnits: lessonAcceptedUnits ? Array.from(lessonAcceptedUnits) : [],
      startTime: lessonStartTime,
      timeLeft: (lessonHasTimer && typeof lessonTimeLeft === 'number') ? lessonTimeLeft : null,
      chars: lessonChars || [],
      layers: lessonLayers || [],
      keyIds: lessonKeyIds || [],
      sections: lessonSections || [],
      remedialActive: remedialActive,
      timestamp: Date.now()
    };
    localStorage.setItem(ACTIVE_LESSON_KEY, JSON.stringify(session));
  } catch(e){}
}

function saveActiveLessonSession(immediate = false){
  if(immediate){
    if(_activeLessonSaveTimer){
      clearTimeout(_activeLessonSaveTimer);
      _activeLessonSaveTimer = null;
    }
    _doSaveActiveLessonSession();
    return;
  }
  if(!_activeLessonSaveTimer){
    _activeLessonSaveTimer = setTimeout(()=>{
      _activeLessonSaveTimer = null;
      _doSaveActiveLessonSession();
    }, 400);
  }
}
saveActiveLessonSession.flush = function(){
  if(_activeLessonSaveTimer){
    clearTimeout(_activeLessonSaveTimer);
    _activeLessonSaveTimer = null;
    _doSaveActiveLessonSession();
  }
};

if(typeof window !== 'undefined'){
  window.addEventListener('beforeunload', () => saveActiveLessonSession(true));
  if(typeof document !== 'undefined'){
    document.addEventListener('visibilitychange', () => {
      if(document.hidden) saveActiveLessonSession(true);
    });
  }
}

function clearActiveLessonSession(){
  if(_activeLessonSaveTimer){
    clearTimeout(_activeLessonSaveTimer);
    _activeLessonSaveTimer = null;
  }
  try {
    if(typeof localStorage !== 'undefined'){
      localStorage.removeItem(ACTIVE_LESSON_KEY);
    }
  } catch(e){}
}

function restoreSavedLessonSession(){
  let session = null;
  try {
    if(typeof localStorage === 'undefined') return false;
    const raw = localStorage.getItem(ACTIVE_LESSON_KEY);
    if(raw) session = JSON.parse(raw);
  } catch(e){
    return false;
  }
  if(!session || !session.lessonId) return false;

  const targetLayout = session.layoutId || currentLayoutId;

  if(targetLayout !== currentLayoutId && typeof switchLayout === 'function'){
    switchLayout(targetLayout, true);
  }

  const list = (typeof LESSON_SETS !== 'undefined' && LESSON_SETS[targetLayout])
    ? LESSON_SETS[targetLayout]
    : LESSONS;

  let def = (list && list.length) ? list.find((l: any) => String(l.id) === String(session.lessonId)) : null;

  // Restore custom / crafted lesson if not found in built-in curriculum
  if(!def && (session.isCustom || String(session.lessonId).startsWith('cust_') || session.customLesson)){
    let customItem = null;
    if(typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.get === 'function'){
      customItem = PK_CUSTOM_LESSONS.get(session.lessonId);
    }
    if(!customItem && session.customLesson){
      customItem = session.customLesson;
    }
    if(!customItem){
      try {
        const rawCL = localStorage.getItem('khmerCustomLessons_v1');
        if(rawCL){
          const parsedCL = JSON.parse(rawCL);
          if(Array.isArray(parsedCL)){
            customItem = parsedCL.find(c => String(c.id) === String(session.lessonId)) || null;
          }
        }
      } catch(_e){}
    }
    if(customItem){
      if(typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.toCurriculumLesson === 'function'){
        def = PK_CUSTOM_LESSONS.toCurriculumLesson(customItem, targetLayout);
      } else {
        def = buildCustomLessonDef(customItem, targetLayout);
      }
      if(def) def.customLesson = customItem;
    }
  }

  if(!def) return false;

  if(!session.remedialActive && !def.isCustom && typeof isLessonLocked === 'function' && isLessonLocked(def.id)){
    clearActiveLessonSession();
    return false;
  }

  currentLesson = def;
  if(!def.layoutId) def.layoutId = targetLayout;
  remedialActive = !!session.remedialActive;
  isStripExpanded = false;

  if(session.chars && session.chars.length){
    lessonChars = session.chars;
    lessonLayers = session.layers || [];
    lessonKeyIds = session.keyIds || [];
    lessonSections = session.sections || [];
  } else {
    const gen = def.generate();
    lessonChars = gen.chars;
    lessonLayers = gen.layers;
    lessonKeyIds = gen.keyIds;
    lessonSections = gen.sections || [];
  }

  if(session.index >= lessonChars.length){
    clearActiveLessonSession();
    return false;
  }

  lessonIndex = Math.min(lessonChars.length, Math.max(0, session.index || 0));
  lessonMistakes = session.mistakes || 0;
  lessonMistakeChars = session.mistakeChars || {};
  lessonAcceptedUnits = session.acceptedUnits || [];
  lessonStartTime = session.startTime || Date.now();
  lessonActive = true;

  if (lessonTimerInterval) clearInterval(lessonTimerInterval);
  if (currentLesson && currentLesson.timeLimit) {
    lessonHasTimer = true;
    lessonTimeLeft = (typeof session.timeLeft === 'number' && session.timeLeft > 0)
      ? session.timeLeft
      : currentLesson.timeLimit;
    lessonTimerInterval = setInterval(() => {
      if (!lessonActive) return;
      lessonTimeLeft--;
      updateLessonProgress();
      if (lessonTimeLeft <= 0) {
        clearInterval(lessonTimerInterval);
        completeLesson();
      }
    }, 1000);
  } else {
    lessonHasTimer = false;
  }

  if(lessonTitleEl) lessonTitleEl.textContent = def.title;
  renderLessonMeta(def);
  if(lessonPanel) lessonPanel.hidden = false;
  const mElSaved = document.getElementById('manuscript'); if(mElSaved) mElSaved.hidden = true;
  if(lessonStrip){
    lessonStrip.hidden = false;
    if(collapsedLevels){
      if(def.isCustom){
        collapsedLevels.delete('crafted');
      } else if(def.level){
        LEVELS.forEach(l => {
          if(String(l.id) !== String(def.level)) collapsedLevels.add(String(l.id));
          else collapsedLevels.delete(String(l.id));
        });
      }
    }
    renderLessonStrip();
    setTimeout(()=>{
      const activeCard = lessonStrip.querySelector(`.lesson-card[data-lesson="${def.id}"]`);
      const stripBody = lessonStrip.querySelector('.lesson-strip-body');
      if(activeCard && stripBody){
        const cardTop = (activeCard as any).offsetTop - (stripBody as any).offsetTop;
        const targetStripY = Math.max(0, cardTop - (stripBody.clientHeight / 2) + ((activeCard as any).offsetHeight / 2));
        stripBody.scrollTo({ top: targetStripY, behavior: 'smooth' });
      }
      if(typeof scrollToLessonStage === 'function') scrollToLessonStage();
    }, 120);
  }

  if(typeof insertText === 'function' && lessonAcceptedUnits.length > 0){
    const typedText = lessonAcceptedUnits.map(u => u.val).join('');
    const outputEl = document.getElementById('output');
    if(outputEl) outputEl.textContent = typedText;
  }

  renderLessonChars();
  updateLessonProgress();
  updateLessonKeyHighlight();
  if(typeof scrollToLessonStage === 'function') scrollToLessonStage();

  if(typeof PK_TRACKER !== 'undefined' && typeof PK_TRACKER.recordLessonStart === 'function'){
    PK_TRACKER.recordLessonStart({
      layout: targetLayout,
      lessonId: def.id,
      totalUnits: lessonChars.length,
      lessonChars: lessonChars,
      sections: lessonSections
    });
  }

  return true;
}

window.saveActiveLessonSession = saveActiveLessonSession;
window.clearActiveLessonSession = clearActiveLessonSession;
window.restoreSavedLessonSession = restoreSavedLessonSession;

if(typeof window !== 'undefined'){
  window.addEventListener('beforeunload', ()=>{
    if(typeof lessonActive !== 'undefined' && lessonActive && currentLesson){
      saveActiveLessonSession();
    }
  });
}

const lessonStrip = document.getElementById('lessonStrip');
const lessonPanel = document.getElementById('lessonPanel');
const lessonUnavailableNote = document.getElementById('lessonUnavailableNote');
const lessonTitleEl = document.getElementById('lessonTitle');
const lessonMetaBadgeEl = document.getElementById('lessonMetaBadge');
const lessonMetaBestEl = document.getElementById('lessonMetaBest');
const lessonNewKeysEl = document.getElementById('lessonNewKeys');
const lessonProgressValEl = document.getElementById('lessonProgressVal');
const lessonTotalValEl = document.getElementById('lessonTotalVal');
const lessonProgressFillEl = document.getElementById('lessonProgressFill');
const lessonCharRowEl = document.getElementById('lessonCharRow');
const lessonAccValEl = document.getElementById('lessonAccVal');
const lessonMistakesValEl = document.getElementById('lessonMistakesVal');
const lessonWpmValEl = document.getElementById('lessonWpmVal');
const lessonStreakValEl = document.getElementById('lessonStreakVal');
const lessonBackspacesValEl = document.getElementById('lessonBackspacesVal');
const lessonLiveHintEl = document.getElementById('lessonLiveHint');
const lessonExitBtn = document.getElementById('lessonExitBtn');
let lessonSections: any[] = [];

function lessonBestKey(id: any){ return 'khmerLessonBest_' + id; }

function getLessonBest(id: any){
  if(String(id).startsWith('cust_') && typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.getProgress === 'function'){
    const cProg = PK_CUSTOM_LESSONS.getProgress(id);
    if(cProg && cProg.attempts > 0){
      return {
        accuracy: Math.round(cProg.bestAccuracy || 0),
        time: cProg.bestTime || 0,
        attempts: cProg.attempts || 1,
        mastered: !!cProg.completed
      };
    }
  }
  const progressApi = (typeof window !== 'undefined' && window.PK_PROGRESS) || (typeof global !== 'undefined' && global.PK_PROGRESS);
  if(progressApi && typeof progressApi.getLessonProgress === 'function'){
    const cLayout = (typeof currentLayoutId !== 'undefined') ? currentLayoutId : 'nida';
    const prog = progressApi.getLessonProgress(cLayout, id);
    if(prog && (prog.completed || prog.passed || (prog.totalAttempts > 0 && typeof prog.bestAccuracy === 'number' && prog.bestAccuracy > 0))){
      return {
        accuracy: prog.bestAccuracy,
        time: prog.bestAttempt ? prog.bestAttempt.timeSec : 0,
        attempts: prog.totalAttempts,
        mastered: prog.masteryState === 'mastered'
      };
    }
  }
  try{ return JSON.parse(localStorage.getItem(lessonBestKey(id)) || 'null'); }
  catch(e){ return null; }
}

let allLessonsUnlocked = false;
try{ allLessonsUnlocked = localStorage.getItem('khmerUnlockAll') === '1'; }catch(e){}

function countCompletedBaseLessons(){
  let completed = 0;
  const layouts = ['standard', 'nida', 'english'];
  layouts.forEach(layout => {
    let list = (typeof LESSON_SETS !== 'undefined' && LESSON_SETS[layout]) ? LESSON_SETS[layout] : null;
    if(!list || !list.length){
      if(layout === 'standard' && typeof LESSONS_STANDARD !== 'undefined') list = LESSONS_STANDARD;
      else if(layout === 'nida' && typeof LESSONS_NIDA !== 'undefined') list = LESSONS_NIDA;
      else if(layout === 'english' && typeof LESSONS_ENGLISH !== 'undefined') list = LESSONS_ENGLISH;
    }
    if(Array.isArray(list)){
      list.forEach(def => {
        if(!def.isBonus && getLessonBest(def.id)){
          completed++;
        }
      });
    }
  });
  return completed;
}
window.countCompletedBaseLessons = countCompletedBaseLessons;

function areAll222LessonsUnlocked(){
  if(allLessonsUnlocked) return true;
  try {
    if (localStorage.getItem('khmerUnlock222Vault') === '1') return true;
  } catch(e) {}
  return countCompletedBaseLessons() >= 222;
}
window.areAll222LessonsUnlocked = areAll222LessonsUnlocked;


/* =====================================================================
   PHASE D: CHECKPOINT GATEKEEPING & STAGE ACCURACY ENFORCEMENT
   ===================================================================== */
const CHECKPOINT_REQUIRED_ACCURACY = 90;

function isStageBoundaryCheckpoint(prevId: any, nextId: any, list: any) {
  if(!prevId || !nextId) return false;
  const lList = list || LESSONS;
  if(!lList || !lList.length) return false;
  const prevDef = lList.find((l: any) => String(l.id) === String(prevId));
  const nextDef = lList.find((l: any) => String(l.id) === String(nextId));
  if(!prevDef || !nextDef || !prevDef.level || !nextDef.level) return false;
  if(prevDef.level === nextDef.level) return false;

  const cLayout = (typeof currentLayoutId !== 'undefined' && currentLayoutId) ? currentLayoutId : 'standard';
  const stages = typeof getCurriculumStages === 'function' ? getCurriculumStages(cLayout) : LEARNING_STAGES;
  if(!stages || !stages.length) return false;

  let prevStageId = null;
  let nextStageId = null;
  for(const stg of stages){
    const levels = stg.levelIds && (stg.levelIds as Record<string, any>)[cLayout];
    if(Array.isArray(levels)){
      if(levels.includes(prevDef.level)) prevStageId = stg.id;
      if(levels.includes(nextDef.level)) nextStageId = stg.id;
    }
  }
  return prevStageId !== null && nextStageId !== null && prevStageId !== nextStageId;
}

function isLessonLocked(id: any){
  if(String(id).startsWith('cust_') || (currentLesson && currentLesson.id === id && currentLesson.isCustom)){
    return false;
  }
  let list = LESSONS;
  let idx = (list && list.length) ? list.findIndex((l: any) => String(l.id) === String(id)) : -1;
  if(idx < 0 && typeof LESSON_SETS !== 'undefined' && LESSON_SETS){
    for(const k of Object.keys(LESSON_SETS)){
      const subList = LESSON_SETS[k];
      if(Array.isArray(subList)){
        const found = subList.findIndex(l => String(l.id) === String(id));
        if(found >= 0){
          list = subList;
          idx = found;
          break;
        }
      }
    }
  }
  if(idx < 0){
    const cData = (typeof window !== 'undefined' && window.CURRICULUM_DATA) || (typeof global !== 'undefined' && global.CURRICULUM_DATA);
    if(cData){
      for(const k of Object.keys(cData)){
        const track = cData[k];
        if(track && Array.isArray(track.lessons)){
          const found = track.lessons.findIndex((l: any) => String(l.id) === String(id));
          if(found >= 0){
            list = track.lessons;
            idx = found;
            break;
          }
        }
      }
    }
  }
  if(!list || idx < 0) return false;
  const def = list[idx];
  if(!def) return false;

  // Bonus lessons locking rule:
  // Must unlock all 222 base lessons before the Grandmaster Bonus Vault opens.
  if(def.isBonus){
    const baseUnlocked = areAll222LessonsUnlocked();
    if(!baseUnlocked) return true; // Locked until all 222 base lessons are unlocked!

    // When all 222 base lessons are unlocked, unlock ONLY the first bonus lesson!
    if(def.bonusIndex === 0){
      return false; // First bonus lesson is unlocked!
    }

    // Subsequent bonus lessons unlock sequentially only after completing the previous bonus lesson
    const prevReqId = def.unlockRequirements && def.unlockRequirements.previousLesson;
    const prevId = prevReqId || (idx > 0 ? list[idx - 1].id : null);
    if(!prevId) return false;
    const prevBest = getLessonBest(prevId);
    return !prevBest; // Unlocks only if previous bonus lesson was finished
  }

  if(idx === 0) return false;
  if(allLessonsUnlocked) return false;
  const prevReqId = def.unlockRequirements && def.unlockRequirements.previousLesson;
  const prevId = prevReqId || (idx > 0 ? list[idx - 1].id : null);
  if(!prevId) return false;
  const prevBest = getLessonBest(prevId);
  if(!prevBest) return true; // Any completed attempt on the previous lesson unlocks within same stage

  // Phase D Checkpoint Gate: If crossing a stage boundary, checkpoint requires >= 90% accuracy
  if(isStageBoundaryCheckpoint(prevId, def.id, list)){
    const acc = typeof prevBest.accuracy === 'number' ? prevBest.accuracy : 0;
    if(acc < CHECKPOINT_REQUIRED_ACCURACY){
      return true; // Locked until previous stage checkpoint achieves >= 90% accuracy
    }
  }
  return false;
}
window.isLessonLocked = isLessonLocked;
window.getLessonBest = getLessonBest;
window.isStageBoundaryCheckpoint = isStageBoundaryCheckpoint;
window.CHECKPOINT_REQUIRED_ACCURACY = CHECKPOINT_REQUIRED_ACCURACY;

function toggleAllLessonsUnlocked(){
  allLessonsUnlocked = !allLessonsUnlocked;
  try{ localStorage.setItem('khmerUnlockAll', allLessonsUnlocked ? '1' : '0'); }catch(e){}
  if(!allLessonsUnlocked && currentLesson && !remedialActive && isLessonLocked(currentLesson.id)){
    collapsedLevels = null;
    executeLessonExit();
  } else {
    renderLessonStrip();
  }
  if(allLessonsUnlocked){
    const logoEl = document.getElementById('siteLogo');
    const rect = logoEl ? logoEl.getBoundingClientRect() : (boardWrap || document.body).getBoundingClientRect();
    if(typeof confettiBurst === 'function'){
      confettiBurst(rect.left + rect.width/2, rect.top + rect.height/2, 42);
    }
    if(typeof playChime === 'function') playChime();
    showToast(pkIcon('unlock', 20), 'Master Unlock', `All ${LESSONS.length} lessons unlocked!`);
  } else {
    showToast(pkIcon('lock', 20), 'Progress Locked', 'Normal lesson progression restored');
  }
}

(function setupHiddenUnlock(){
  let logoTaps = 0;
  let logoTimer: any = null;
  const logoEl = document.getElementById('siteLogo') || document.querySelector('.site-crest-icon');
  if(logoEl){
    logoEl.addEventListener('click', ()=>{
      logoTaps++;
      clearTimeout(logoTimer);
      if(logoTaps >= 5){
        logoTaps = 0;
        toggleAllLessonsUnlocked();
      } else {
        logoTimer = setTimeout(()=>{ logoTaps = 0; }, 2500);
      }
    });
  }

  // Secret code: typing "pkunlock" on physical keyboard anywhere
  let codeBuffer = '';
  const SECRET = 'pkunlock';
  window.addEventListener('keydown', (e)=>{
    const t = e.target;
    if(t && ((t as any).tagName === 'INPUT' || (t as any).tagName === 'TEXTAREA' || (t as any).isContentEditable)) return;
    if(!e.key || e.key.length !== 1) return;
    codeBuffer = (codeBuffer + e.key.toLowerCase()).slice(-SECRET.length);
    if(codeBuffer === SECRET){
      codeBuffer = '';
      toggleAllLessonsUnlocked();
    }
  });
})();

/* Build the lesson-strip cards fresh from LESSONS + localStorage progress.
   Called on load and after every completed lesson. Levels are collapsible
   accordion sections so the whole list isn't overwhelming at once. */
// collapsedLevels defined at top of module // Set of level ids currently collapsed; null = not yet initialized
function defaultCollapsedLevels(){
  const s = new Set(LEVELS.map(l => String(l.id)));
  if(currentLesson && currentLesson.level){
    s.delete(String(currentLesson.level));
    if(currentLesson.isCustom){
      s.delete('crafted');
    }
  } else if(LEVELS.length > 0){
    s.delete(String(LEVELS[0].id)); // Level 1 open by default for immediate beginner access
  }
  return s;
}

function autoAdvanceLevelAccordion(completedDef: any){
  if(!completedDef || completedDef.isCustom) return;
  if(!collapsedLevels) collapsedLevels = defaultCollapsedLevels();
  const currentLv = String(completedDef.level);
  const levelLessons = LESSONS.filter((l: any) => String(l.level) === currentLv);
  const allFinished = levelLessons.length > 0 && levelLessons.every((l: any) => !!getLessonBest(l.id));
  if(allFinished){
    // Current level is completed! Collapse current level and open the next level!
    const curIdx = LEVELS.findIndex(l => String(l.id) === currentLv);
    if(curIdx >= 0 && curIdx < LEVELS.length - 1){
      const nextLvObj = LEVELS[curIdx + 1];
      const nextLv = String(nextLvObj.id);
      collapsedLevels.add(currentLv);    // Close completed level
      if(!nextLvObj.isBonus || areAll222LessonsUnlocked()){
        collapsedLevels.delete(nextLv);  // Open next level
      }
    }
  } else {
    // Current level still has lessons, keep it open
    collapsedLevels.delete(currentLv);
  }
}
let isStripExpanded = false; // Starts in compact 1-column view ("not too big, just can see the level")

function renderLessonStrip(){
  if(!lessonStrip) return;
  try {
    if(!Array.isArray(LESSONS) || LESSONS.length === 0){
      if(typeof LESSONS_STANDARD !== 'undefined' && Array.isArray(LESSONS_STANDARD) && LESSONS_STANDARD.length){
        LESSONS = LESSONS_STANDARD;
      } else if(typeof LESSON_SETS !== 'undefined' && LESSON_SETS.standard && LESSON_SETS.standard.length){
        LESSONS = LESSON_SETS.standard;
      }
    }
    if(!Array.isArray(LESSONS) || LESSONS.length === 0){
      lessonStrip.removeAttribute('hidden');
      lessonStrip.hidden = false;
      return;
    }
    if(currentLesson && !remedialActive && isLessonLocked(currentLesson.id)){
      collapsedLevels = null;
      executeLessonExit();
      return;
    }
    if(!collapsedLevels) collapsedLevels = defaultCollapsedLevels();

    const frag = document.createDocumentFragment();

    let masteredCount = 0;
    LESSONS.forEach(l => { const b = getLessonBest(l.id); if(b && b.mastered) masteredCount++; });

    const isKm = document.documentElement.classList.contains('site-km-mode');
    const isRei = !!(typeof window !== 'undefined' && (window.__IS_REI__ || document.documentElement.classList.contains('is-rei')));

    const topBar = document.createElement('div');
    topBar.className = 'lesson-strip-header';
    topBar.innerHTML = `
      <span class="lsh-title">${pkIcon('book', 14)} <span class="i18n-t" data-en="LESSONS" data-km="មេរៀន">LESSONS</span></span>
      <div class="lsh-actions">
        <button type="button" class="lsh-adaptive-btn" id="lshAdaptiveBtn" title="Start Adaptive Practice" aria-label="Start Adaptive Practice">
          ${pkIcon('refresh', 12)} <span class="i18n-t" data-en="Adaptive" data-km="ការអនុវត្តបន្ស៊ាំ">Adaptive</span>
        </button>
        <span class="lsh-badge" title="${masteredCount}/${LESSONS.length} ${isKm ? 'មេរៀនបានស្ទាត់' : 'Lessons Mastered'}"><span class="lsh-badge-num">${masteredCount}/${LESSONS.length}</span> <span class="lsh-badge-txt"><span class="i18n-t" data-en="Mastered" data-km="ស្ទាត់">Mastered</span></span></span>
        <button type="button" class="lsh-expand-btn" id="lshExpandBtn" title="${isStripExpanded ? 'Compact sidebar (1 column)' : 'Expand sidebar (2 columns)'}" aria-label="Toggle sidebar width">
          ${pkIcon(isStripExpanded ? 'collapse' : 'expand', 12)}
        </button>
        <button type="button" class="lsh-collapse-btn" id="lshCollapseBtn" title="${isKm ? 'បង្រួម / បិទរបារមេរៀន (Alt+K)' : 'Minimize Lessons Dock (Alt+K)'}" aria-label="Minimize Lessons Dock">
          <svg class="pk-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
          <span class="lsh-collapse-txt i18n-t" data-en="Hide" data-km="លាក់">Hide</span>
        </button>
      </div>
    `;
    frag.appendChild(topBar);
    const collapseBtn = topBar.querySelector('#lshCollapseBtn');
    if(collapseBtn){
      collapseBtn.addEventListener('click', () => {
        if(typeof toggleLessonsDock === 'function') toggleLessonsDock();
      });
    }

    const searchPlaceholder = isKm ? "ស្វែងរកមេរៀន អក្សរ..." : "Search lessons, letters...";
    
    const searchBar = document.createElement('div');
    searchBar.className = 'lesson-strip-search';
    searchBar.innerHTML = `
      <div class="lss-input-wrap">
        <svg class="pk-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <input type="text" id="lessonSearchInput" class="i18n-ph lesson-search-input" data-en="Search lessons, letters..." data-km="ស្វែងរកមេរៀន អក្សរ..." placeholder="${searchPlaceholder}" autocomplete="off" style="padding-left:38px !important; border-radius:var(--radius, 9px) !important;">
      </div>
    `;
    frag.appendChild(searchBar);

    const hubBannerWrap = document.createElement('div');
    hubBannerWrap.className = 'lesson-strip-banners-row';
    hubBannerWrap.innerHTML = `
      <button type="button" class="lsh-hub-banner" id="lshHubBanner" title="${isKm ? 'ស្វែងយល់បន្ថែមអំពី ២២២ មេរៀន និងតួអក្សរគ្រប់ទម្រង់' : 'Explore 222 Handcrafted Lessons & 100% Alphabet Coverage (Every Letter Included)'}">
        <div class="lsh-hb-left">
          <span class="lsh-hb-badge">
            <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
            <span>222</span>
          </span>
          <div class="lsh-hb-text">
            <span class="lsh-hb-title i18n-t" data-en="222 Lessons" data-km="២២២ មេរៀន">222 Lessons</span>
            <span class="lsh-hb-sub i18n-t" data-en="All Letters" data-km="គ្រប់តួអក្សរ">All Letters</span>
          </div>
        </div>
      </button>
      <button type="button" class="lsh-hub-banner custom" id="lshCustomBanner" title="${isKm ? 'មេរៀនផ្ទាល់ខ្លួន — បង្កើត និងហ្វឹកហាត់' : 'Custom Lessons — Craft & Practice Your Own Drills'}">
        <div class="lsh-hb-left">
          <span class="lsh-hb-badge custom-badge">
            <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            <span>NEW</span>
          </span>
          <div class="lsh-hb-text">
            <span class="lsh-hb-title i18n-t" data-en="Custom" data-km="ផ្ទាល់ខ្លួន">Custom</span>
            <span class="lsh-hb-sub i18n-t" data-en="Craft &amp; Train" data-km="បង្កើត &amp; ហាត់">Craft &amp; Train</span>
          </div>
        </div>
      </button>
    `;
    frag.appendChild(hubBannerWrap);

    if(isRei){
      // Focused Stage Selector Bar with Horizontal Scroll Navigation & Wheel Support
      const curStage = (typeof reiActiveStage !== 'undefined') ? reiActiveStage : 1;
      const stageBarWrap = document.createElement('div');
      stageBarWrap.className = 'rei-strip-stages-wrap';
      stageBarWrap.id = 'reiStripStagesWrap';
      stageBarWrap.innerHTML = `
        <button type="button" class="rei-stage-scroll-btn prev" id="reiStageScrollPrev" aria-label="Scroll stages left" title="Scroll left">
          <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="rei-strip-stages-bar" id="reiStripStagesBar" tabindex="0" role="region" aria-label="Stages rail">
          <button type="button" class="rei-stage-btn ${curStage === 1 ? 'active' : ''}" data-stage="1" title="Stage 1: Home Row Anchors & Vowels">1. Home Row</button>
          <button type="button" class="rei-stage-btn ${curStage === 2 ? 'active' : ''}" data-stage="2" title="Stage 2: Top Row Reaches">2. Top Row</button>
          <button type="button" class="rei-stage-btn ${curStage === 3 ? 'active' : ''}" data-stage="3" title="Stage 3: Bottom Row Reaches">3. Bottom Row</button>
          <button type="button" class="rei-stage-btn ${curStage === 4 ? 'active' : ''}" data-stage="4" title="Stage 4: Shift Consonants & Vowels">4. Shift Keys</button>
          <button type="button" class="rei-stage-btn ${curStage === 5 ? 'active' : ''}" data-stage="5" title="Stage 5: Subscripts & Diacritics">5. Subscripts</button>
          <button type="button" class="rei-stage-btn ${curStage === 6 ? 'active' : ''}" data-stage="6" title="Stage 6: Word Practice">6. Words</button>
          <button type="button" class="rei-stage-btn ${curStage === 7 ? 'active' : ''}" data-stage="7" title="Stage 7: Sentences & Flow">7. Flow</button>
          <button type="button" class="rei-stage-btn ${curStage === 'all' ? 'active' : ''}" data-stage="all" title="View All Lessons">All (222)</button>
        </div>
        <button type="button" class="rei-stage-scroll-btn next" id="reiStageScrollNext" aria-label="Scroll stages right" title="Scroll right">
          <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      `;

      const stageBar = stageBarWrap.querySelector('#reiStripStagesBar');
      (stageBar as any).addEventListener('click', (e: any) => {
        const btn = (e.target as any).closest('.rei-stage-btn');
        if(!btn) return;
        const sAttr = btn.dataset.stage;
        const sNum = (sAttr === 'all') ? 'all' : parseInt(sAttr, 10);
        reiActiveStage = sNum;
        if(typeof window !== 'undefined'){
          window.reiActiveStage = reiActiveStage;
          window.__reiUserSelectedStage = true;
        }
        renderLessonStrip();
      });

      if(typeof initReiStageRailScroll === 'function') initReiStageRailScroll(stageBarWrap);
      frag.appendChild(stageBarWrap);

      // 3. Stage Pedagogical Tip Banner with Stage Progress and Quick Action
      const stageTipBanner = document.createElement('div');
      stageTipBanner.className = 'rei-stage-tip-banner';
      stageTipBanner.id = 'reiStageTipBanner';
      frag.appendChild(stageTipBanner);
    }

    const adaptiveCard = document.createElement('div');
    adaptiveCard.className = 'adaptive-sidebar-card';
    adaptiveCard.id = 'adaptiveSidebarCard';
    const sAdaptive = (typeof PK_ADAPTIVE !== 'undefined' && typeof PK_ADAPTIVE.loadAdaptiveState === 'function')
      ? PK_ADAPTIVE.loadAdaptiveState(currentLayoutId)
      : null;
    const activeSub = sAdaptive
      ? (isKm ? `ដំណាក់កាល ${sAdaptive.stage} · ${sAdaptive.unlockedUnits.slice(0, 6).map((u: any)=>u.toUpperCase()).join(' ')}${sAdaptive.unlockedUnits.length > 6 ? ' +' + (sAdaptive.unlockedUnits.length - 6) : ''}` : `Stage ${sAdaptive.stage} · ${sAdaptive.unlockedUnits.slice(0, 6).map((u: any)=>u.toUpperCase()).join(' ')}${sAdaptive.unlockedUnits.length > 6 ? ' +' + (sAdaptive.unlockedUnits.length - 6) : ''}`)
      : (isKm ? 'ការហ្វឹកហាត់អក្សរគោលដៅ' : 'Targeted letters practice');
    adaptiveCard.innerHTML = `
      <div class="asc-left">
        <div class="asc-title">
          <svg class="pk-icon asc-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
          <span class="i18n-t" data-en="Adaptive Practice" data-km="ការអនុវត្តបន្ស៊ាំ">Adaptive Practice</span>
        </div>
        <div class="asc-sub" id="adaptiveSidebarSub">${activeSub}</div>
      </div>
      <button type="button" class="asc-btn" id="adaptiveStartBtn">
        <span class="i18n-t" data-en="Train" data-km="ហាត់">Train</span>
      </button>
    `;
    const bodyEl = document.createElement('div');
    bodyEl.className = 'lesson-strip-body';
    bodyEl.id = 'lessonStripBody';
    bodyEl.appendChild(adaptiveCard);

    let lessonsToRender = LESSONS;
    let nextRecommendedId = null;

    if(isRei && typeof reiActiveStage !== 'undefined' && reiActiveStage !== 'all'){
      const curStageNum = (typeof reiActiveStage !== 'undefined') ? reiActiveStage : 1;
      const activeStageDef = (typeof REI_STAGE_CONFIG !== 'undefined' && REI_STAGE_CONFIG.find(s => s.id === curStageNum)) || null;
      if(activeStageDef && typeof matchReiStageLevel === 'function'){
        lessonsToRender = LESSONS.filter(def => matchReiStageLevel(def.level, activeStageDef));
      }
      for(const l of lessonsToRender){
        const isLocked = isLessonLocked(l.id);
        const best = getLessonBest(l.id);
        const isCompleted = best && (best.passed || best.accuracy >= (l.threshold || 85));
        if(!isLocked && !isCompleted){
          nextRecommendedId = l.id;
          break;
        }
      }
    }

    let lastLevel: any = null;
    let listEl: any = null;
    lessonsToRender.forEach((def, idx)=>{
      if(isRei && typeof reiActiveStage !== 'undefined' && reiActiveStage !== 'all' && collapsedLevels){
        collapsedLevels.delete(String(def.level));
      }
      if(def.level !== lastLevel){
        const lv = LEVELS.find(l=> String(l.id) === String(def.level));
        const collapsed: any = collapsedLevels.has(String(def.level));
        const isBonusLevel = !!(lv && lv.isBonus);
        const header = document.createElement('div');
        header.className = 'lesson-level-header' + (isBonusLevel ? ' bonus-level-header' : '') + (collapsed ? ' collapsed' : '');
        header.dataset.level = String(def.level);

        let bonusBadgeHtml = '';
        if(isBonusLevel){
          const baseCount = countCompletedBaseLessons();
          const baseUnlocked = areAll222LessonsUnlocked();
          if(!baseUnlocked){
            bonusBadgeHtml = `<span class="bvh-badge locked" title="${baseCount}/222 Base Lessons Completed">${pkIcon('lock', 10)} <span>${baseCount}/222</span></span>`;
          } else {
            bonusBadgeHtml = `<span class="bvh-badge unlocked" title="Grandmaster Vault Unlocked">${pkIcon('award', 10)} <span>VAULT</span></span>`;
          }
        }

        header.innerHTML = `
          <div class="llh-left">
            <span class="llh-chevron">${pkIcon(collapsed ? 'arrow-right' : 'arrow-down', 11)}</span>
            <span>${lv ? (isKm && lv.titleKm ? lv.titleKm : lv.title) : (isKm ? `កម្រិត ${def.level}` : `Level ${def.level}`)}</span>
          </div>
          ${bonusBadgeHtml}
        `;
        bodyEl.appendChild(header);
        listEl = document.createElement('div');
        listEl.className = 'lesson-level-list' + (isBonusLevel ? ' bonus-level-list' : '') + (collapsed ? ' collapsed' : '');
        bodyEl.appendChild(listEl);
        lastLevel = def.level;
      }
      const isBonusCard = !!def.isBonus;
      const isNextRecommended = isRei && (def.id === nextRecommendedId);
      const card = document.createElement('div');
      const locked = isLessonLocked(def.id);
      card.className = 'lesson-card' + (isBonusCard ? ' bonus-card' : '') + (locked ? ' locked' : '') + (currentLesson && currentLesson.id===def.id ? ' active' : '') + (isNextRecommended ? ' next-recommended' : '');
      card.dataset.lesson = def.id;

      const examplesHtml = def.examples && def.examples.length
        ? `<div class="lesson-card-examples"><span class="lce-lbl">${isKm ? 'ឧទាហរណ៍៖' : 'Ex:'}</span> ${def.examples.slice(0, 3).map((ex: any)=>`<span class="lce-chip">${ex}</span>`).join(' ')}</div>`
        : '';

      const best = getLessonBest(def.id);
      const statusHtml = best
        ? `<span class="lesson-card-best ${best.mastered?'mastered':''}">${best.mastered ? pkIcon('star', 12) + ' ' : ''}${best.accuracy}%</span>`
        : locked ? `<span class="lesson-card-lock">${pkIcon('lock', 12)}</span>` : '';

      const bonusTag = isBonusCard ? `<span class="lesson-card-bonus-tag">${pkIcon('award', 10)} <span>BONUS</span></span>` : '';
      const numLabel = isBonusCard ? `B${String((def.bonusIndex !== undefined ? def.bonusIndex + 1 : def.order) || 1).padStart(2,'0')}` : String(idx+1).padStart(2,'0');

      const subText = (def.subtitle || '').trim();
      const titleText = (def.title || '').trim();
      const showSub = subText && subText.toLowerCase() !== titleText.toLowerCase();
      const subHtml = showSub ? `<div class="lesson-card-sub">${def.subtitle}</div>` : '';

      card.innerHTML = `
        <div class="lesson-card-top">
          <div class="lesson-card-num">${numLabel}</div>
          <div class="lesson-card-meta">
            ${bonusTag}
            <span class="lesson-card-type type-${def.type}">${def.type}</span>
            ${statusHtml}
          </div>
        </div>
        <div class="lesson-card-body">
          <div class="lesson-card-title">${def.title}</div>
          ${subHtml}
        </div>
        ${examplesHtml}
      `;
      listEl.appendChild(card);
    });

    if(isRei && typeof reiActiveStage === 'number' && lessonsToRender.length > 0){
      const allStageDone = lessonsToRender.every(l => {
        const b = getLessonBest(l.id);
        return b && (b.passed || b.accuracy >= (l.threshold || 85));
      });
      if(allStageDone && reiActiveStage < 7){
        const nextStgDef = typeof REI_STAGE_CONFIG !== 'undefined' ? REI_STAGE_CONFIG.find(s => s.id === (reiActiveStage as number) + 1) : null;
        const nextName = nextStgDef ? (isKm ? nextStgDef.nameKm : nextStgDef.nameEn) : `Stage ${reiActiveStage + 1}`;
        const advBanner = document.createElement('div');
        advBanner.className = 'rei-stage-complete-card';
        advBanner.innerHTML = `
          <div class="rscc-text">
            <svg class="pk-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
            <div>
              <strong>${isKm ? 'បានបញ្ចប់វគ្គនេះជោគជ័យ!' : 'Stage Completed!'}</strong>
              <div class="rscc-sub">${isKm ? 'ត្រៀមខ្លួនសម្រាប់ ' + nextName : 'Ready for ' + nextName}</div>
            </div>
          </div>
          <button type="button" class="rst-advance-btn" data-next-stage="${reiActiveStage + 1}">
            <span>${isKm ? 'បន្តទៅវគ្គ ' + (reiActiveStage + 1) : 'Advance to Stage ' + (reiActiveStage + 1)}</span>
            <svg class="pk-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        `;
        bodyEl.appendChild(advBanner);
      }

      const exploreRow = document.createElement('div');
      exploreRow.className = 'rei-stage-explore-more';
      exploreRow.innerHTML = `
        <button type="button" class="rei-explore-all-btn" data-stage="all">
          <svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <span>${isKm ? 'មើលគ្រប់ ២២២ មេរៀន' : 'Explore All 222 Lessons'}</span>
        </button>
      `;
      bodyEl.appendChild(exploreRow);
    }

    if(!isRei){
    // Render Crafted Lessons Section at the bottom of the drawer
    let customLessons: any[] = [];
    if(typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.getAll === 'function'){
      customLessons = PK_CUSTOM_LESSONS.getAll();
    } else {
      try {
        const rawCL = localStorage.getItem('khmerCustomLessons_v1');
        if(rawCL) customLessons = JSON.parse(rawCL) || [];
      } catch(_e){}
    }

    const customCollapsed = collapsedLevels.has('crafted');
    const craftHeader = document.createElement('div');
    craftHeader.className = 'lesson-level-header craft-level-header' + (customCollapsed ? ' collapsed' : '');
    craftHeader.dataset.level = 'crafted';
    craftHeader.innerHTML = `
      <div class="llh-left">
        <span class="llh-chevron">${pkIcon(customCollapsed ? 'arrow-right' : 'arrow-down', 11)}</span>
        <span class="cl-header-title-wrap">
          <svg class="pk-icon cl-header-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          <span class="i18n-t" data-en="Crafted Lessons" data-km="មេរៀនបានបង្កើត">Crafted Lessons</span>
        </span>
      </div>
      <span class="cl-drawer-count-badge">${customLessons.length}</span>
    `;
    bodyEl.appendChild(craftHeader);

    const craftList = document.createElement('div');
    craftList.className = 'lesson-level-list craft-level-list' + (customCollapsed ? ' collapsed' : '');
    craftList.dataset.levelList = 'crafted';

    if(customLessons.length === 0){
      const emptyPrompt = document.createElement('div');
      emptyPrompt.className = 'craft-drawer-empty';
      emptyPrompt.innerHTML = `
        <div class="craft-empty-msg i18n-t" data-en="No crafted lessons yet" data-km="មិនទាន់មានមេរៀនបង្កើតនៅឡើយទេ">No crafted lessons yet</div>
        <button type="button" class="craft-empty-btn" id="craftDrawerNewBtn" aria-label="Craft New Lesson">
          <svg class="pk-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          <span class="i18n-t" data-en="+ Craft New Lesson" data-km="+ បង្កើតមេរៀនថ្មី">+ Craft New Lesson</span>
        </button>
      `;
      craftList.appendChild(emptyPrompt);
    } else {
      customLessons.forEach((cl, cIdx) => {
        const card = document.createElement('div');
        const isCurrent: any = currentLesson && String(currentLesson.id) === String(cl.id);
        card.className = 'lesson-card craft-card' + (isCurrent ? ' active' : '');
        card.dataset.lesson = cl.id;
        card.dataset.isCustom = 'true';

        let best = null;
        if(typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.getProgress === 'function'){
          const cProg = PK_CUSTOM_LESSONS.getProgress(cl.id);
          if(cProg && cProg.attempts > 0){
            best = { accuracy: Math.round(cProg.bestAccuracy || 0), mastered: !!cProg.completed };
          }
        }
        const statusHtml = best
          ? `<span class="lesson-card-best ${best.mastered ? 'mastered' : ''}">${best.mastered ? pkIcon('star', 12) + ' ' : ''}${best.accuracy}%</span>`
          : '';

        const layoutTag = cl.targetLayout ? cl.targetLayout.toUpperCase() : 'STANDARD';
        const previewText = cl.content ? cl.content.slice(0, 32) + (cl.content.length > 32 ? '…' : '') : '';

        const cTitle = (cl.title || 'Untitled Lesson').trim();
        const cSub = (cl.description || '').trim();
        const showCustomSub = cSub && cSub.toLowerCase() !== cTitle.toLowerCase();
        const customSubHtml = showCustomSub ? `<div class="lesson-card-sub">${escapeHtml(cSub)}</div>` : '';

        card.innerHTML = `
          <div class="lesson-card-top">
            <div class="lesson-card-num">C${String(cIdx + 1).padStart(2, '0')}</div>
            <div class="lesson-card-meta">
              <span class="lesson-card-type type-custom">${escapeHtml(layoutTag)}</span>
              ${statusHtml}
            </div>
          </div>
          <div class="lesson-card-body">
            <div class="lesson-card-title">${escapeHtml(cTitle)}</div>
            ${customSubHtml}
          </div>
          ${previewText ? `<div class="lesson-card-examples"><span class="lce-lbl">${isKm ? 'អត្ថបទ៖' : 'Text:'}</span> <span class="lce-chip">${escapeHtml(previewText)}</span></div>` : ''}
        `;
        craftList.appendChild(card);
      });

      const actionRow = document.createElement('div');
      actionRow.className = 'craft-drawer-action-row';
      actionRow.innerHTML = `
        <button type="button" class="craft-drawer-add-btn" id="craftDrawerNewBtn">
          <svg class="pk-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          <span class="i18n-t" data-en="Craft Another Lesson" data-km="បង្កើតមេរៀនមួយទៀត">Craft Another Lesson</span>
        </button>
        <button type="button" class="craft-drawer-manage-btn" id="craftDrawerManageBtn">
          <span class="i18n-t" data-en="Manage All" data-km="គ្រប់គ្រងទាំងអស់">Manage All</span>
        </button>
      `;
      craftList.appendChild(actionRow);
    }
    bodyEl.appendChild(craftList);

    } // end if(!isRei) for custom lessons
    frag.appendChild(bodyEl);
    lessonStrip.replaceChildren(frag);
    lessonStrip.removeAttribute('hidden');
    lessonStrip.hidden = false;
    lessonStrip.classList.remove('minimized');
    lessonStrip.classList.toggle('expanded', isStripExpanded);

    if(isRei){
      const curStage = (typeof reiActiveStage !== 'undefined') ? reiActiveStage : 1;
      if(typeof updateReiStageTip === 'function') updateReiStageTip(curStage);
      if(typeof updateReiStageBadges === 'function') updateReiStageBadges();
    }
    if(typeof updateMasteryStat === 'function') updateMasteryStat();
  } catch(err){
    console.error('renderLessonStrip error:', err);
    lessonStrip.removeAttribute('hidden');
    lessonStrip.hidden = false;
  }
}

(lessonStrip as any).addEventListener('input', (e: any)=>{
  if((e.target as any).id === 'lessonSearchInput') {
    const term = (e.target as any).value.toLowerCase().trim();
    const levelHeaders = (lessonStrip as any).querySelectorAll('.lesson-level-header');
    const levelLists = (lessonStrip as any).querySelectorAll('.lesson-level-list');
    
    levelLists.forEach((list: any, idx: any) => {
      const header = levelHeaders[idx];
      if(!header) return;
      const headerMatches = header.textContent.toLowerCase().includes(term);
      const cards = list.querySelectorAll('.lesson-card');
      let visibleCount = 0;
      
      cards.forEach((card: any) => {
        const cardMatches = card.textContent.toLowerCase().includes(term);
        if(headerMatches || cardMatches) {
          (card as any).style.display = '';
          visibleCount++;
        } else {
          (card as any).style.display = 'none';
        }
      });
      
      if(visibleCount === 0) {
        (header as any).style.display = 'none';
        (list as any).style.display = 'none';
      } else {
        (header as any).style.display = '';
        (list as any).style.display = '';
        if(term.length > 0) {
          list.classList.remove('collapsed');
          header.classList.remove('collapsed');
          const chevron = header.querySelector('.llh-chevron');
          if(chevron) chevron.innerHTML = typeof pkIcon === 'function' ? pkIcon('arrow-down', 11) : '';
        }
      }
    });
  }
});

/* Toggle a level section open/closed, toggle 1-col/2-col expand, or start lesson */
(lessonStrip as any).addEventListener('click', (e: any)=>{
  e.stopPropagation();

  // If clicked custom lessons button, custom banner, or custom sidebar card
  const customBtn = (e.target as any).closest('#lshCustomBanner, .lsh-hub-banner.custom, #lshCustomLessonsBtn, #customSidebarBtn, #customSidebarCard, #craftDrawerManageBtn');
  if(customBtn){
    if(typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.openHub === 'function'){
      PK_CUSTOM_LESSONS.openHub();
    }
    return;
  }

  // If clicked craft new lesson button inside drawer
  const craftNewBtn = (e.target as any).closest('#craftDrawerNewBtn');
  if(craftNewBtn){
    if(typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.openEditor === 'function'){
      PK_CUSTOM_LESSONS.openEditor(null);
    }
    return;
  }

  // If clicked adaptive practice button or sidebar card
  const adaptiveBtn = (e.target as any).closest('#lshAdaptiveBtn, #adaptiveStartBtn, #adaptiveSidebarCard');
  if(adaptiveBtn){
    if(typeof PK_ADAPTIVE !== 'undefined' && typeof PK_ADAPTIVE.startAdaptiveSession === 'function'){
      isStripExpanded = false;
      PK_ADAPTIVE.startAdaptiveSession(currentLayoutId);
      return;
    }
    if(typeof PK_REVIEW !== 'undefined' && typeof PK_REVIEW.generateReviewDrill === 'function'){
      const drill = PK_REVIEW.generateReviewDrill(currentLayoutId);
      if(drill){
        isStripExpanded = false;
        startLesson(drill);
        if(typeof showToast === 'function'){
          showToast(pkIcon('refresh', 16), 'Adaptive Practice', drill.reason || 'Personalized review drill started!');
        }
      } else if(typeof showToast === 'function'){
        showToast(pkIcon('check', 16), 'Adaptive Practice', 'No weak targets found! Excellent work.');
      }
    }
    return;
  }

  // If clicked 222 Lessons Hub Banner
  const hubBanner = (e.target as any).closest('#lshHubBanner');
  if(hubBanner){
    if(typeof window !== 'undefined' && (window.__IS_REI__ || document.documentElement.classList.contains('is-rei'))){
      reiActiveStage = 'all';
      window.reiActiveStage = 'all';
      window.__reiUserSelectedStage = true;
      renderLessonStrip();
    }
    if(typeof openLearnMoreHub === 'function') openLearnMoreHub();
    return;
  }

  // If clicked expand/compact toggle button
  const expandBtn = (e.target as any).closest('#lshExpandBtn');
  if(expandBtn){
    isStripExpanded = !isStripExpanded;
    document.body.classList.toggle('strip-expanded', isStripExpanded);
    // If expanding to 2 columns and all levels are collapsed, open the first level
    if(isStripExpanded && collapsedLevels.size === LEVELS.length){
      collapsedLevels.delete(String(LEVELS[0].id));
    }
    renderLessonStrip();
    return;
  }

  // If clicked explore all 222 lessons button in Rei
  const exploreAllBtn = (e.target as any).closest('.rei-explore-all-btn');
  if(exploreAllBtn){
    reiActiveStage = 'all';
    if(typeof window !== 'undefined'){
      window.reiActiveStage = 'all';
      window.__reiUserSelectedStage = true;
    }
    renderLessonStrip();
    return;
  }

  // If clicked Rei quick start or stage advance button
  const quickStartBtn = (e.target as any).closest('.rst-quick-start-btn');
  if(quickStartBtn){
    const lId = quickStartBtn.dataset.lessonId;
    const def = LESSONS.find((l: any) => String(l.id) === String(lId));
    if(def){
      isStripExpanded = false;
      startLesson(def, true);
    }
    return;
  }
  const advanceBtn = (e.target as any).closest('.rst-advance-btn');
  if(advanceBtn){
    const nextStg = parseInt(advanceBtn.dataset.nextStage, 10);
    if(nextStg && nextStg <= 7){
      reiActiveStage = nextStg;
      if(typeof window !== 'undefined'){
        window.reiActiveStage = nextStg;
        window.__reiUserSelectedStage = true;
      }
      renderLessonStrip();
      const sBar = document.getElementById('reiStripStagesBar');
      if(sBar){
        const activeBtn = sBar.querySelector(`.rei-stage-btn[data-stage="${nextStg}"]`);
        if(activeBtn && typeof activeBtn.scrollIntoView === 'function') activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center' });
      }
    }
    return;
  }

  // If clicked level accordion header
  const header = (e.target as any).closest('.lesson-level-header');
  if(header){
    const level = String(header.dataset.level);
    if(collapsedLevels.has(level)){
      collapsedLevels.delete(level);
      const openLevelsCount: any = LEVELS.filter(l => !collapsedLevels.has(String(l.id))).length;
      if(openLevelsCount > 1){
        isStripExpanded = true;
      }
    } else {
      collapsedLevels.add(level);
    }
    renderLessonStrip();
    return;
  }

  // If clicked lesson card
  const card = (e.target as any).closest('.lesson-card');
  if(!card) return;
  const id = card.dataset.lesson;

  // If clicked custom crafted lesson card
  if(card.dataset.isCustom === 'true' || String(id).startsWith('cust_')){
    isStripExpanded = false;
    if(typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.startPractice === 'function'){
      PK_CUSTOM_LESSONS.startPractice(id);
    } else {
      let customItem = null;
      try {
        const rawCL = localStorage.getItem('khmerCustomLessons_v1');
        if(rawCL){
          const parsed = JSON.parse(rawCL);
          if(Array.isArray(parsed)) customItem = parsed.find(c => String(c.id) === String(id));
        }
      } catch(_e){}
      if(customItem){
        const def = buildCustomLessonDef(customItem);
        if(def) startLesson(def, true);
      }
    }
    return;
  }

  if(isLessonLocked(id)){
    const def = LESSONS.find((l: any) => String(l.id) === String(id));
    const isKm = document.documentElement.classList.contains('site-km-mode');
    card.classList.add('shake');
    setTimeout(() => card.classList.remove('shake'), 500);

    if(def && def.isBonus){
      const completed = countCompletedBaseLessons();
      if(!areAll222LessonsUnlocked()){
        const msgEn = `Grandmaster Vault is locked. Complete all 222 base lessons to open (${completed}/222 finished).`;
        const msgKm = `ឃ្លាំងមេរៀនពិសេសត្រូវបានចាក់សោ។ សូមបញ្ចប់ ២២២ មេរៀនមូលដ្ឋានជាមុនសិន (${completed}/២២២ បានបញ្ចប់)។`;
        if(typeof showToast === 'function'){
          showToast(pkIcon('lock', 16), isKm ? 'មេរៀនពិសេសជាប់សោ' : 'Bonus Lesson Locked', isKm ? msgKm : msgEn);
        }
      } else {
        const msgEn = `Bonus lessons unlock sequentially. Finish the previous bonus lesson first!`;
        const msgKm = `មេរៀនពិសេសដោះសោតាមលំដាប់លំដោយ។ សូមបញ្ចប់មេរៀនពិសេសមុនជាមុនសិន!`;
        if(typeof showToast === 'function'){
          showToast(pkIcon('lock', 16), isKm ? 'មេរៀនបន្ទាប់ជាប់សោ' : 'Sequential Unlock', isKm ? msgKm : msgEn);
        }
      }
    } else {
      const prevReqId = def && def.unlockRequirements && def.unlockRequirements.previousLesson;
      const idx = LESSONS.findIndex((l: any) => String(l.id) === String(id));
      const prevId = prevReqId || (idx > 0 ? LESSONS[idx - 1].id : null);
      const prevDef = prevId ? LESSONS.find((l: any) => String(l.id) === String(prevId)) : null;
      const prevName = prevDef ? (isKm ? (prevDef.titleKm || prevDef.title) : (prevDef.title || prevDef.id)) : (isKm ? 'មេរៀនមុន' : 'previous lesson');
      const msgEn = `Complete "${prevName}" first to unlock this lesson.`;
      const msgKm = `សូមបញ្ចប់ "${prevName}" ជាមុនសិន ដើម្បីដោះសោមេរៀននេះ។`;
      if(typeof showToast === 'function'){
        showToast(pkIcon('lock', 16), isKm ? 'មេរៀនជាប់សោ' : 'Lesson Locked', isKm ? msgKm : msgEn);
      }
    }
    return;
  }
  if(lessonActive && currentLesson && String(currentLesson.id) === String(id)){
    scrollToLessonStage();
    return;
  }

  isStripExpanded = false; // Make it small when clicking on lessons
  startLesson(id);
});

/* When clicking somewhere NOT on the bar ("click something else"), make the sidebar small */
document.addEventListener('click', (e)=>{
  if(!lessonStrip) return;
  if(e.composedPath && e.composedPath().includes(lessonStrip)) return;
  if(e.target && (e.target as any).closest && (e.target as any).closest('#lessonStrip')) return;

  const openCount: any = collapsedLevels ? LEVELS.filter(l => !collapsedLevels.has(String(l.id))).length : 1;
  if(!isStripExpanded && openCount <= 1) return;

  isStripExpanded = false;
  if(collapsedLevels){
    const keepLv: any = currentLesson ? String(currentLesson.level) : (LEVELS.length ? String(LEVELS[0].id) : '1');
    collapsedLevels = new Set(LEVELS.map(l => String(l.id)));
    collapsedLevels.delete(keepLv);
    renderLessonStrip();
  }
});

function renderLessonMeta(def: any){
  const isKm = document.documentElement.classList.contains('site-km-mode');
  const levelObj = def.isCustom ? null : LEVELS.find(l => l.id === def.level);
  const levelTitle = def.isCustom
    ? (isKm ? 'មេរៀនផ្ទាល់ខ្លួន' : 'Crafted Lesson')
    : (levelObj ? (isKm && levelObj.titleKm ? levelObj.titleKm : levelObj.title) : (isKm ? `កម្រិត ${def.level}` : `Level ${def.level}`));
  (lessonMetaBadgeEl as any).textContent = `${levelTitle} · ${(def.type || (def.isCustom ? 'custom' : 'drill')).toUpperCase()}`;
  (lessonMetaBadgeEl as any).className = 'lesson-meta-badge' + (def.isCustom ? ' badge-custom' : '') + (def.type==='review' || def.type==='test' || def.type==='words' ? ' badge-'+def.type : '');
  const best = getLessonBest(def.id);
  (lessonMetaBestEl as any).textContent = best
    ? (isKm ? `ល្អបំផុត ${best.accuracy}% ក្នុង ${best.time.toFixed(1)}វ · ការសាកល្បង ${best.attempts||1}` : `Best ${best.accuracy}% in ${best.time.toFixed(1)}s · Attempts ${best.attempts||1}`)
    : (isKm ? 'មិនទាន់បានសាកល្បងនៅឡើយ' : 'Not attempted yet');

  if(def.newIds && def.newIds.length){
    (lessonNewKeysEl as any).hidden = false;
    const targetLabel = isKm ? 'គ្រាប់ចុចគោលដៅ' : 'Target Keys';
    const targetIconSvg = '<svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>';
    (lessonNewKeysEl as any).innerHTML = `<div class="lesson-newkeys-header"><span class="lesson-newkeys-label">${targetIconSvg} ${targetLabel}</span></div><div class="lesson-newkeys-grid">` + def.newIds.map((id: any)=>{
      const layer = def.newLayer || def.layer || 'base';
      let ch = (def.newChars && def.newChars[id]) || charFor(id, layer);
      if(!ch) ch = charFor(id, 'base') || charFor(id, 'shift') || '';
      const displayChar = formatDisplayGlyph(ch) || keyLabel(id);
      const fid = (typeof KEY_FINGER !== 'undefined' && KEY_FINGER[id]) ? KEY_FINGER[id] : '';
      const isAnchorKey = (id === 'f' || id === 'j');
      let modPrefix = '';
      if(layer === 'shift'){
        modPrefix = 'Shift + ';
      } else if(layer === 'altgr'){
        modPrefix = 'AltGr + ';
      } else if(layer === 'ctrl'){
        modPrefix = 'Ctrl + ';
      }
      const fullKeyLabel = `${modPrefix}${keyLabel(id)}`;
      return `<div class="lesson-newkey-chip" data-finger="${fid}" title="${fullKeyLabel} — ${fingerLabel(id)}">
        <div class="nk-keycap">
          <span class="nk-char">${displayChar}</span>
          ${isAnchorKey ? '<span class="nk-homing-bump" title="Tactile Homing Bar"></span>' : ''}
        </div>
        <div class="nk-key-details">
          <span class="nk-keyid">${fullKeyLabel}</span>
          <span class="nk-finger-badge finger-${fid}">${fingerLabel(id)}</span>
        </div>
      </div>`;
    }).join('') + `</div>`;
  } else {
    (lessonNewKeysEl as any).hidden = true;
    (lessonNewKeysEl as any).innerHTML = '';
  }

  let exEl = document.getElementById('lessonExamplesBanner');
  if(!exEl){
    exEl = document.createElement('div');
    exEl.id = 'lessonExamplesBanner';
    exEl.className = 'lesson-examples-banner';
    ((lessonNewKeysEl as any).parentNode as any).insertBefore(exEl, (lessonNewKeysEl as any).nextSibling);
  }
  if(def.examples && def.examples.length){
    // Flatten and split in case examples are space-separated strings or arrays
    const rawList = Array.isArray(def.examples) ? def.examples : [def.examples];
    const tokens: any[] = [];
    rawList.forEach((item: any) => {
      if(typeof item === 'string'){
        const parts = item.trim().split(/[\s,]+/).filter(Boolean);
        parts.forEach(p => {
          if(!tokens.includes(p)) tokens.push(p);
        });
      }
    });

    if(tokens.length){
      exEl.hidden = false;
      const isKm = document.documentElement.classList.contains('site-km-mode');
      const labelText = isKm ? 'គំរូវាយ៖' : 'Lesson Examples:';
      const iconSvg = typeof pkIcon === 'function' ? pkIcon('book', 13) : '';
      exEl.innerHTML = `
        <span class="leb-label i18n-t" data-en="Lesson Examples:" data-km="គំរូវាយ៖">${iconSvg} ${labelText}</span>
        <div class="leb-chips"></div>
      `;
      const chipsWrap = exEl.querySelector('.leb-chips');
      if(chipsWrap){
        tokens.slice(0, 10).forEach(ex => {
          const chip = document.createElement('span');
          chip.className = 'leb-chip';
          chip.textContent = ex;
          chipsWrap.appendChild(chip);
        });
      }
    } else {
      exEl.hidden = true;
      exEl.innerHTML = '';
    }
  } else {
    exEl.hidden = true;
    exEl.innerHTML = '';
  }
}

function renderLessonChars(){
  (lessonCharRowEl as any).innerHTML = '';
  const start = Math.max(0, lessonIndex - 2);
  const end = Math.min(lessonChars.length, start + 10);
  for(let i=start;i<end;i++){
    const s = document.createElement('span');
    const ch = lessonChars[i];
    s.className = 'lc-char' + (i < lessonIndex ? ' done' : (i === lessonIndex ? ' current' : '')) + (ch === ' ' ? ' lc-space' : '');
    const keyId = lessonKeyIds && lessonKeyIds[i];
    const fid = (keyId && typeof KEY_FINGER !== 'undefined' && KEY_FINGER[keyId]) ? KEY_FINGER[keyId] : '';
    if(fid && ch !== ' ') s.dataset.finger = fid;
    s.textContent = ch === ' ' ? '␣' : (typeof formatDisplayGlyph === 'function' ? formatDisplayGlyph(ch) : ch);
    (lessonCharRowEl as any).appendChild(s);
  }
  updateLessonKeyHighlight();
}

let highlightedKeyId: any = null;
let highlightedModifierKeyId: any = null;
function updateLessonKeyHighlight(){
  if(highlightedKeyId && keyEls[highlightedKeyId]){
    keyEls[highlightedKeyId].classList.remove('lesson-target');
  }
  if(highlightedModifierKeyId && keyEls[highlightedModifierKeyId]){
    keyEls[highlightedModifierKeyId].classList.remove('modifier-target');
  }
  highlightedKeyId = null;
  highlightedModifierKeyId = null;

  if(!lessonActive || !currentLesson){
    setActiveFinger(null);
    if(typeof updateReiFingerReachGuide === 'function') updateReiFingerReachGuide(null);
    return;
  }
  if(lessonIndex >= lessonChars.length){
    setActiveFinger(null);
    if(typeof updateReiFingerReachGuide === 'function') updateReiFingerReachGuide(null);
    return;
  }
  const id = lessonKeyIds[lessonIndex];
  const layer = lessonLayers[lessonIndex] || currentLesson.layer || 'base';
  if(id && keyEls[id]){
    highlightedKeyId = id;
    keyEls[id].classList.add('lesson-target');
  }
  if(typeof modifierInfoFor === 'function'){
    const mod = modifierInfoFor(id, layer);
    if(mod && mod.targetKey && keyEls[mod.targetKey]){
      highlightedModifierKeyId = mod.targetKey;
      keyEls[mod.targetKey].classList.add('modifier-target');
    }
  }
  setActiveFinger(id, layer);
  if(typeof updateReiFingerReachGuide === 'function'){
    updateReiFingerReachGuide(id, layer, lessonChars ? lessonChars[lessonIndex] : '');
  }
}
window.updateLessonKeyHighlight = updateLessonKeyHighlight;
window.highlightLessonTarget = updateLessonKeyHighlight;

/* ============================================================
   Rei Tutor Pedagogical Aids: Stage Guidance & Finger Reaches
   ============================================================ */
const REI_STAGE_CONFIG = [
  {
    id: 1,
    nameEn: '1. Home Row',
    nameKm: '១. ជួរកណ្តាល',
    titleEn: 'Stage 1 · Home Row Foundation',
    titleKm: 'វគ្គ ១ · គ្រឹះជួរកណ្តាល',
    descEn: 'Anchor left index on F (ថ) and right index on J (ញ). Return fingers to home keys after every stroke without looking down.',
    descKm: 'ដាក់ម្រាមចង្អុលឆ្វេងលើ F (ថ) និងចង្អុលស្តាំលើ J (ញ)។ លើកកដៃបន្តិច ហើយត្រឡប់ម្រាមដៃមកជួរកណ្តាលវិញជានិច្ច។',
    prefixes: ['L00', 'L01'],
    legacyLevels: ['1']
  },
  {
    id: 2,
    nameEn: '2. Top Row',
    nameKm: '២. ជួរលើ',
    titleEn: 'Stage 2 · Top Row Reaches',
    titleKm: 'វគ្គ ២ · ចលនាឈានជួរលើ',
    descEn: 'Reach upward smoothly with natural finger arcs to E, R, T, Y, U, I, O, P without shifting your wrists or resting palms.',
    descKm: 'ឈានម្រាមដៃឡើងជួរលើថ្នមៗតាមរាងកោងធម្មជាតិទៅកាន់ E, R, T, Y, U, I, O, P ដោយមិនកម្រើកកដៃ។',
    prefixes: ['L02', 'L03'],
    legacyLevels: ['2', '3']
  },
  {
    id: 3,
    nameEn: '3. Bottom Row',
    nameKm: '៣. ជួរក្រោម',
    titleEn: 'Stage 3 · Bottom Row Reaches',
    titleKm: 'វគ្គ ៣ · ចលនាឈានជួរក្រោម',
    descEn: 'Curl fingers gently down into Z, X, C, V, B, N, M. Keep shoulders relaxed and maintain a steady, light cadence.',
    descKm: 'កោងម្រាមដៃចុះជួរក្រោមថ្នមៗទៅកាន់ Z, X, C, V, B, N, M។ រក្សាស្មាឱ្យធូរស្រាល និងវាយដោយចង្វាក់ស្មើ។',
    prefixes: ['L04'],
    legacyLevels: ['4']
  },
  {
    id: 4,
    nameEn: '4. Shift Keys',
    nameKm: '៤. Shift',
    titleEn: 'Stage 4 · Shift Key Mastery',
    titleKm: 'វគ្គ ៤ · ក្បួនប្រើគ្រាប់ចុច Shift',
    descEn: 'Opposite Pinky Rule: For right-hand keys, hold Left Shift with left pinky. For left-hand keys, hold Right Shift with right pinky.',
    descKm: 'ក្បួនប្រើ Shift ផ្ទុយដៃ៖ ចុចអក្សរដៃស្តាំ ចុច Shift ឆ្វេង។ ចុចអក្សរដៃឆ្វេង ចុច Shift ស្តាំ។',
    prefixes: ['L06', 'L07'],
    legacyLevels: ['5', '6']
  },
  {
    id: 5,
    nameEn: '5. Subscripts',
    nameKm: '៥. ជើងអក្សរ',
    titleEn: 'Stage 5 · Subscripts & Coeng (ជើងអក្សរ)',
    titleKm: 'វគ្គ ៥ · ជើងអក្សរ និងសញ្ញាពិសេស',
    descEn: 'Subscript Rule: Press the Coeng Key (Space in Standard, J in NiDA) followed by any consonant (e.g. Space + ក = ្ក).',
    descKm: 'រូបមន្តជើងអក្សរ៖ ចុចគ្រាប់ចុចជើង (Space ក្នុង Standard, J ក្នុង NiDA) រួចចុចព្យញ្ជនៈ (ឧ. Space + ក = ្ក)។',
    prefixes: ['L05', 'L08'],
    legacyLevels: ['7', '8']
  },
  {
    id: 6,
    nameEn: '6. Words',
    nameKm: '៦. ពាក្យ',
    titleEn: 'Stage 6 · Word Building Practice',
    titleKm: 'វគ្គ ៦ · ការផ្សំពាក្យពេញលេញ',
    descEn: 'Combine consonants, dependent vowels, and subscripts to form everyday Cambodian words with rhythmic flow.',
    descKm: 'ផ្សំព្យញ្ជនៈ ស្រៈ និងជើងអក្សរ ដើម្បីបង្កើតពាក្យខ្មែរទូទៅដោយចង្វាក់រលូន។',
    prefixes: ['L09', 'L10'],
    legacyLevels: ['9', '10']
  },
  {
    id: 7,
    nameEn: '7. Flow',
    nameKm: '៧. រលូន',
    titleEn: 'Stage 7 · Flow, Speed & Endurance',
    titleKm: 'វគ្គ ៧ · ភាពរលូន និងល្បឿន',
    descEn: 'Type complete sentences, proverbs, and paragraphs without pausing. Prioritize 95%+ precision; velocity follows naturally.',
    descKm: 'ផ្តោតលើភាពសុក្រឹត ៩៥%+ ជាចម្បង ល្បឿននឹងកើនឡើងដោយស្វ័យប្រវត្តិតាមធម្មជាតិ។',
    prefixes: ['L11', 'L12', 'L13', 'L14', 'L15', 'L16'],
    legacyLevels: ['11', '12', '13', '14', '15', '16']
  }
];

let reiActiveStage: number | string = 1;
if(typeof window !== 'undefined'){
  window.REI_STAGE_CONFIG = REI_STAGE_CONFIG;
  window.reiActiveStage = reiActiveStage;
}

function matchReiStageLevel(levelVal: any, stageDef: any){
  const lv = String(levelVal || '');
  if(!stageDef) return false;
  const prefixMatch = (stageDef.prefixes || []).some((p: any) => lv.endsWith('-' + p) || lv.startsWith(p + '-') || lv.includes('-' + p + '-') || lv === p);
  if(prefixMatch) return true;
  const legacyMatch = (stageDef.legacyLevels || []).some((k: any) => lv === k);
  return legacyMatch;
}
if(typeof window !== 'undefined') window.matchReiStageLevel = matchReiStageLevel;

const REI_STAGE_TIPS = {
  1: {
    titleEn: 'Stage 1 · Home Row Foundation',
    titleKm: 'វគ្គ ១ · គ្រឹះជួរកណ្តាល',
    descEn: 'Anchor left index on F (ថ) and right index on J (ញ). Return fingers to home keys after every stroke without looking down.',
    descKm: 'ដាក់ម្រាមចង្អុលឆ្វេងលើ F (ថ) និងចង្អុលស្តាំលើ J (ញ)។ លើកកដៃបន្តិច ហើយត្រឡប់ម្រាមដៃមកជួរកណ្តាលវិញជានិច្ច។'
  },
  2: {
    titleEn: 'Stage 2 · Top Row Reaches',
    titleKm: 'វគ្គ ២ · ចលនាឈានជួរលើ',
    descEn: 'Reach upward smoothly with natural finger arcs to E, R, T, Y, U, I, O, P without shifting your wrists or resting palms.',
    descKm: 'ឈានម្រាមដៃឡើងជួរលើថ្នមៗតាមរាងកោងធម្មជាតិទៅកាន់ E, R, T, Y, U, I, O, P ដោយមិនកម្រើកកដៃ។'
  },
  3: {
    titleEn: 'Stage 3 · Bottom Row Reaches',
    titleKm: 'វគ្គ ៣ · ចលនាឈានជួរក្រោម',
    descEn: 'Curl fingers gently down into Z, X, C, V, B, N, M. Keep shoulders relaxed and maintain a steady, light cadence.',
    descKm: 'កោងម្រាមដៃចុះជួរក្រោមថ្នមៗទៅកាន់ Z, X, C, V, B, N, M។ រក្សាស្មាឱ្យធូរស្រាល និងវាយដោយចង្វាក់ស្មើ។'
  },
  4: {
    titleEn: 'Stage 4 · Shift Key Mastery',
    titleKm: 'វគ្គ ៤ · ក្បួនប្រើគ្រាប់ចុច Shift',
    descEn: 'Opposite Pinky Rule: For right-hand keys, hold Left Shift with left pinky. For left-hand keys, hold Right Shift with right pinky.',
    descKm: 'ក្បួនប្រើ Shift ផ្ទុយដៃ៖ ចុចអក្សរដៃស្តាំ ចុច Shift ឆ្វេង។ ចុចអក្សរដៃឆ្វេង ចុច Shift ស្តាំ។'
  },
  5: {
    titleEn: 'Stage 5 · Subscripts & Coeng (ជើងអក្សរ)',
    titleKm: 'វគ្គ ៥ · ជើងអក្សរ និងសញ្ញាពិសេស',
    descEn: 'Subscript Rule: Press the Coeng Key (Space in Standard, J in NiDA) followed by any consonant (e.g. Space + ក = ្ក).',
    descKm: 'រូបមន្តជើងអក្សរ៖ ចុចគ្រាប់ចុចជើង (Space ក្នុង Standard, J ក្នុង NiDA) រួចចុចព្យញ្ជនៈ (ឧ. Space + ក = ្ក)។'
  },
  6: {
    titleEn: 'Stage 6 · Word Building Practice',
    titleKm: 'វគ្គ ៦ · ការផ្សំពាក្យពេញលេញ',
    descEn: 'Combine consonants, dependent vowels, and subscripts to form everyday Cambodian words with rhythmic flow.',
    descKm: 'ផ្សំព្យញ្ជនៈ ស្រៈ និងជើងអក្សរ ដើម្បីបង្កើតពាក្យខ្មែរទូទៅដោយចង្វាក់រលូន។'
  },
  7: {
    titleEn: 'Stage 7 · Flow, Speed & Endurance',
    titleKm: 'វគ្គ ៧ · ភាពរលូន និងល្បឿន',
    descEn: 'Type complete sentences, proverbs, and paragraphs without pausing. Prioritize 95%+ precision; velocity follows naturally.',
    descKm: 'ផ្តោតលើភាពសុក្រឹត ៩៥%+ ជាចម្បង ល្បឿននឹងកើនឡើងដោយស្វ័យប្រវត្តិតាមធម្មជាតិ។'
  }
};

function updateReiStageTip(stageNum: any){
  if(typeof document === 'undefined') return;
  const banner = document.getElementById('reiStageTipBanner');
  if(!banner) return;
  const isKm = document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('site-km-mode');
  
  if(stageNum === 'all'){
    banner.innerHTML = `
      <div class="rst-header">
        <svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>
        <span class="rst-title">${isKm ? 'មេរៀនទាំងអស់' : 'All Curriculum Lessons'}</span>
      </div>
      <p class="rst-desc">${isKm ? 'មើលមេរៀនទាំងអស់តាមកម្រិតលំដាប់លំដោយ។' : 'Browsing full curriculum across all levels.'}</p>
    `;
    return;
  }

  const sDef = REI_STAGE_CONFIG.find(s => s.id === stageNum) || REI_STAGE_CONFIG[0];
  const title = isKm ? sDef.titleKm : sDef.titleEn;
  const desc = isKm ? sDef.descKm : sDef.descEn;

  const stageLessons = (typeof LESSONS !== 'undefined' ? LESSONS : []).filter((l: any) => matchReiStageLevel(l.level, sDef));
  let completedCount = 0;
  let nextDrill: any = null;

  stageLessons.forEach((l: any) => {
    const best = (typeof getLessonBest === 'function') ? getLessonBest(l.id) : null;
    const isCompleted = best && (best.passed || best.accuracy >= (l.threshold || 85));
    if(isCompleted) {
      completedCount++;
    } else if(!nextDrill && typeof isLessonLocked === 'function' && !isLessonLocked(l.id)) {
      nextDrill = l;
    }
  });

  const total = stageLessons.length;
  const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  const isAllDone = completedCount >= total && total > 0;

  let actionHtml = '';
  if(isAllDone){
    actionHtml = `
      <div class="rst-action-row">
        <span class="rst-done-badge">
          <svg class="pk-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
          <span>${isKm ? 'បានបញ្ចប់វគ្គនេះជោគជ័យ!' : 'Stage Complete!'}</span>
        </span>
        ${stageNum < 7 ? `
        <button type="button" class="rst-advance-btn" data-next-stage="${stageNum + 1}">
          <span>${isKm ? 'បន្តទៅវគ្គ ' + (stageNum + 1) : 'Advance to Stage ' + (stageNum + 1)}</span>
          <svg class="pk-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
        </button>` : ''}
      </div>
    `;
  } else if(nextDrill){
    const safeTitle = (typeof escapeHtml === 'function') ? escapeHtml((nextDrill as any).title) : (nextDrill as any).title;
    actionHtml = `
      <div class="rst-action-row">
        <button type="button" class="rst-quick-start-btn" data-lesson-id="${(nextDrill as any).id}">
          <svg class="pk-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          <span>${isKm ? 'ចាប់ផ្តើម៖ ' : 'Start: '}${safeTitle}</span>
        </button>
      </div>
    `;
  }

  banner.innerHTML = `
    <div class="rst-top">
      <div class="rst-header">
        <svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>
        <span class="rst-title">${title}</span>
      </div>
      <span class="rst-progress-pill">${completedCount}/${total} (${pct}%)</span>
    </div>
    <p class="rst-desc">${desc}</p>
    <div class="rst-progress-track">
      <div class="rst-progress-bar" style="width:${pct}%"></div>
    </div>
    ${actionHtml}
  `;
}


function isReiStageLocked(stageNum: any) {
  if (stageNum === 'all' || stageNum === 1 || stageNum === '1') return false;
  if (typeof allLessonsUnlocked !== 'undefined' && allLessonsUnlocked) return false;
  if (typeof areAll222LessonsUnlocked === 'function' && areAll222LessonsUnlocked()) return false;
  const num = parseInt(stageNum, 10);
  if (isNaN(num) || num <= 1) return false;
  
  const sDef = (typeof REI_STAGE_CONFIG !== 'undefined') ? REI_STAGE_CONFIG.find(s => s.id === num) : null;
  if (!sDef) return false;
  const stageLessons = (typeof LESSONS !== 'undefined' ? LESSONS : []).filter((l: any) => matchReiStageLevel(l.level, sDef));
  if (!stageLessons.length) return false;
  
  // A stage is locked if the very first lesson in this stage is locked by curriculum progression
  if (typeof isLessonLocked === 'function') {
    return isLessonLocked(stageLessons[0].id);
  }
  return false;
}
window.isReiStageLocked = isReiStageLocked;

function updateReiStageBadges(){
  if(typeof document === 'undefined') return;
  const stageBar = document.getElementById('reiStripStagesBar');
  if(!stageBar) return;
  const isKm = document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('site-km-mode');

  stageBar.querySelectorAll('.rei-stage-btn').forEach(btn => {
    const sAttr = (btn as any).dataset.stage;
    if(sAttr === 'all'){
      btn.textContent = isKm ? 'ទាំងអស់' : 'All';
      return;
    }
    const sNum = parseInt(sAttr, 10);
    const sDef = REI_STAGE_CONFIG.find(s => s.id === sNum);
    if(!sDef) return;
    const stageLessons = (typeof LESSONS !== 'undefined' ? LESSONS : []).filter((l: any) => matchReiStageLevel(l.level, sDef));
    if(!stageLessons.length) return;
    let completedCount = 0;
    stageLessons.forEach((l: any) => {
      const best = (typeof getLessonBest === 'function') ? getLessonBest(l.id) : null;
      if(best && (best.passed || best.accuracy >= (l.threshold || 85))) {
        completedCount++;
      }
    });
    const sName = isKm ? sDef.nameKm : sDef.nameEn;
    if(completedCount >= stageLessons.length && stageLessons.length > 0){
      btn.innerHTML = `${sName} <span class="rei-stage-badge check" title="${isKm ? 'បានបញ្ចប់វគ្គនេះ' : 'Stage Completed'}"><svg class="pk-icon" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg></span>`;
    } else if(completedCount > 0){
      btn.innerHTML = `${sName} <span class="rei-stage-badge">${completedCount}/${stageLessons.length}</span>`;
    } else {
      btn.textContent = sName;
    }
  });
}

const FINGER_REACH_INFO: Record<string, any> = {
  lp: { en: 'Left Pinky', km: 'ដៃឆ្វេង · ម្រាមកូន', color: '#ec4899' },
  lr: { en: 'Left Ring Finger', km: 'ដៃឆ្វេង · ម្រាមនាង', color: '#8b5cf6' },
  lm: { en: 'Left Middle Finger', km: 'ដៃឆ្វេង · ម្រាមកណ្ដាល', color: '#3b82f6' },
  li: { en: 'Left Index Finger', km: 'ដៃឆ្វេង · ម្រាមចង្អុល', color: '#10b981' },
  lt: { en: 'Left Thumb', km: 'ដៃឆ្វេង · មេដៃ', color: '#f59e0b' },
  rt: { en: 'Right Thumb', km: 'ដៃស្ដាំ · មេដៃ', color: '#f59e0b' },
  ri: { en: 'Right Index Finger', km: 'ដៃស្ដាំ · ម្រាមចង្អុល', color: '#10b981' },
  rm: { en: 'Right Middle Finger', km: 'ដៃស្ដាំ · ម្រាមកណ្ដាល', color: '#3b82f6' },
  rr: { en: 'Right Ring Finger', km: 'ដៃស្ដាំ · ម្រាមនាង', color: '#8b5cf6' },
  rp: { en: 'Right Pinky', km: 'ដៃស្ដាំ · ម្រាមកូន', color: '#ec4899' }
};

function updateReiFingerReachGuide(keyId: any, layer?: any, char?: any){
  if(typeof document === 'undefined') return;
  const isKm = document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('site-km-mode');
  let hud = document.getElementById('reiFingerReachHud');
  if(!hud){
    const panel = document.getElementById('lessonPanel');
    if(!panel) return;
    hud = document.createElement('div');
    hud.className = 'rei-finger-reach-hud';
    hud.id = 'reiFingerReachHud';
    hud.setAttribute('aria-live', 'polite');
    const charRow = document.getElementById('lessonCharRow');
    if(charRow && charRow.parentNode === panel){
      panel.insertBefore(hud, charRow);
    } else {
      panel.appendChild(hud);
    }
  }

  if(!keyId){
    hud.innerHTML = `
      <span class="rei-reach-dot rest" style="background:#94a3b8;"></span>
      <span class="rei-reach-label">${isKm ? 'ត្រៀមម្រាមដៃលើជួរដើម (F & J)' : 'Home Row Resting (Index anchors on F & J)'}</span>
    `;
    return;
  }

  const fid = (typeof KEY_FINGER !== 'undefined' && KEY_FINGER[keyId]) || 'li';
  const fin = FINGER_REACH_INFO[fid] || { en: 'Index Finger', km: 'ម្រាមចង្អុល', color: '#10b981' };
  const keyLabel = (keyId === 'space') ? 'Space' : keyId.toUpperCase();
  const safeChar = (char && typeof escapeHtml === 'function') ? escapeHtml(char) : (char || '');
  const charDisplay = safeChar ? `<span class="rei-reach-char">${safeChar}</span>` : '';
  const isShift = layer === 'shift';

  let actionText = '';
  if(isShift){
    actionText = isKm ? 'ចុចជាមួយ Shift' : 'Hold Shift + Key';
  } else if(keyId === 'f' || keyId === 'j'){
    actionText = isKm ? 'គ្រាប់ចុចដើម' : 'Home Anchor Key';
  } else if(keyId === 'space'){
    actionText = isKm ? 'ដកឃ្លា / ជើង' : 'Spacebar';
  } else {
    actionText = isKm ? 'ចុចផ្ទាល់' : 'Direct Strike';
  }

  hud.innerHTML = `
    <span class="rei-reach-dot" style="background:${fin.color}; box-shadow: 0 0 8px ${fin.color};"></span>
    <span class="rei-reach-finger" style="color:${fin.color}; font-weight:700;">${isKm ? fin.km : fin.en}</span>
    <span class="rei-reach-arrow" aria-hidden="true">→</span>
    <span class="rei-reach-key-badge">${isShift ? '<span class="rei-reach-shift">Shift +</span> ' : ''}${keyLabel}</span>
    ${charDisplay}
    <span class="rei-reach-action">(${actionText})</span>
  `;
}

if(typeof window !== 'undefined'){
  window.updateReiFingerReachGuide = updateReiFingerReachGuide;
  window.updateReiStageTip = updateReiStageTip;
  window.updateReiStageBadges = updateReiStageBadges;
  window.REI_STAGE_TIPS = REI_STAGE_TIPS;
  window.FINGER_REACH_INFO = FINGER_REACH_INFO;
}


/* ============================================================
   Structured 9-Stage Curriculum Progression Framework
   Maps all 16 Standard, 16 NiDA, and 17 English levels into
   pedagogical learning stages without altering lesson contents.
   ============================================================ */
const LEARNING_STAGES = [
  {
    id: 1,
    titleEn: 'Keyboard Familiarity & Home Row Anchors',
    titleKm: 'ការស្គាល់ក្តារចុច និងគ្រឹះជួរកណ្តាល',
    levelIds: {
      standard: ['standard-L00', 'standard-L01'],
      nida: ['nida-L00', 'nida-L01'],
      english: ['en-L00', 'en-L01']
    },
    descriptionEn: 'Establish tactile anchor habits on F and J, finger reaches, and foundational home row keystrokes.',
    descriptionKm: 'ពង្រឹងទម្លាប់ដាក់ម្រាមដៃលើ F និង J និងគ្រាប់ចុចជួរកណ្តាល។'
  },
  {
    id: 2,
    titleEn: 'Basic Characters & Reach Coordination',
    titleKm: 'តួអក្សរគ្រឹះ និងចលនាឈានដៃ',
    levelIds: {
      standard: ['standard-L02', 'standard-L03', 'standard-L04'],
      nida: ['nida-L02', 'nida-L03', 'nida-L04'],
      english: ['en-L02', 'en-L03', 'en-L04']
    },
    descriptionEn: 'Expand to top-row and bottom-row vowel signs, core consonants, and vertical reach navigation.',
    descriptionKm: 'ពង្រីកទៅកាន់ស្រៈ ព្យញ្ជនៈសំខាន់ៗ និងជួរលើ-ក្រោម។'
  },
  {
    id: 3,
    titleEn: 'Finger & Key Coordination',
    titleKm: 'ការសម្របសម្រួលម្រាមដៃ និងគ្រាប់ចុច',
    levelIds: {
      standard: ['standard-L05'],
      nida: ['nida-L05'],
      english: ['en-L05']
    },
    descriptionEn: 'Subscript trigger foundation, index finger crosses, and balance across both hands.',
    descriptionKm: 'ការចុចសញ្ញាជើង គ្រាប់ចុចឆ្លងកាត់ និងតុល្យភាពដៃទាំងសងខាង។'
  },
  {
    id: 4,
    titleEn: 'Character Combinations & Shift Layers',
    titleKm: 'ការផ្សំតួអក្សរ និងស្រទាប់ Shift',
    levelIds: {
      standard: ['standard-L06', 'standard-L07'],
      nida: ['nida-L06', 'nida-L07'],
      english: ['en-L06', 'en-L07', 'en-L08']
    },
    descriptionEn: 'Master shifted vowels, high-frequency consonants, capitals, and dual-hand shift timing.',
    descriptionKm: 'ស្ទាត់ជំនាញស្រៈ និងព្យញ្ជនៈ Shift ព្រមទាំងការប្រើប្រាស់ដៃទាំងពីរ។'
  },
  {
    id: 5,
    titleEn: 'Words & Short Sequences',
    titleKm: 'ពាក្យ និងឃ្លាខ្លីៗ',
    levelIds: {
      standard: ['standard-L08', 'standard-L09', 'standard-L10'],
      nida: ['nida-L08', 'nida-L09', 'nida-L10'],
      english: ['en-L09', 'en-L10']
    },
    descriptionEn: 'Coeng cluster stacking, diacritics, vocabulary flow, numbers, and symbols.',
    descriptionKm: 'ការតម្រៀបជើងព្យញ្ជនៈ វណ្ណយុត្តិ ពាក្យទូទៅ លេខ និងនិមិត្តសញ្ញា។'
  },
  {
    id: 6,
    titleEn: 'Sentences & Punctuation Flow',
    titleKm: 'ល្បះ និងចង្វាក់វណ្ណយុត្តិ',
    levelIds: {
      standard: ['standard-L11'],
      nida: ['nida-L11'],
      english: ['en-L11']
    },
    descriptionEn: 'Continuous typing of meaningful sentences with natural rhythm and zero-width spaces.',
    descriptionKm: 'ការវាយល្បះពេញលេញប្រកបដោយចង្វាក់ធម្មជាតិ និងសញ្ញាដកឃ្លា។'
  },
  {
    id: 7,
    titleEn: 'Longer Passages & Literature',
    titleKm: 'កថាខណ្ឌ និងអក្សរសិល្ប៍',
    levelIds: {
      standard: ['standard-L12', 'standard-L13'],
      nida: ['nida-L12', 'nida-L13'],
      english: ['en-L12', 'en-L13', 'en-L14']
    },
    descriptionEn: 'Complex cultural prose, epic poetry, classical romance, and full paragraph endurance.',
    descriptionKm: 'អត្ថបទវប្បធម៌ កំណាព្យបុរាណ រឿងទុំទាវ និងកថាខណ្ឌវែងៗ។'
  },
  {
    id: 8,
    titleEn: 'Speed & Accuracy Refinement',
    titleKm: 'ការពង្រឹងល្បឿន និងភាពសុក្រឹត',
    levelIds: {
      standard: ['standard-L14'],
      nida: ['nida-L14'],
      english: ['en-L15']
    },
    descriptionEn: 'Timed precision sprints, Pali-Sanskrit roots, and high-cadence rhythm calibration.',
    descriptionKm: 'ការហ្វឹកហាត់ល្បឿនកំណត់ពេល ពាក្យបាលី-សំស្ក្រឹត និងចង្វាក់រហ័ស។'
  },
  {
    id: 9,
    titleEn: 'Final Proficiency Assessment',
    titleKm: 'ការវាយតម្លៃសមត្ថភាពចុងក្រោយ',
    levelIds: {
      standard: ['standard-L15'],
      nida: ['nida-L15'],
      english: ['en-L16']
    },
    descriptionEn: 'Grandmaster scribe marathon: Constitutional prose, heritage texts, and final certification.',
    descriptionKm: 'ការប្រឡងបញ្ចប់សមត្ថភាព៖ មាត្រារដ្ឋធម្មនុញ្ញ និងអត្ថបទកម្រិតខ្ពស់។'
  }
];

function getCurriculumStages(layoutId: any){
  const l = (layoutId || currentLayoutId || 'standard').toLowerCase();
  return LEARNING_STAGES.filter(stg => Boolean((stg.levelIds as Record<string, any>)[l]));
}

function getStageForLevel(levelId: any, layoutId: any){
  const l = (layoutId || currentLayoutId || 'standard').toLowerCase();
  const stages = getCurriculumStages(l);
  return stages.find(stg => ((stg.levelIds as Record<string, any>)[l] || []).includes(levelId)) || null;
}

function getStageProgress(stageId: any, layoutId: any){
  const l = (layoutId || currentLayoutId || 'standard').toLowerCase();
  const stg = LEARNING_STAGES.find(s => s.id === stageId);
  if(!stg) return { stageId, completed: 0, mastered: 0, total: 0, isComplete: false, percent: 0 };

  const levelIds = (stg.levelIds as Record<string, any>)[l] || [];
  const lessonsList = (typeof LESSON_SETS !== 'undefined' && LESSON_SETS[l]) ||
                      (l === 'nida' ? LESSONS_NIDA : (l === 'english' ? LESSONS_ENGLISH : LESSONS_STANDARD)) || [];

  const stageLessons = lessonsList.filter((les: any) => levelIds.includes(les.level));
  const total = stageLessons.length;
  let completed = 0;
  let mastered = 0;

  stageLessons.forEach((les: any) => {
    const b = getLessonBest(les.id);
    if(b){
      completed++;
      if(b.mastered) mastered++;
    }
  });

  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  const isComplete = total > 0 && completed === total;

  return { stageId, completed, mastered, total, isComplete, percent };
}

function getLearningOverview(layoutId: any){
  const l = (layoutId || currentLayoutId || 'standard').toLowerCase();
  const stages = getCurriculumStages(l);
  const lessonsList = (typeof LESSON_SETS !== 'undefined' && LESSON_SETS[l]) ||
                      (l === 'nida' ? LESSONS_NIDA : (l === 'english' ? LESSONS_ENGLISH : LESSONS_STANDARD)) || [];

  let totalCompleted = 0;
  let totalMastered = 0;
  let currentStage = stages[0];
  let activeLevel = null;
  let recommendedLesson = null;

  for(const stg of stages){
    const sp = getStageProgress(stg.id, l);
    totalCompleted += sp.completed;
    totalMastered += sp.mastered;
    if(!sp.isComplete && !recommendedLesson){
      currentStage = stg;
      for(const lvlId of ((stg.levelIds as Record<string, any>)[l] || [])){
        const lvlLessons = lessonsList.filter((les: any) => les.level === lvlId);
        for(const les of lvlLessons){
          const b = getLessonBest(les.id);
          if(!b || !b.mastered){
            recommendedLesson = les;
            activeLevel = lvlId;
            break;
          }
        }
        if(recommendedLesson) break;
      }
    }
  }

  if(!recommendedLesson && lessonsList.length > 0){
    recommendedLesson = lessonsList[0];
  }

  let strugglingKeys: any[] = [];
  const adaptiveApi = (typeof window !== 'undefined' && window.PK_ADAPTIVE) || (typeof global !== 'undefined' && global.PK_ADAPTIVE);
  if(adaptiveApi && typeof adaptiveApi.evaluateWeaknesses === 'function'){
    const w = adaptiveApi.evaluateWeaknesses(l);
    if(w && w.needsPractice){
      strugglingKeys = w.needsPractice.map((x: any) => ({
        unit: x.unit,
        accuracy: x.accuracy,
        attempts: x.attempts
      }));
    }
  }

  const completedPct = lessonsList.length > 0 ? Math.round((totalCompleted / lessonsList.length) * 100) : 0;
  const masteredPct = lessonsList.length > 0 ? Math.round((totalMastered / lessonsList.length) * 100) : 0;

  return {
    layoutId: l,
    completed: {
      count: totalCompleted,
      masteredCount: totalMastered,
      total: lessonsList.length,
      percent: completedPct,
      masteredPercent: masteredPct
    },
    learningNow: {
      stageId: currentStage ? currentStage.id : 1,
      stageTitleEn: currentStage ? currentStage.titleEn : '',
      stageTitleKm: currentStage ? currentStage.titleKm : '',
      lesson: recommendedLesson,
      levelId: activeLevel || (recommendedLesson ? recommendedLesson.level : '')
    },
    nextRecommended: {
      type: strugglingKeys.length >= 2 ? 'adaptive_review' : 'lesson',
      lessonId: recommendedLesson ? recommendedLesson.id : null,
      lessonTitle: recommendedLesson ? recommendedLesson.title : '',
      reasonEn: strugglingKeys.length >= 2
        ? `Review recommended: ${strugglingKeys.length} characters need accuracy reinforcement in Adaptive Drills.`
        : (recommendedLesson ? `Next lesson in progression: ${recommendedLesson.title}.` : 'Curriculum completed! Try Typing Test Lab.'),
      reasonKm: strugglingKeys.length >= 2
        ? `ការណែនាំ៖ មានតួអក្សរ ${strugglingKeys.length} ដែលត្រូវពង្រឹងសុក្រឹតភាពក្នុងការអនុវត្តបន្ស៊ាំ។`
        : (recommendedLesson ? `មេរៀនបន្ទាប់តាមលំដាប់៖ ${recommendedLesson.title}។` : 'បានបញ្ចប់កម្មវិធីសិក្សា! សាកល្បងបន្ទប់ពិសោធន៍តេស្ត។')
    },
    masteredSkills: {
      count: totalMastered,
      total: lessonsList.length
    },
    struggling: {
      hasStruggles: strugglingKeys.length > 0,
      keys: strugglingKeys
    }
  };
}

function updateLessonProgress(){
  const tw = document.getElementById('lessonTimerWrap');
  const tv = document.getElementById('lessonTimerVal');
  if (lessonHasTimer && tw) {
    tw.style.display = 'inline-flex';
    if (tv) tv.textContent = Math.floor(lessonTimeLeft/60) + ':' + String(lessonTimeLeft%60).padStart(2, '0');
  } else if (tw) {
    tw.style.display = 'none';
  }
  (lessonProgressValEl as any).textContent = String(lessonIndex);
  (lessonTotalValEl as any).textContent = String(lessonChars.length);
  (lessonProgressFillEl as any).style.width = (lessonChars.length > 0 ? (lessonIndex/lessonChars.length*100) : 0) + '%';
  const attempts = lessonIndex + lessonMistakes;
  const accuracy = attempts > 0 ? Math.min(100, Math.max(0, Math.round((lessonIndex/attempts)*100))) : 100;
  (lessonAccValEl as any).textContent = accuracy + '%';
  (lessonMistakesValEl as any).textContent = String(lessonMistakes);

  // Visual grade styling for accuracy pod
  if(lessonAccValEl){
    lessonAccValEl.classList.remove('grade-emerald', 'grade-gold', 'grade-rose');
    if(accuracy >= 98) lessonAccValEl.classList.add('grade-emerald');
    else if(accuracy >= 90) lessonAccValEl.classList.add('grade-gold');
    else lessonAccValEl.classList.add('grade-rose');
  }

  // Real-time tracking & learner feedback updates
  if(typeof PK_TRACKER !== 'undefined' && typeof PK_TRACKER.getLiveLessonMetrics === 'function'){
    const live = PK_TRACKER.getLiveLessonMetrics();
    if(live){
      if(lessonWpmValEl) lessonWpmValEl.textContent = live.wpm || 0;
      if(lessonStreakValEl) lessonStreakValEl.textContent = live.currentStreak || 0;
      if(lessonBackspacesValEl) lessonBackspacesValEl.textContent = live.backspaceCount || 0;

      // Real-time subtle hint (only when repeated evidence exists)
      const hint = (typeof PK_FEEDBACK !== 'undefined' && typeof PK_FEEDBACK.getRealTimeHint === 'function')
        ? PK_FEEDBACK.getRealTimeHint(live)
        : live.liveHint;

      if(lessonLiveHintEl){
        if(hint){
          lessonLiveHintEl.textContent = hint;
          lessonLiveHintEl.hidden = false;
        } else {
          lessonLiveHintEl.hidden = true;
        }
      }
    }
  }

  // Dynamic Flow / Combo Gauge updates
  const flowBanner = document.getElementById('lessonFlowBanner');
  const flowFill = document.getElementById('lessonFlowFill');
  const flowText = document.getElementById('lessonFlowText');
  const flowSub = document.getElementById('lessonFlowSub');
  if(flowBanner && flowFill && flowText){
    const streak = parseInt((lessonStreakValEl ? lessonStreakValEl.textContent : '0') || '0', 10);
    const isKm = document.documentElement.classList.contains('site-km-mode');
    if(streak >= 35){
      flowBanner.setAttribute('data-flow', 'transcendent');
      flowFill.style.width = '100%';
      flowText.textContent = isKm ? `ត្រាស់ដឹង x${streak}` : `TRANSCENDENT x${streak}`;
      if(flowSub) flowSub.textContent = isKm ? 'ភាពស្ទាត់ជំនាញកំពូល! រលូនឥតខ្ចោះ' : 'Sacred mastery achieved! Flawless rhythm.';
    } else if(streak >= 20){
      flowBanner.setAttribute('data-flow', 'gold');
      flowFill.style.width = '85%';
      flowText.textContent = isKm ? `ចូលដល់កម្រិតខ្ពស់ x${streak}` : `IN THE ZONE x${streak}`;
      if(flowSub) flowSub.textContent = isKm ? 'ល្បឿន និងភាពសុក្រឹតអស្ចារ្យ!' : 'Blazing speed & surgical accuracy!';
    } else if(streak >= 10){
      flowBanner.setAttribute('data-flow', 'cyan');
      flowFill.style.width = '60%';
      flowText.textContent = isKm ? `រលូនឥតខ្ចោះ x${streak}` : `FLOWING x${streak}`;
      if(flowSub) flowSub.textContent = isKm ? 'ការចងចាំសាច់ដុំកំពុងដំណើរការ!' : 'Muscle memory unlocked! Keep rhythm.';
    } else if(streak >= 5){
      flowBanner.setAttribute('data-flow', 'bronze');
      flowFill.style.width = '35%';
      flowText.textContent = isKm ? `បន្តបន្ទាប់ x${streak}` : `COMBO x${streak}`;
      if(flowSub) flowSub.textContent = isKm ? 'ចង្វាក់ល្អ! បន្តទៅមុខទៀត' : 'Steady rhythm! Keep the combo alive.';
    } else {
      flowBanner.setAttribute('data-flow', 'ready');
      flowFill.style.width = (attempts > 0 ? '12%' : '0%');
      flowText.textContent = isKm ? 'រួចរាល់សម្រាប់វាយ' : 'READY TO TYPE';
      if(flowSub) flowSub.textContent = isKm ? 'រក្សាចង្វាក់ដើម្បីបង្កើន Flow Multiplier' : 'Maintain rhythm for Flow Multiplier';
    }
  }
}

/* Accepts either a lesson id from LESSONS, or a transient ad-hoc lesson
   definition object (used by "Review Mistakes" — never saved to the
   course list or to localStorage). */
function startLesson(idOrDef: any, allowDirectPractice = false){
  if(document.activeElement && typeof (document.activeElement as any).blur === 'function'){
    (document.activeElement as any).blur();
  }
  if(typeof window !== 'undefined' && window.PK_TUTORIAL && window.PK_TUTORIAL.active){
    const stepKey = window.PK_TUTORIAL.currentStepKey;
    if(stepKey && !stepKey.startsWith('lesson-') && stepKey !== 'waiting-practice'){
      window.PK_TUTORIAL.cleanup();
    }
  }
  if(typeof trialActive !== 'undefined' && trialActive && typeof stopTrial === 'function') stopTrial();
  if(typeof raceReset === 'function') raceReset();
  if(typeof raceMode !== 'undefined' && raceMode && typeof exitRaceMode === 'function') exitRaceMode();
  if(typeof window !== 'undefined' && window.adaptiveActive && typeof PK_ADAPTIVE !== 'undefined' && typeof PK_ADAPTIVE.exitSession === 'function'){
    PK_ADAPTIVE.exitSession(false);
  }
  let def = (typeof idOrDef === 'object') ? idOrDef : LESSONS.find((l: any)=> String(l.id) === String(idOrDef));
  if(!def && !isNaN(parseInt(idOrDef, 10))){
    const numIdx = parseInt(idOrDef, 10) - 1;
    if(numIdx >= 0 && numIdx < LESSONS.length){
      def = LESSONS[numIdx];
    }
  }
  if(!def) return;
  if(!def.isRemedial && !allowDirectPractice && isLessonLocked(def.id)) return;

  if(currentLayoutId && COURSE_LESSON_STATES[currentLayoutId]){
    COURSE_LESSON_STATES[currentLayoutId] = null;
  }
  currentLesson = def;
  if(!def.layoutId) def.layoutId = currentLayoutId;
  remedialActive = !!def.isRemedial;
  isStripExpanded = false; // Make it small when starting a lesson
  if(collapsedLevels && def.level){
    // Keep only the active lesson's level open
    LEVELS.forEach(l => {
      if(String(l.id) !== String(def.level)) collapsedLevels.add(String(l.id));
      else collapsedLevels.delete(String(l.id));
    });
    if(def.isCustom){
      collapsedLevels.delete('crafted');
    }
  }
  const gen = def.generate();
  lessonChars = gen.chars;
  lessonLayers = gen.layers;
  lessonKeyIds = gen.keyIds;
  lessonSections = gen.sections || [];
  lessonIndex = 0;
  lessonMistakes = 0;
  lessonMistakeChars = {};
  lessonAcceptedUnits = [];
  lessonPartialStroke = null;
  lessonStartTime = 0;
  lessonTimerStarted = false;
  if (lessonTimerInterval) {
    clearInterval(lessonTimerInterval);
    lessonTimerInterval = null;
  }
  if (currentLesson && currentLesson.timeLimit) {
    lessonHasTimer = true;
    lessonTimeLeft = currentLesson.timeLimit;
  } else {
    lessonHasTimer = false;
    lessonTimeLeft = 0;
  }
  lessonActive = true;

  if(typeof PK_TRACKER !== 'undefined' && typeof PK_TRACKER.recordLessonStart === 'function'){
    PK_TRACKER.recordLessonStart({
      layout: currentLayoutId,
      lessonId: def.id,
      totalUnits: lessonChars.length,
      lessonChars: lessonChars,
      sections: lessonSections
    });
  }

  lockedLayer = null;
  hoverLayer = null;
  render();

  if(lessonTitleEl) lessonTitleEl.textContent = def.title;
  renderLessonMeta(def);
  if(lessonPanel) lessonPanel.hidden = false;
  const mEl = document.getElementById('manuscript'); if(mEl) mEl.hidden = true;
  if(lessonStrip){
    lessonStrip.hidden = false;
    renderLessonStrip();
  }
  if(typeof clearText === 'function'){ clearText(); } else if(typeof window !== 'undefined' && typeof window.clearText === 'function'){ window.clearText(); }
  renderLessonChars();
  updateLessonProgress();
  const audioBtn = document.getElementById('lessonAudioQuickBtn');
  const mainSound = document.getElementById('soundToggle');
  if(audioBtn && mainSound){
    audioBtn.classList.toggle('active', mainSound.classList.contains('on'));
  }
  saveActiveLessonSession(true);
  scrollToLessonStage();
}

function scrollToLessonStage(){
  const doScroll = ()=>{
    if(!lessonPanel || lessonPanel.hidden || !boardWrap) return;
    if(document.documentElement.classList.contains('focus-mode')) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const currentScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const boardRect = boardWrap.getBoundingClientRect();
    const boardBottom = currentScrollY + boardRect.bottom;
    const panelTop = currentScrollY + lessonPanel.getBoundingClientRect().top;
    const targetY = Math.max(0, Math.max(panelTop - 10, boardBottom - vh + 12));
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };
  requestAnimationFrame(doScroll);
  setTimeout(doScroll, 80);
}
window.scrollToLessonStage = scrollToLessonStage;

function executeLessonExit(){
  if (lessonTimerInterval) {
    clearInterval(lessonTimerInterval);
    lessonTimerInterval = null;
  }
  if(typeof PK_TRACKER !== 'undefined' && typeof PK_TRACKER.recordLessonExit === 'function'){
    PK_TRACKER.recordLessonExit({
      layout: currentLayoutId,
      lessonId: currentLesson ? currentLesson.id : null
    });
  }
  if(currentLayoutId && COURSE_LESSON_STATES[currentLayoutId]){
    COURSE_LESSON_STATES[currentLayoutId] = null;
  }
  clearActiveLessonSession();
  lessonActive = false;
  currentLesson = null;
  remedialActive = false;
  lessonAcceptedUnits = [];
  lessonPartialStroke = null;
  (lessonPanel as any).hidden = true;
  const mElExit = document.getElementById('manuscript'); if(mElExit) mElExit.hidden = false;
  if(lessonStrip) lessonStrip.hidden = false;
  lockedLayer = null;
  render();
  if(highlightedKeyId && keyEls[highlightedKeyId]){
    keyEls[highlightedKeyId].classList.remove('lesson-target');
  }
  highlightedKeyId = null;
  if(highlightedModifierKeyId && keyEls[highlightedModifierKeyId]){
    keyEls[highlightedModifierKeyId].classList.remove('modifier-target');
  }
  highlightedModifierKeyId = null;
  renderLessonStrip();
}

function showIncompleteLesson(){
  document.querySelectorAll('.lesson-complete-overlay').forEach(el => el.remove());
  if(!currentLesson){
    executeLessonExit();
    return;
  }
  const def = currentLesson;
  let incSummary = null;
  if(typeof PK_FEEDBACK !== 'undefined' && typeof PK_TRACKER !== 'undefined'){
    const liveMetrics = PK_TRACKER.getLiveLessonMetrics();
    incSummary = PK_FEEDBACK.analyzeIncompleteLesson(liveMetrics, def, currentLayoutId);
  }
  if(!incSummary || typeof PK_FEEDBACK.buildIncompleteLessonHtml !== 'function'){
    executeLessonExit();
    return;
  }

  const overlay = document.createElement('div');
  overlay.className = 'lesson-complete-overlay';
  overlay.innerHTML = PK_FEEDBACK.buildIncompleteLessonHtml(incSummary, def);
  document.body.appendChild(overlay);

  function cleanup(){
    window.removeEventListener('keydown', keyHandler);
    if(overlay.classList.contains('is-closing')) return;
    overlay.classList.add('is-closing');
    setTimeout(() => overlay.remove(), 220);
  }

  const keyHandler = (e: any)=>{
    if(e.key === 'Escape'){
      e.preventDefault();
      cleanup();
    }
  };
  window.addEventListener('keydown', keyHandler);

  const resumeBtn = overlay.querySelector('.lc-resume');
  if(resumeBtn){
    resumeBtn.addEventListener('click', ()=>{
      cleanup();
      scrollToLessonStage();
    });
  }

  const retryBtn = overlay.querySelector('.lc-retry');
  if(retryBtn){
    retryBtn.addEventListener('click', ()=>{
      cleanup();
      startLesson(remedialActive ? def : def.id);
    });
  }

  const exitConfirmBtn = overlay.querySelector('.lc-exit-confirm');
  if(exitConfirmBtn){
    exitConfirmBtn.addEventListener('click', ()=>{
      cleanup();
      executeLessonExit();
    });
  }
}

function exitLesson(forceImmediate?: any){
  if(forceImmediate === true || !lessonActive || lessonIndex === 0 || lessonIndex >= lessonChars.length){
    executeLessonExit();
    return;
  }
  showIncompleteLesson();
}
window.exitLesson = exitLesson;
window.showIncompleteLesson = showIncompleteLesson;
window.executeLessonExit = executeLessonExit;
window.startLesson = startLesson;
window.suspendLessonForLayoutSwitch = suspendLessonForLayoutSwitch;
window.restoreLessonAfterLayoutSwitch = restoreLessonAfterLayoutSwitch;
window.resetAllCourseLessonStates = resetAllCourseLessonStates;
window.COURSE_LESSON_STATES = COURSE_LESSON_STATES;
window.lessonHandleChar = lessonHandleChar;
window.lessonHandleBackspace = lessonHandleBackspace;
try {
  Object.defineProperty(window, 'lessonActive', { get: () => lessonActive, set: (v) => { lessonActive = v; }, configurable: true });
  Object.defineProperty(window, 'lessonChars', { get: () => lessonChars, set: (v) => { lessonChars = v; }, configurable: true });
  Object.defineProperty(window, 'lessonIndex', { get: () => lessonIndex, set: (v) => { lessonIndex = v; }, configurable: true });
  Object.defineProperty(window, 'lessonKeyIds', { get: () => lessonKeyIds, set: (v) => { lessonKeyIds = v; }, configurable: true });
  Object.defineProperty(window, 'lessonLayers', { get: () => lessonLayers, set: (v) => { lessonLayers = v; }, configurable: true });
  Object.defineProperty(window, 'currentLesson', { get: () => currentLesson, set: (v) => { currentLesson = v; }, configurable: true });
} catch(e){}
(lessonExitBtn as any).addEventListener('click', ()=> exitLesson(false));

const lessonQuickRestartBtn = document.getElementById('lessonQuickRestartBtn');
if(lessonQuickRestartBtn){
  lessonQuickRestartBtn.addEventListener('click', () => {
    if(typeof currentLesson !== 'undefined' && currentLesson){
      startLesson(currentLesson);
      if(typeof showToast === 'function'){
        const iconSvg = typeof pkIcon === 'function' ? pkIcon('reset', 16) : '';
        showToast(iconSvg, 'Drill Restarted', 'Restarted lesson from beginning.');
      }
    }
  });
}

const lessonAudioQuickBtn = document.getElementById('lessonAudioQuickBtn');
if(lessonAudioQuickBtn){
  lessonAudioQuickBtn.addEventListener('click', () => {
    const mainSoundToggle = document.getElementById('soundToggle');
    if(mainSoundToggle){
      mainSoundToggle.click();
      const isSoundOn = mainSoundToggle.classList.contains('on');
      lessonAudioQuickBtn.classList.toggle('active', isSoundOn);
    }
  });
}

/* Adaptive difficulty & mistake tracking:
   Mistakes are tracked in lessonMistakeChars and fed directly into the dedicated,
   context-aware "Review Mistakes" drill upon lesson completion.
   Lesson length is governed by the structured 5-stage curriculum progression. */

function lessonHandleChar(val: any, el: any, stroke: any){
  if(!lessonActive || !val) return;
  if(currentLesson && !remedialActive && isLessonLocked(currentLesson.id)){
    collapsedLevels = null;
    executeLessonExit();
    return;
  }
  if(lessonIndex >= lessonChars.length){
    completeLesson();
    return;
  }
  const expected = lessonChars[lessonIndex];
  if(!expected) return;

  if(!lessonTimerStarted){
    lessonTimerStarted = true;
    lessonStartTime = Date.now();
    if(lessonHasTimer){
      if(lessonTimerInterval) clearInterval(lessonTimerInterval);
      lessonTimerInterval = setInterval(() => {
        if (!lessonActive) return;
        lessonTimeLeft--;
        updateLessonProgress();
        if (lessonTimeLeft <= 0) {
          clearInterval(lessonTimerInterval);
          lessonTimerInterval = null;
          completeLesson();
        }
      }, 1000);
    }
  }

  let isMatch = (typeof compareTypingSequence === 'function')
    ? compareTypingSequence(val, expected)
    : (val === expected);
  let advanceUnits = 1;
  let acceptedVal = val;
  let acceptedExpected = expected;

  // Multi-codepoint NiDA support:
  // 1. Single atomic keystroke matches a 2-unit slice in target text (e.g. user typed atomic ាំ, target has ា + ំ)
  if(!isMatch && (lessonIndex + 1 < lessonChars.length)){
    const nextPair = expected + lessonChars[lessonIndex + 1];
    if(typeof compareTypingSequence === 'function' && compareTypingSequence(val, nextPair)){
      isMatch = true;
      advanceUnits = 2;
      acceptedExpected = nextPair;
    }
  }

  // 2. Sequential typing support for compound vowels:
  // If expected is a 2-codepoint compound vowel (e.g. ាំ) and user typed the first component (ា)
  const compoundPair = (typeof KHMER_COMPOUND_MAP !== 'undefined') ? KHMER_COMPOUND_MAP[expected] : null;
  if(!isMatch && compoundPair && !lessonPartialStroke){
    if(typeof compareTypingSequence === 'function' && compareTypingSequence(val, compoundPair[0])){
      lessonPartialStroke = {
        baseExpected: expected,
        firstVal: val,
        secondExpected: compoundPair[1]
      };
      if(typeof insertText === 'function'){ insertText(val); } else if(typeof window !== 'undefined' && typeof window.insertText === 'function'){ window.insertText(val); }
      recordKeystroke(true);
      if(el){ el.classList.add('correct'); setTimeout(()=> el.classList.remove('correct'), 260); }
      emberBurst(el, null, 4, null);
      runeRing(el);
      // Highlight the second required component
      const secondLoc = (typeof resolveCharLocation === 'function') ? resolveCharLocation(compoundPair[1]) : null;
      if(secondLoc && keyEls[secondLoc.id]){
        if(highlightedKeyId && keyEls[highlightedKeyId]) keyEls[highlightedKeyId].classList.remove('lesson-target');
        highlightedKeyId = secondLoc.id;
        keyEls[secondLoc.id].classList.add('lesson-target');
        if(typeof modifierInfoFor === 'function'){
          const mod = modifierInfoFor(secondLoc.id, secondLoc.layer);
          if(mod && mod.targetKey && keyEls[mod.targetKey]){
            if(highlightedModifierKeyId && keyEls[highlightedModifierKeyId]) keyEls[highlightedModifierKeyId].classList.remove('modifier-target');
            highlightedModifierKeyId = mod.targetKey;
            keyEls[mod.targetKey].classList.add('modifier-target');
          }
        }
        if(typeof setActiveFinger === 'function') setActiveFinger(secondLoc.id, secondLoc.layer);
      }
      return;
    }
  }

  // If completing a partial compound stroke
  if(lessonPartialStroke){
    if(typeof compareTypingSequence === 'function' && compareTypingSequence(val, lessonPartialStroke.secondExpected)){
      isMatch = true;
      acceptedVal = lessonPartialStroke.firstVal + val;
      acceptedExpected = lessonPartialStroke.baseExpected;
      advanceUnits = 1;
      lessonPartialStroke = null;
    } else {
      lessonPartialStroke = null;
      isMatch = false;
    }
  }

  const curSection = lessonSections.find(s => lessonIndex >= s.startIndex && lessonIndex <= s.endIndex);
  const curExId = curSection ? curSection.id : null;

  // Hook real-time tracker
  if(typeof PK_TRACKER !== 'undefined' && typeof PK_TRACKER.recordTypingUnit === 'function'){
    PK_TRACKER.recordTypingUnit({
      layout: currentLayoutId,
      lessonId: currentLesson ? currentLesson.id : null,
      exerciseId: curExId,
      unitIndex: lessonIndex,
      expected: acceptedExpected,
      produced: acceptedVal,
      correct: isMatch,
      strokeKeyId: stroke ? stroke.id : null,
      strokeLayer: stroke ? stroke.layer : null,
      expectedKeyId: lessonKeyIds[lessonIndex],
      expectedLayer: lessonLayers[lessonIndex]
    });
  }

  if(isMatch){
    lessonAcceptedUnits.push({
      index: lessonIndex,
      count: advanceUnits,
      val: acceptedVal,
      expected: acceptedExpected
    });
    if(typeof insertText === 'function'){ insertText(val); } else if(typeof window !== 'undefined' && typeof window.insertText === 'function'){ window.insertText(val); }
    recordKeystroke(true);
    lessonIndex += advanceUnits;
    if(el){ el.classList.add('correct'); setTimeout(()=> el.classList.remove('correct'), 260); }
    emberBurst(el, null, 5, null);
    runeRing(el);
    if(lessonIndex >= lessonChars.length){
      completeLesson();
    } else {
      renderLessonChars();
      updateLessonProgress();
      saveActiveLessonSession();
    }
  } else {
    lessonMistakes++;
    lessonMistakeChars[expected] = (lessonMistakeChars[expected]||0) + 1;
    recordKeystroke(false);
    updateLessonProgress();
    saveActiveLessonSession();
    if(el){ el.classList.add('wrong'); setTimeout(()=> el.classList.remove('wrong'), 300); }
    const cur = (lessonCharRowEl as any).querySelector('.lc-char.current');
    if(cur){ cur.classList.add('shake'); setTimeout(()=> cur.classList.remove('shake'), 300); }
  }
}

function lessonHandleBackspace(){
  if(!lessonActive) return;

  if(lessonPartialStroke){
    if(typeof backspaceText === 'function'){
      backspaceText(lessonPartialStroke.firstVal);
    }
    lessonPartialStroke = null;
    updateLessonProgress();
    renderLessonChars();
    updateLessonKeyHighlight();
    return;
  }

  if(lessonIndex <= 0 || !lessonAcceptedUnits.length) return;

  const lastUnit = lessonAcceptedUnits.pop();
  if(!lastUnit) return;
  const count = lastUnit.count || 1;

  if(typeof PK_TRACKER !== 'undefined' && typeof PK_TRACKER.recordBackspace === 'function'){
    PK_TRACKER.recordBackspace({
      layout: currentLayoutId,
      lessonId: currentLesson ? currentLesson.id : null,
      unitIndex: Math.max(0, lessonIndex - count),
      poppedUnit: lastUnit.expected
    });
  }

  lessonIndex = Math.max(0, lessonIndex - count);

  if(typeof backspaceText === 'function'){
    backspaceText(lastUnit.val);
  }

  if(typeof recordLessonBackspace === 'function'){
    recordLessonBackspace();
  }

  updateLessonProgress();
  renderLessonChars();
  updateLessonKeyHighlight();
  saveActiveLessonSession();
}

function completeLesson(){
  if (lessonTimerInterval) {
    clearInterval(lessonTimerInterval);
    lessonTimerInterval = null;
  }
  if (!currentLesson || !lessonChars || lessonChars.length === 0) return;
  const attempts = lessonChars.length + lessonMistakes;
  if (attempts === 0) return;
  const elapsed = Math.max(0.5, (Date.now() - (lessonStartTime || Date.now())) / 1000);
  const accuracy = attempts > 0 && lessonChars.length > 0 ? Math.min(100, Math.max(0, Math.round((lessonChars.length / attempts) * 100))) : 0;
  const def = currentLesson;
  const id = def.id;
  const mistakeChars = Object.keys(lessonMistakeChars);

  // Compute lessonWpm early so all downstream consumers (custom & curriculum) have access to it
  const rawWpm = (elapsed > 0 && Number.isFinite(elapsed)) ? (lessonChars.length / 5) / (elapsed / 60) : 0;
  const lessonWpm = (Number.isFinite(rawWpm) && rawWpm >= 0) ? Math.min(180, Math.max(0, Math.round(rawWpm))) : 0;
  if(lessonWpm > 0 && typeof savedLessonStats !== 'undefined'){
    savedLessonStats.wpm = lessonWpm;
    if(lessonWpm > (savedLessonStats.bestWpm || 0)){
      savedLessonStats.bestWpm = lessonWpm;
    }
    if(typeof saveLessonStats === 'function') saveLessonStats();
    if(typeof updateLessonStatsUI === 'function') updateLessonStatsUI();
  }

  let isNewBest = false;
  let bestRecord = null;
  if(def.isCustom && typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.recordAttempt === 'function'){
    try {
      const custProg = PK_CUSTOM_LESSONS.recordAttempt(def.id, {
        accuracy: accuracy,
        wpm: lessonWpm,
        timeSec: elapsed,
        mistakes: lessonMistakes
      });
      if(custProg){
        isNewBest = custProg.bestAccuracy === accuracy || custProg.bestWpm === lessonWpm;
      }
    } catch(err){
      console.warn('Failed to record custom lesson attempt:', err);
    }
  } else if(!remedialActive && !def.isCustom){
    const prevBest = getLessonBest(id);
    const mastered = accuracy >= (def.threshold || 85);
    bestRecord = {
      accuracy: prevBest ? Math.max(prevBest.accuracy, accuracy) : accuracy,
      time: (!prevBest || accuracy >= prevBest.accuracy) ? elapsed : prevBest.time,
      attempts: (prevBest ? prevBest.attempts : 0) + 1,
      mastered: (prevBest && prevBest.mastered) || mastered,
    };
    isNewBest = !prevBest || accuracy > prevBest.accuracy || (accuracy === prevBest.accuracy && elapsed < prevBest.time);
    try{ localStorage.setItem(lessonBestKey(id), JSON.stringify(bestRecord)); }catch(e){}
  }

  if(typeof PK_TRACKER !== 'undefined' && typeof PK_TRACKER.recordLessonComplete === 'function'){
    PK_TRACKER.recordLessonComplete({
      layout: currentLayoutId,
      lessonId: id,
      accuracy: accuracy,
      time: elapsed,
      wpm: lessonWpm,
      mistakes: lessonMistakes
    });
  }

  // Phase 7 Persistent Progress Tracking
  if(!def.isCustom && typeof PK_PROGRESS !== 'undefined' && typeof PK_PROGRESS.recordLessonAttempt === 'function'){
    const attemptRes = PK_PROGRESS.recordLessonAttempt({
      layoutId: currentLayoutId,
      lessonId: id,
      levelId: def.level,
      accuracy: accuracy,
      wpm: lessonWpm,
      timeSec: elapsed,
      mistakes: lessonMistakes,
      corrections: (typeof lessonAcceptedUnits !== 'undefined' && lessonAcceptedUnits) ? lessonAcceptedUnits.length : 0,
      units: lessonChars.length,
      threshold: def.threshold || 85,
      sections: lessonSections
    });
    if(attemptRes && attemptRes.isNewBestAccuracy){
      isNewBest = true;
    }
  }

  // Check and award personal milestones via PK_ACHIEVEMENTS
  const achApi = (typeof window !== 'undefined' && window.PK_ACHIEVEMENTS) || (typeof global !== 'undefined' && global.PK_ACHIEVEMENTS);
  if(achApi && typeof achApi.check === 'function'){
    const stg = getStageForLevel(def.level, currentLayoutId);
    let stageComp = false;
    if(stg){
      const sp = getStageProgress(stg.id, currentLayoutId);
      stageComp = sp && sp.isComplete;
    }
    achApi.check({
      type: def.isCustom ? 'custom_lesson_practiced' : 'lesson_completed',
      lessonId: id,
      accuracy: accuracy,
      wpm: lessonWpm,
      stageCompleted: stageComp,
      stageId: stg ? stg.id : null,
      layoutId: currentLayoutId
    });
  }

  // Phase 8 Adaptive Review Session Completion
  if(remedialActive && def && def.beforeStats && typeof PK_REVIEW !== 'undefined' && typeof PK_REVIEW.completeReviewSession === 'function'){
    const revResult = PK_REVIEW.completeReviewSession(currentLayoutId, def, {
      accuracy: accuracy,
      wpm: lessonWpm,
      timeSec: elapsed,
      mistakes: lessonMistakes
    });
    if(revResult && revResult.message && typeof showToast === 'function'){
      showToast(pkIcon('zap', 20), 'Review Complete', revResult.message);
    }
  }

  /* Clean completion without particle burst spam */
  const rect = (boardWrap || document.body).getBoundingClientRect();
  playChime();
  confettiBurst(rect.left + rect.width/2, rect.top + rect.height*0.3, accuracy === 100 ? 34 : 22);

  try {
    localStorage.setItem('khmerTutorialCompleted', '1');
    localStorage.removeItem('khmerTutorialStep');
  } catch(e){}

  clearActiveLessonSession();
  lessonActive = false;
  (lessonPanel as any).hidden = true;
  const mElComplete = document.getElementById('manuscript'); if(mElComplete) mElComplete.hidden = false;
  if(lessonStrip) lessonStrip.hidden = false;
  lockedLayer = null;
  render();
  if(highlightedKeyId && keyEls[highlightedKeyId]){
    keyEls[highlightedKeyId].classList.remove('lesson-target');
  }
  highlightedKeyId = null;
  if(highlightedModifierKeyId && keyEls[highlightedModifierKeyId]){
    keyEls[highlightedModifierKeyId].classList.remove('modifier-target');
  }
  highlightedModifierKeyId = null;
  if(!remedialActive){
    autoAdvanceLevelAccordion(def);
    renderLessonStrip();
    if(accuracy === 100 && typeof achievementOnce === 'function') achievementOnce('perfect-'+id, (typeof pkIcon === 'function' ? pkIcon('diamond', 20) : ''), 'Flawless!', def.title + ' with 100% accuracy');
  } else {
    renderLessonStrip();
  }

  try {
    window.dispatchEvent(new CustomEvent('pkLessonCompleted', { detail: { lesson: def, accuracy, elapsed, isNewBest } }));
  } catch(e){}

  // Trigger Grandmaster Vault 222-completion celebratory fanfare
  if(!def.isBonus && countCompletedBaseLessons() >= 222){
    try {
      if(!localStorage.getItem('khmerVaultCelebrated')){
        localStorage.setItem('khmerVaultCelebrated', '1');
        if(typeof showGrandmasterVaultFanfareModal === 'function'){
          setTimeout(() => showGrandmasterVaultFanfareModal(), 900);
        }
      }
    } catch(e){}
  }

  showLessonComplete(def, accuracy, elapsed, isNewBest, mistakeChars);
}

function showLessonComplete(def: any, accuracy: any, elapsed: any, isNewBest: any, mistakeChars: any){
  document.querySelectorAll('.lesson-complete-overlay').forEach(el => el.remove());
  if(currentLayoutId && COURSE_LESSON_STATES[currentLayoutId]){
    COURSE_LESSON_STATES[currentLayoutId] = null;
  }
  const overlay = document.createElement('div');
  overlay.className = 'lesson-complete-overlay';

  const curIdx = LESSONS.findIndex((l: any) => String(l.id) === String(def.id));
  const nextLesson = (!remedialActive && curIdx >= 0 && curIdx < LESSONS.length - 1) ? LESSONS[curIdx + 1] : null;
  const prevLesson = (!remedialActive && curIdx > 0) ? LESSONS[curIdx - 1] : null;

  let feedbackSummary = null;
  if(typeof PK_FEEDBACK !== 'undefined' && typeof PK_TRACKER !== 'undefined'){
    const liveMetrics = PK_TRACKER.getLiveLessonMetrics();
    feedbackSummary = PK_FEEDBACK.analyzeLesson(liveMetrics, def, currentLayoutId);
  }

  if(feedbackSummary && typeof PK_FEEDBACK.buildPostLessonCardHtml === 'function'){
    overlay.innerHTML = PK_FEEDBACK.buildPostLessonCardHtml(feedbackSummary, def, isNewBest, prevLesson, nextLesson);
  } else {
    const isKm = document.documentElement.classList.contains('site-km-mode');
    const timeStr = elapsed.toFixed(1) + (isKm ? 'វ' : 's');
    const threshold = def.threshold || 85;
    const failed = accuracy < threshold;
    const headingEn = remedialActive ? 'Mistake Drill Complete'
      : failed ? 'Keep Practicing'
      : (isNewBest ? 'New Personal Best!' : 'Lesson Complete');
    const headingKm = remedialActive ? 'បានបញ្ចប់ការហ្វឹកហាត់កំហុស'
      : failed ? 'បន្តការហ្វឹកហាត់'
      : (isNewBest ? 'កំណត់ត្រាល្អបំផុតថ្មី!' : 'បញ្ចប់មេរៀន');
    const badgeIcon = remedialActive ? pkIcon('target', 32)
      : failed ? pkIcon('reset', 32)
      : accuracy === 100 ? pkIcon('diamond', 32)
      : isNewBest ? pkIcon('zap', 32)
      : pkIcon('star', 32);

    const titleEn = def?.title || 'Lesson';
    const titleKm = def?.titleKm || def?.title || 'មេរៀន';

    overlay.innerHTML = `
      <div class="lesson-complete-card">
        <div class="lc-badge-halo"><div class="lc-badge">${badgeIcon}</div></div>
        <h2 class="i18n-t" data-en="${headingEn}" data-km="${headingKm}">${isKm ? headingKm : headingEn}</h2>
        <p class="i18n-t" data-en="${titleEn}" data-km="${titleKm}">${isKm ? titleKm : titleEn}</p>
        <div class="lc-divider"><span>◆</span></div>
        <div class="lc-stat-row">
          <div class="lc-ring-wrap">
            <div class="lc-ring" style="--pct:0"><b>0%</b></div>
            <span class="lc-ring-label i18n-t" data-en="Accuracy" data-km="សុក្រឹតភាព">${isKm ? 'សុក្រឹតភាព' : 'Accuracy'}</span>
          </div>
          <div class="lc-stat"><b class="lc-time">0.0s</b><span class="i18n-t" data-en="Time" data-km="រយៈពេល">${isKm ? 'រយៈពេល' : 'Time'}</span></div>
        </div>
        ${(mistakeChars && mistakeChars.length && !remedialActive) ? `
        <div class="lc-mistakes-preview">
          <span class="lc-mistakes-title i18n-t" data-en="Keys To Practice" data-km="គ្រាប់ចុចត្រូវហ្វឹកហាត់">${isKm ? 'គ្រាប់ចុចត្រូវហ្វឹកហាត់' : 'Keys To Practice'}</span>
          <div class="lc-mistake-chips">
            ${mistakeChars.map((ch: any) => {
              const count = lessonMistakeChars[ch] || 1;
              return `<span class="lc-mistake-chip"><b>${ch}</b><small>${count}×</small></span>`;
            }).join('')}
          </div>
        </div>` : ''}
        ${(typeof renderLessonControlsHtml === 'function')
          ? renderLessonControlsHtml('completed', {
              mistakes: (mistakeChars && mistakeChars.length && !remedialActive) ? mistakeChars.length : 0,
              prevLesson: prevLesson,
              nextLesson: nextLesson,
              isRemedial: remedialActive
            })
          : `
          <div class="lesson-complete-actions">
            ${(mistakeChars && mistakeChars.length && !remedialActive) ? `<button type="button" class="lc-mistakes primary">${pkIcon('target', 14)} <span class="i18n-t" data-en="Review Mistakes" data-km="ពិនិត្យកំហុស">${isKm ? 'ពិនិត្យកំហុស' : 'Review Mistakes'}</span></button>` : ''}
            ${(prevLesson) ? `<button type="button" class="lc-prev">${pkIcon('arrow-left', 14)} <span class="i18n-t" data-en="Previous" data-km="ថយក្រោយ">${isKm ? 'ថយក្រោយ' : 'Previous'}</span></button>` : ''}
            <button type="button" class="lc-retry">${pkIcon('reset', 14)} <span class="i18n-t" data-en="Retry" data-km="ព្យាយាមម្តងទៀត">${isKm ? 'ព្យាយាមម្តងទៀត' : 'Retry'}</span></button>
            ${nextLesson ? `<button type="button" class="lc-next${((!mistakeChars || !mistakeChars.length) ? ' primary' : '')}"><span class="i18n-t" data-en="Next Lesson" data-km="មេរៀនបន្ទាប់">${isKm ? 'មេរៀនបន្ទាប់' : 'Next Lesson'}</span> ${pkIcon('arrow-right', 14)}</button>` : `<button type="button" class="lc-close primary"><span class="i18n-t" data-en="Close" data-km="បិទ">${isKm ? 'បិទ' : 'Close'}</span></button>`}
            ${nextLesson ? `<button type="button" class="lc-close"><span class="i18n-t" data-en="Close" data-km="បិទ">${isKm ? 'បិទ' : 'Close'}</span></button>` : ''}
          </div>`
        }
      </div>`;
  }

  const wasRemedial = remedialActive;
  remedialActive = false;

  document.body.appendChild(overlay);
  if(typeof confettiBurst === 'function'){
    confettiBurst(window.innerWidth / 2, window.innerHeight * 0.38, accuracy === 100 ? 55 : (isNewBest ? 45 : 30));
  }

  /* drifting embers inside the card */
  const emberHost = overlay.querySelector('.lesson-complete-card');
  if(emberHost){
    const emberCount = 10;
    for(let i=0;i<emberCount;i++){
      const p = document.createElement('div');
      p.className = 'lc-particle';
      p.style.left = (6 + Math.random()*88) + '%';
      p.style.animationDuration = (3.2 + Math.random()*2.4) + 's';
      p.style.animationDelay = (Math.random()*4) + 's';
      emberHost.appendChild(p);
    }
  }

  /* count up the accuracy ring + time if fallback ring exists */
  const ringEl = overlay.querySelector('.lc-ring');
  if(ringEl){
    const ringValEl = ringEl.querySelector('b');
    const timeEl = overlay.querySelector('.lc-time');
    const countStart = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const countDuration = 900;
    function stepCount(now: any){
      const t = Math.min(1, (now - countStart) / countDuration);
      const eased = 1 - Math.pow(1 - t, 3);
      const curAcc = Math.round(accuracy * eased);
      (ringEl as any).style.setProperty('--pct', curAcc);
      if(ringValEl) ringValEl.textContent = curAcc + '%';
      if(timeEl) timeEl.textContent = (elapsed * eased).toFixed(1) + 's';
      if(t < 1) requestAnimationFrame(stepCount);
    }
    requestAnimationFrame(stepCount);
  }

  let keyHandler: any = null;
  let autoJumpTimer: any = null;
  let autoJumpInterval: any = null;

  function clearAutoJump(){
    if(autoJumpTimer){ clearTimeout(autoJumpTimer); autoJumpTimer = null; }
    if(autoJumpInterval){ clearInterval(autoJumpInterval); autoJumpInterval = null; }
  }

  function advanceToNext(){
    clearAutoJump();
    if(keyHandler){ window.removeEventListener('keydown', keyHandler); keyHandler = null; }
    overlay.remove();
    if(nextLesson){
      startLesson(nextLesson.id);
    }
  }

  function dismissOverlay(){
    clearAutoJump();
    if(keyHandler){ window.removeEventListener('keydown', keyHandler); keyHandler = null; }
    if(overlay.classList.contains('is-closing')) return;
    overlay.classList.add('is-closing');
    let settled = false;
    const finalize = () => {
      if(settled) return;
      settled = true;
      overlay.remove();
      if(lessonStrip){
        lessonStrip.hidden = false;
        renderLessonStrip();
      }
    };
    overlay.addEventListener('animationend', (e)=>{
      if(e.target === overlay) finalize();
    }, { once: true });
    setTimeout(finalize, 230);
  }

  // Grandmaster Bonus Auto-Jump:
  // If the completed lesson was a bonus lesson, passed threshold, and subsequent bonus lesson exists,
  // display the golden auto-jump banner and smoothly jump directly to that lesson.
  const bonusThreshold = (def && def.threshold) || 85;
  const isBonusPassed = accuracy >= bonusThreshold;
  if(def && def.isBonus && isBonusPassed && nextLesson && nextLesson.isBonus){
    const cardEl = overlay.querySelector('.lesson-complete-card');
    if(cardEl){
      const isKm = document.documentElement.classList.contains('site-km-mode');
      const banner = document.createElement('div');
      banner.className = 'bonus-auto-jump-banner';
      const jumpTitle = isKm ? 'ដោះសោវគ្គពិសេសបន្ទាប់!' : 'Next Bonus Lesson Unlocked!';
      const targetTitle = isKm ? (nextLesson.titleKm || nextLesson.title) : nextLesson.title;
      const jumpDesc = isKm
        ? `កំពុងផ្លាស់ប្តូរទៅ៖ ${targetTitle} ក្នុងរយៈពេល <b class="baj-sec">2</b>វ...`
        : `Auto-jumping to: ${targetTitle} in <b class="baj-sec">2</b>s...`;
      const btnLabel = isKm ? 'ចូលរៀនភ្លាមៗ' : 'Jump Now';

      banner.innerHTML = `
        <div class="baj-icon">
          <svg class="pk-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        </div>
        <div class="baj-content">
          <div class="baj-title">${jumpTitle}</div>
          <div class="baj-desc">${jumpDesc}</div>
        </div>
        <button type="button" class="baj-jump-btn">${btnLabel} ${pkIcon('arrow-right', 13)}</button>
      `;

      const actionsEl = cardEl.querySelector('.lesson-complete-actions');
      if(actionsEl){
        cardEl.insertBefore(banner, actionsEl);
      } else {
        cardEl.appendChild(banner);
      }

      const jumpBtn = banner.querySelector('.baj-jump-btn');
      if(jumpBtn){
        jumpBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          advanceToNext();
        });
      }

      let secLeft = 2;
      const secEl = banner.querySelector('.baj-sec');
      autoJumpInterval = setInterval(() => {
        secLeft--;
        if(secEl) secEl.textContent = String(Math.max(0, secLeft));
        if(secLeft <= 0){
          clearInterval(autoJumpInterval);
          autoJumpInterval = null;
        }
      }, 1000);

      autoJumpTimer = setTimeout(() => {
        advanceToNext();
      }, 2000);
    }
  } else if(def && def.isCustom){
    const cardEl = overlay.querySelector('.lesson-complete-card');
    if(cardEl){
      const isKm = document.documentElement.classList.contains('site-km-mode');
      const actionsEl = cardEl.querySelector('.lesson-complete-actions');
      if(actionsEl){
        actionsEl.innerHTML = `
          <button type="button" class="lc-custom-hub primary">${pkIcon('book', 14)} <span class="i18n-t" data-en="Custom Lessons" data-km="មេរៀនផ្ទាល់ខ្លួន">${isKm ? 'មេរៀនផ្ទាល់ខ្លួន' : 'Custom Lessons'}</span></button>
          <button type="button" class="lc-retry">${pkIcon('reset', 14)} <span class="i18n-t" data-en="Retry" data-km="ព្យាយាមម្តងទៀត">${isKm ? 'ព្យាយាមម្តងទៀត' : 'Retry'}</span></button>
          <button type="button" class="lc-close"><span class="i18n-t" data-en="Close" data-km="បិទ">${isKm ? 'បិទ' : 'Close'}</span></button>
        `;
        const hubBtn = actionsEl.querySelector('.lc-custom-hub');
        if(hubBtn){
          hubBtn.addEventListener('click', () => {
            dismissOverlay();
            if(typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.openHub === 'function'){
              PK_CUSTOM_LESSONS.openHub();
            }
          });
        }
      }
    }
  } else if(def && !def.isCustom && (countCompletedBaseLessons() >= 222 || !nextLesson)){
    const cardEl = overlay.querySelector('.lesson-complete-card');
    if(cardEl && !cardEl.querySelector('.custom-lesson-complete-cta')){
      const isKm = document.documentElement.classList.contains('site-km-mode');
      const cta = document.createElement('div');
      cta.className = 'custom-lesson-complete-cta';
      cta.innerHTML = `
        <div class="cl-cta-icon" aria-hidden="true">
          <svg class="pk-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </div>
        <div class="cl-cta-text">
          <div class="cl-cta-title i18n-t" data-en="Craft Your Own Lessons" data-km="បង្កើតមេរៀនផ្ទាល់ខ្លួនរបស់អ្នក">${isKm ? 'បង្កើតមេរៀនផ្ទាល់ខ្លួនរបស់អ្នក' : 'Craft Your Own Lessons'}</div>
          <div class="cl-cta-desc i18n-t" data-en="Create customized practice drills with your own words or text." data-km="បង្កើតលំហាត់វាយអក្សរផ្ទាល់ខ្លួនដោយប្រើពាក្យ ឬអត្ថបទដែលអ្នកចង់បាន។">${isKm ? 'បង្កើតលំហាត់វាយអក្សរផ្ទាល់ខ្លួនដោយប្រើពាក្យ ឬអត្ថបទដែលអ្នកចង់បាន។' : 'Create customized practice drills with your own words or text.'}</div>
        </div>
        <button type="button" class="cl-cta-btn" id="clCompleteCtaBtn"><span class="i18n-t" data-en="Create Lesson" data-km="បង្កើតមេរៀន">${isKm ? 'បង្កើតមេរៀន' : 'Create Lesson'}</span></button>
      `;
      const actionsEl = cardEl.querySelector('.lesson-complete-actions');
      if(actionsEl) cardEl.insertBefore(cta, actionsEl);
      else cardEl.appendChild(cta);

      const ctaBtn = cta.querySelector('#clCompleteCtaBtn');
      if(ctaBtn){
        ctaBtn.addEventListener('click', () => {
          dismissOverlay();
          if(typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.openEditor === 'function'){
            PK_CUSTOM_LESSONS.openEditor(null);
          }
        });
      }
    }
  } else if(def && def.isBonus && isBonusPassed && (!nextLesson || !nextLesson.isBonus)){
    const cardEl = overlay.querySelector('.lesson-complete-card');
    if(cardEl){
      const isKm = document.documentElement.classList.contains('site-km-mode');
      const banner = document.createElement('div');
      banner.className = 'bonus-auto-jump-banner vault-conquered';
      const grandTitle = isKm ? 'បានបញ្ចប់ឃ្លាំងមេរៀនពិសេសទាំងស្រុង!' : 'Grandmaster Vault Conquered!';
      const grandDesc = isKm
        ? 'អ្នកបានឆ្លងកាត់គ្រប់មេរៀនពិសេសទាំងអស់ក្នុងកម្រិតកំពូលនេះ!'
        : 'You have mastered every single bonus challenge in this layout!';
      banner.innerHTML = `
        <div class="baj-icon">
          <svg class="pk-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>
        </div>
        <div class="baj-content">
          <div class="baj-title">${grandTitle}</div>
          <div class="baj-desc">${grandDesc}</div>
        </div>
      `;
      const actionsEl = cardEl.querySelector('.lesson-complete-actions');
      if(actionsEl){
        cardEl.insertBefore(banner, actionsEl);
      } else {
        cardEl.appendChild(banner);
      }
    }
  }

  keyHandler = (e: any)=>{
    if(e.key === 'Escape'){
      e.preventDefault();
      dismissOverlay();
    } else if(nextLesson && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight')){
      e.preventDefault();
      advanceToNext();
    }
  };
  window.addEventListener('keydown', keyHandler);

  const retryBtn = overlay.querySelector('.lc-retry');
  if(retryBtn){
    retryBtn.addEventListener('click', ()=>{
      dismissOverlay();
      if(def.isCustom && typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.startPractice === 'function'){
        PK_CUSTOM_LESSONS.startPractice(def.id);
      } else {
        startLesson(wasRemedial ? def : def.id);
      }
    });
  }
  const nextBtn = overlay.querySelector('.lc-next');
  if(nextBtn) nextBtn.addEventListener('click', ()=>{ advanceToNext(); });
  const prevBtn = overlay.querySelector('.lc-prev');
  if(prevBtn) prevBtn.addEventListener('click', ()=>{ dismissOverlay(); startLesson(prevLesson.id); });
  const mistakesBtn = overlay.querySelector('.lc-mistakes');
  if(mistakesBtn){
    mistakesBtn.addEventListener('click', ()=>{
      dismissOverlay();
      const rawMistakeList = (mistakeChars && mistakeChars.length) ? mistakeChars : Object.keys(lessonMistakeChars);
      
      const entries = rawMistakeList.map(resolveCharLocation).filter(Boolean);
      if(!entries.length) return;
      
      const isKm = document.documentElement.classList.contains('site-km-mode');
      const mistakeStr = rawMistakeList.join(' ');
      const title = isKm ? `រំលឹកកំហុស — ${def.title}` : `Review Mistakes — ${def.title}`;
      const subtitle = isKm ? `ហ្វឹកហាត់លើគ្រាប់ចុចខុស៖ ${mistakeStr}` : `Targeted practice on missed keys: ${mistakeStr}`;
      
      startLesson({
        id: -1,
        level: def.level,
        type: 'review',
        isRemedial: true,
        title: title,
        subtitle: subtitle,
        layer: entries[0].layer,
        newLayer: entries[0].layer,
        newChars: entries.reduce((acc: any, e: any) => { acc[e.id] = e.ch; return acc; }, {}),
        threshold: 0,
        newIds: entries.map((e: any) => e.id),
        generate: () => materialize(seqReviewMistakes(entries)),
      });
    });
  }
  const closeBtns = overlay.querySelectorAll('.lc-close');
  closeBtns.forEach(btn => btn.addEventListener('click', ()=>{ dismissOverlay(); }));
}

// Immediately hydrate with bundled curriculum data if available
initCurriculumFromBundle();

if(typeof restoreSavedLessonSession === 'function'){
  restoreSavedLessonSession();
}

if(document.readyState !== 'loading'){
  if(!lessonActive) renderLessonStrip();
} else {
  document.addEventListener('DOMContentLoaded', ()=>{
    if(typeof restoreSavedLessonSession === 'function' && !lessonActive){
      restoreSavedLessonSession();
    }
    if(lessonStrip && !lessonActive) renderLessonStrip();
  });
}

/* ---------- ripple burst ---------- */

function applyLessonsData(data: any){
  if(!data) return;
  if(typeof LESSON_SETS !== 'undefined' && LESSON_SETS.standard && LESSON_SETS.standard.length >= 96) return;
  if(data.LEVELS && Array.isArray(data.LEVELS)) LEVELS.length = 0, LEVELS.push(...data.LEVELS);
  if(data.LESSONS_STANDARD) LESSONS_STANDARD.length = 0, LESSONS_STANDARD.push(...data.LESSONS_STANDARD);
  if(data.LESSONS_NIDA) LESSONS_NIDA.length = 0, LESSONS_NIDA.push(...data.LESSONS_NIDA);
  if(data.LESSONS_ENGLISH) LESSONS_ENGLISH.length = 0, LESSONS_ENGLISH.push(...data.LESSONS_ENGLISH);
  if(data.LEVELS && Array.isArray(data.LEVELS)) LEVELS_STANDARD.length = 0, LEVELS_STANDARD.push(...data.LEVELS);
  if(data.LEVELS_NIDA && Array.isArray(data.LEVELS_NIDA)) LEVELS_NIDA.length = 0, LEVELS_NIDA.push(...data.LEVELS_NIDA);
  if(data.LEVELS_ENGLISH && Array.isArray(data.LEVELS_ENGLISH)) LEVELS_ENGLISH.length = 0, LEVELS_ENGLISH.push(...data.LEVELS_ENGLISH);
  if(data.LESSONS_STANDARD && Array.isArray(data.LESSONS_STANDARD)) LESSONS_STANDARD.length = 0, LESSONS_STANDARD.push(...data.LESSONS_STANDARD);
  if(data.LESSONS_NIDA && Array.isArray(data.LESSONS_NIDA)) LESSONS_NIDA.length = 0, LESSONS_NIDA.push(...data.LESSONS_NIDA);
  if(data.LESSONS_ENGLISH && Array.isArray(data.LESSONS_ENGLISH)) LESSONS_ENGLISH.length = 0, LESSONS_ENGLISH.push(...data.LESSONS_ENGLISH);
  if(typeof LEVEL_SETS !== 'undefined') window.LEVELS = LEVELS = LEVEL_SETS[currentLayoutId] || LEVELS_STANDARD;
  if(typeof LESSON_SETS !== 'undefined') window.LESSONS = LESSONS = LESSON_SETS[currentLayoutId] || LESSONS_STANDARD;
  if(typeof renderLessonStrip === "function") renderLessonStrip();
  if(typeof updateMasteryStat === "function") updateMasteryStat();
}

/* ==========================================================================
   222 MASTER LESSONS & ALPHABET COVERAGE HUB CONTROLLER
   ========================================================================== */

(function initLearnMoreHubModule(){
  const KHMER_CONSONANTS = ['ក','ខ','គ','ឃ','ង','ច','ឆ','ជ','ឈ','ញ','ដ','ឋ','ឌ','ឍ','ណ','ត','ថ','ទ','ធ','ន','ប','ផ','ព','ភ','ម','យ','រ','ល','វ','ស','ហ','ឡ','អ'];
  const KHMER_DEP_VOWELS = ['ា','ិ','ី','ឹ','ឺ','ុ','ូ','ួ','ើ','ឿ','ៀ','េ','ែ','ៃ','ោ','ៅ','ុំ','ំ','ះ','ុះ','េះ','ោះ'];
  const KHMER_INDEP_VOWELS = ['ឥ','ឦ','ឧ','ឩ','ឪ','ឫ','ឬ','ឭ','ឮ','ឯ','ឰ','ឱ','ឳ','ឲ'];
  const KHMER_DIACRITICS = ['់','៉','៊','៍','័','៏','៌','៎','ៗ','៖','។','៕','៛'];
  const KHMER_NUMBERS = ['០','១','២','៣','៤','៥','៦','៧','៨','៩'];
  const EN_LOWER = 'abcdefghijklmnopqrstuvwxyz'.split('');
  const EN_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const EN_DIGITS = '0123456789'.split('');

  let hubActiveTrack = 'standard';
  let hubAlphaScope = 'all';
  let selectedInspectorChar: any = null;
  let hubInitialized = false;

  function getHubModal() {
    return document.getElementById('learnMoreHubModal');
  }

  function getCharLessonsMap(preferredLayout: any) {
    const map = new Map();
    const cData = (typeof window !== 'undefined' && window.CURRICULUM_DATA)
      ? window.CURRICULUM_DATA
      : (typeof global !== 'undefined' && global.CURRICULUM_DATA)
      ? global.CURRICULUM_DATA
      : null;

    const tracks = (preferredLayout === 'nida')
      ? ['nida', 'standard', 'english']
      : (preferredLayout === 'english')
      ? ['english', 'standard', 'nida']
      : ['standard', 'nida', 'english'];

    tracks.forEach(track => {
      if (cData && cData[track] && Array.isArray(cData[track].lessons)) {
        cData[track].lessons.forEach((l: any) => {
          if (l.newKeys && Array.isArray(l.newKeys)) {
            l.newKeys.forEach((k: any) => {
              if (k && k.char && !map.has(k.char)) {
                map.set(k.char, { lessonId: l.id, title: l.title, titleKm: l.titleKm || l.title, layoutId: track });
              }
            });
          }
        });
      }
      const runtimeList = (typeof LESSON_SETS !== 'undefined' && LESSON_SETS[track])
        ? LESSON_SETS[track]
        : (track === 'standard' ? LESSONS_STANDARD : track === 'nida' ? LESSONS_NIDA : LESSONS_ENGLISH);
      if (Array.isArray(runtimeList)) {
        runtimeList.forEach(l => {
          if (l.newKeys && Array.isArray(l.newKeys)) {
            l.newKeys.forEach((k: any) => {
              if (k && k.char && !map.has(k.char)) {
                map.set(k.char, { lessonId: l.id, title: l.title, titleKm: l.titleKm || l.title, layoutId: track });
              }
            });
          }
        });
      }
    });

    return map;
  }

  function findLessonForChar(ch: any, layoutHint: any) {
    const prefLayout = layoutHint || (typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'standard');
    const map = getCharLessonsMap(prefLayout);
    if(map.has(ch)) return map.get(ch);
    // English uppercase letters fallback to Shift / capital lesson
    if(/^[A-Z]$/.test(ch)) {
      return { lessonId: 'en-L08-01', title: `Shift Key & Capitals (${ch})`, titleKm: `គ្រាប់ចុច Shift និងអក្សរធំ (${ch})`, layoutId: 'english' };
    }
    if(/^[a-z0-9]$/i.test(ch)) {
      return { lessonId: 'en-L01-01', title: 'Home Row Index Anchors (F & J)', titleKm: 'គ្រាប់ចុចយុថ្កា (F & J)', layoutId: 'english' };
    }
    return { lessonId: 'standard-L00-02', title: 'Right Middle Anchor ក (K)', titleKm: 'ក (K)', layoutId: 'standard' };
  }

  function getUnicodeCodePoint(ch: any) {
    if(!ch) return '';
    return 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
  }

  function inspectChar(ch: any, category: any, layoutHint: any) {
    selectedInspectorChar = ch;
    const inspectorEl = document.getElementById('lmAlphaInspector');
    if(!inspectorEl) return;
    inspectorEl.hidden = false;

    const glyphEl = document.getElementById('lmAiGlyph');
    const nameEl = document.getElementById('lmAiName');
    const codeEl = document.getElementById('lmAiCode');
    const catEl = document.getElementById('lmAiCategory');
    const lessonEl = document.getElementById('lmAiLessonName');
    const launchBtn = document.getElementById('lmAiLaunchBtn');

    if(glyphEl) glyphEl.textContent = ch;
    if(codeEl) codeEl.textContent = getUnicodeCodePoint(ch);
    if(catEl) catEl.textContent = category || 'Khmer Letter';

    const lessonInfo = findLessonForChar(ch, layoutHint);
    const isKm = document.documentElement.classList.contains('site-km-mode');
    const displayTitle = (isKm && lessonInfo.titleKm) ? lessonInfo.titleKm : lessonInfo.title;

    if(nameEl) {
      nameEl.textContent = `${category || 'Character'}: ${ch}`;
    }
    if(lessonEl) {
      lessonEl.textContent = `${lessonInfo.lessonId} (${displayTitle})`;
    }

    if(launchBtn) {
      launchBtn.onclick = function() {
        window.launchMasterLesson(lessonInfo.lessonId, lessonInfo.layoutId || layoutHint || 'standard');
      };
    }

    // Highlight selected tile
    document.querySelectorAll('.lm-char-tile').forEach(t => {
      t.classList.toggle('active', t.getAttribute('data-char') === ch);
    });
  }

  function renderAlphabetMatrix(scope?: any) {
    const container = document.getElementById('lmAlphaGrids');
    if(!container) return;
    scope = scope || hubAlphaScope || 'all';
    container.innerHTML = '';

    const isKm = document.documentElement.classList.contains('site-km-mode');

    const sections: any[] = [];
    if(scope === 'all' || scope === 'khmer'){
      sections.push(
        { title: isKm ? 'ព្យញ្ជនៈ ៣៣ តួ (Consonants)' : '33 Khmer Consonants (ព្យញ្ជនៈ)', badge: '33/33 Included · 100%', chars: KHMER_CONSONANTS, cat: 'Consonant', layout: 'standard' },
        { title: isKm ? 'ស្រៈនិស្ស័យ ២២ តួ (Dependent Vowels)' : '22 Dependent Vowels (ស្រៈនិស្ស័យ)', badge: '22/22 Included · 100%', chars: KHMER_DEP_VOWELS, cat: 'Dependent Vowel', layout: 'standard' },
        { title: isKm ? 'ស្រៈពេញតួ ១៤ តួ (Independent Vowels)' : '14 Independent Vowels (ស្រៈពេញតួ)', badge: '14/14 Included · 100%', chars: KHMER_INDEP_VOWELS, cat: 'Independent Vowel', layout: 'nida' },
        { title: isKm ? 'វណ្ណយុត្តិ និងសញ្ញា (Diacritics & Punctuation)' : 'Diacritics & Punctuation (វណ្ណយុត្តិ)', badge: '13/13 Included · 100%', chars: KHMER_DIACRITICS, cat: 'Diacritic', layout: 'standard' },
        { title: isKm ? 'លេខខ្មែរ ០-៩ (Khmer Numerals)' : 'Khmer Numerals ០-៩ (លេខខ្មែរ)', badge: '10/10 Included · 100%', chars: KHMER_NUMBERS, cat: 'Khmer Numeral', layout: 'standard' }
      );
    }
    if(scope === 'all' || scope === 'english'){
      sections.push(
        { title: isKm ? 'អក្សរឡាតាំងតូច a-z (English Lowercase)' : 'English Lowercase (a-z)', badge: '26/26 Included · 100%', chars: EN_LOWER, cat: 'English Lowercase', layout: 'english' },
        { title: isKm ? 'អក្សរឡាតាំងធំ A-Z (English Uppercase)' : 'English Uppercase (A-Z)', badge: '26/26 Included · 100%', chars: EN_UPPER, cat: 'English Uppercase', layout: 'english' },
        { title: isKm ? 'លេខសកល 0-9 (English Digits)' : 'English Digits (0-9)', badge: '10/10 Included · 100%', chars: EN_DIGITS, cat: 'English Digit', layout: 'english' }
      );
    }

    sections.forEach(sec => {
      const secEl = document.createElement('section');
      secEl.className = 'lm-alpha-section';
      secEl.innerHTML = `
        <div class="lm-alpha-sec-header">
          <span class="lm-alpha-sec-title">${sec.title}</span>
          <span class="lm-alpha-sec-badge">${sec.badge}</span>
        </div>
        <div class="lm-char-grid"></div>
      `;
      const grid = secEl.querySelector('.lm-char-grid');
      sec.chars.forEach((ch: any) => {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'lm-char-tile';
        tile.setAttribute('data-char', ch);
        tile.setAttribute('title', `${ch} (${getUnicodeCodePoint(ch)}) — Click to inspect`);
        tile.innerHTML = `<span>${ch}</span><span class="lm-char-dot" aria-hidden="true"></span>`;
        tile.onclick = () => inspectChar(ch, sec.cat, sec.layout);
        (grid as any).appendChild(tile);
      });
      container.appendChild(secEl);
    });

    // Auto-inspect first consonant if none selected
    if(!selectedInspectorChar && KHMER_CONSONANTS.length > 0){
      inspectChar(KHMER_CONSONANTS[0], 'Consonant', 'standard');
    }
  }

  function renderHubLessons(track?: any, query?: any) {
    const container = document.getElementById('lmBrowseLessonsContainer');
    if(!container) return;
    track = track || hubActiveTrack || 'standard';
    query = (query || '').toLowerCase().trim();

    let lessonsList = LESSONS_STANDARD;
    if(track === 'nida') lessonsList = LESSONS_NIDA;
    if(track === 'english') lessonsList = LESSONS_ENGLISH;

    if(!lessonsList || !Array.isArray(lessonsList) || lessonsList.length === 0){
      container.innerHTML = '<div style="padding:20px;text-align:center;color:#94a3b8;">Loading curriculum data...</div>';
      return;
    }

    const filtered = lessonsList.filter(l => {
      if(!query) return true;
      const t = (l.title || '').toLowerCase();
      const tKm = (l.titleKm || '').toLowerCase();
      const id = (l.id || '').toLowerCase();
      const keys = (l.newKeys || []).map((k: any) => k.char || '').join('').toLowerCase();
      return t.includes(query) || tKm.includes(query) || id.includes(query) || keys.includes(query);
    });

    if(filtered.length === 0){
      container.innerHTML = '<div style="padding:24px;text-align:center;color:#94a3b8;">No matching lessons found for your query.</div>';
      return;
    }

    const isKm = document.documentElement.classList.contains('site-km-mode');
    container.innerHTML = '';

    filtered.forEach(l => {
      const card = document.createElement('article');
      card.className = 'lm-lesson-item';
      const titleDisplay = (isKm && l.titleKm) ? l.titleKm : l.title;
      const keysHtml = (l.newKeys && l.newKeys.length > 0)
        ? l.newKeys.slice(0, 6).map((k: any) => `<span class="lm-li-key-badge">${k.char || k.keyId}</span>`).join('')
        : `<span style="font-size:0.68rem;color:#94a3b8;">Practice drill</span>`;

      card.innerHTML = `
        <div class="lm-li-top">
          <span class="lm-li-code">${l.id}</span>
          <span class="lm-li-units">${l.level ? 'Level ' + l.level : ''} · ${(l.type || 'drill').toUpperCase()}</span>
        </div>
        <div class="lm-li-title">${titleDisplay}</div>
        <div class="lm-li-keys">${keysHtml}</div>
        <button type="button" class="lm-li-launch-btn">
          <svg class="pk-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          <span class="i18n-t" data-en="Start Lesson" data-km="ចូលរៀន">Start Lesson</span>
        </button>
      `;

      (card.querySelector('.lm-li-launch-btn') as any).onclick = function() {
        window.launchMasterLesson(l.id, track);
      };

      container.appendChild(card);
    });
  }

  function setupHubEvents() {
    if(hubInitialized) return;
    hubInitialized = true;

    const modal = getHubModal();
    const tabCustom = document.getElementById('lmTabBtn-custom');
    if(tabCustom){
      tabCustom.onclick = function() {
        closeLearnMoreHub();
        if(typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.openHub === 'function'){
          PK_CUSTOM_LESSONS.openHub();
        }
      };
    }
    const closeBtn = document.getElementById('learnMoreHubCloseBtn');
    const doneBtn = document.getElementById('learnMoreHubDoneBtn');
    const topBtn = document.getElementById('topLearnMoreBtn');

    if(closeBtn) closeBtn.onclick = closeLearnMoreHub;
    if(doneBtn) doneBtn.onclick = closeLearnMoreHub;
    if(topBtn) topBtn.onclick = () => openLearnMoreHub('alphabet');

    if(modal) {
      modal.onclick = (e) => {
        if(e.target === modal) closeLearnMoreHub();
      };
      modal.addEventListener('keydown', (e) => {
        if(e.key === 'Escape') closeLearnMoreHub();
      });
    }

    // Tab buttons
    const tabAlphabet = document.getElementById('lmTabBtn-alphabet');
    const tabLessons = document.getElementById('lmTabBtn-lessons');
    const tabMaster = document.getElementById('lmTabBtn-master');
    const tabVault = document.getElementById('lmTabBtn-vault');

    const panelAlphabet = document.getElementById('lmPanel-alphabet');
    const panelLessons = document.getElementById('lmPanel-lessons');
    const panelMaster = document.getElementById('lmPanel-master');
    const panelVault = document.getElementById('lmPanel-vault');

    function switchTab(tabId: any) {
      const tabs = [tabAlphabet, tabLessons, tabMaster, tabVault];
      const panels = [panelAlphabet, panelLessons, panelMaster, panelVault];

      tabs.forEach(t => { if(t) t.classList.remove('active'), t.setAttribute('aria-selected', 'false'); });
      panels.forEach(p => { if(p) p.classList.remove('active'), p.hidden = true; });

      if(tabId === 'alphabet') {
        if(tabAlphabet) tabAlphabet.classList.add('active'), tabAlphabet.setAttribute('aria-selected', 'true');
        if(panelAlphabet) panelAlphabet.classList.add('active'), panelAlphabet.hidden = false;
        renderAlphabetMatrix();
      } else if(tabId === 'lessons') {
        if(tabLessons) tabLessons.classList.add('active'), tabLessons.setAttribute('aria-selected', 'true');
        if(panelLessons) panelLessons.classList.add('active'), panelLessons.hidden = false;
        renderHubLessons();
      } else if(tabId === 'master') {
        if(tabMaster) tabMaster.classList.add('active'), tabMaster.setAttribute('aria-selected', 'true');
        if(panelMaster) panelMaster.classList.add('active'), panelMaster.hidden = false;
      } else if(tabId === 'vault') {
        if(tabVault) tabVault.classList.add('active'), tabVault.setAttribute('aria-selected', 'true');
        if(panelVault) panelVault.classList.add('active'), panelVault.hidden = false;
        renderHubVault();
      }
    }

    if(tabAlphabet) tabAlphabet.onclick = () => switchTab('alphabet');
    if(tabLessons) tabLessons.onclick = () => switchTab('lessons');
    if(tabMaster) tabMaster.onclick = () => switchTab('master');
    if(tabVault) tabVault.onclick = () => switchTab('vault');

    // Layout pills in alphabet matrix
    const alphaPillGroup = document.getElementById('lmAlphaLayoutSelector');
    if(alphaPillGroup) {
      alphaPillGroup.addEventListener('click', (e) => {
        const btn = (e.target as any).closest('.lm-alpha-pill-btn');
        if(!btn) return;
        alphaPillGroup.querySelectorAll('.lm-alpha-pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        hubAlphaScope = btn.getAttribute('data-alpha-layout') || 'all';
        renderAlphabetMatrix(hubAlphaScope);
      });
    }

    // Track pills in Browse Lessons
    const browsePillGroup = document.getElementById('lmBrowseTrackPills');
    if(browsePillGroup) {
      browsePillGroup.addEventListener('click', (e) => {
        const btn = (e.target as any).closest('.lm-track-pill');
        if(!btn) return;
        browsePillGroup.querySelectorAll('.lm-track-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        hubActiveTrack = btn.getAttribute('data-track') || 'standard';
        const searchInput = document.getElementById('lmHubLessonSearch');
        renderHubLessons(hubActiveTrack, searchInput ? (searchInput as any).value : '');
      });
    }

    // Live search input in Browse Lessons
    const searchInput = document.getElementById('lmHubLessonSearch');
    if(searchInput) {
      let debounceTimer: any = null;
      searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          renderHubLessons(hubActiveTrack, (searchInput as any).value);
        }, 150);
      });
    }
  }

  function renderHubVault() {
    const progressCard = document.getElementById('lmVaultProgressCard');
    const tiersGrid = document.getElementById('lmVaultTiersGrid');
    if (!progressCard || !tiersGrid) return;

    const completed = countCompletedBaseLessons();
    const isUnlocked = areAll222LessonsUnlocked();
    const isPreview = (function(){
      try { return localStorage.getItem('khmerUnlock222Vault') === '1'; }catch(e){ return false; }
    })();
    const isKm = document.documentElement.classList.contains('site-km-mode');
    const pct = Math.min(100, Math.round((completed / 222) * 100));

    progressCard.innerHTML = `
      <div class="lm-vp-top">
        <div class="lm-vp-status ${isUnlocked ? 'unlocked' : 'locked'}">
          <svg class="pk-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${isUnlocked ? '<polyline points="20 6 9 17 4 12"/>' : '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'}</svg>
          <span>${isUnlocked ? (isPreview ? (isKm ? 'បានបើកការមើលសាកល្បង' : 'PREVIEW MODE ACTIVE // ALL DRILLS UNLOCKED') : (isKm ? 'បានដោះសោស្ថាពរ' : 'GRANDMASTER VAULT UNLOCKED')) : (isKm ? 'ជាប់សោ // តម្រូវឱ្យចប់ ២២២ មេរៀនមូលដ្ឋាន' : 'LOCKED // 222 BASE LESSONS PREREQUISITE')}</span>
        </div>
        <div class="lm-vp-count">
          <span class="lm-vp-num">${completed}</span><span class="lm-vp-max"> / 222</span>
          <span class="lm-vp-lbl">${isKm ? 'មេរៀនមូលដ្ឋាន' : 'Core Lessons Completed'}</span>
        </div>
      </div>
      <div class="lm-vp-meter-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="lm-vp-meter-fill ${isUnlocked ? 'complete' : ''}" style="width: ${pct}%;"></div>
      </div>
      <div class="lm-vp-footer">
        <div class="lm-vp-hint ${isUnlocked ? 'unlocked' : ''}">
          ${isUnlocked
            ? `<svg class="pk-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg> <span>${isKm ? 'ដំណាក់កាលទាំង ៣ ត្រូវបានបើកដំណើរការ។ មេរៀននីមួយៗដោះសោបន្តបន្ទាប់គ្នា!' : 'All 3 Grandmaster tiers active. Lessons unlock sequentially as you conquer each drill!'}</span>`
            : `<span>${isKm ? `នៅសល់ ${Math.max(0, 222 - completed)} មេរៀនទៀតដើម្បីដោះសោ ឬបើកការមើលសាកល្បងភ្លាមៗ៖` : `${Math.max(0, 222 - completed)} lessons remaining to unlock naturally, or test immediately via Preview:`}</span>`}
        </div>
        <button type="button" class="lm-vp-preview-toggle-btn" id="lmVaultPreviewToggleBtn">
          <svg class="pk-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          <span>${isPreview ? (isKm ? 'បិទការមើលសាកល្បង' : 'Disable Preview Mode') : (isKm ? 'បើកការមើលសាកល្បង' : 'Preview Grandmaster Vault')}</span>
        </button>
      </div>
    `;

    const toggleBtn = progressCard.querySelector('#lmVaultPreviewToggleBtn');
    if (toggleBtn) {
      (toggleBtn as any).onclick = function() {
        const nextState = !isPreview;
        try { localStorage.setItem('khmerUnlock222Vault', nextState ? '1' : '0'); } catch(e){}
        const settingsSwitch = document.getElementById('previewBonusVaultToggle');
        if (settingsSwitch && typeof setSwitchUI === 'function') setSwitchUI(settingsSwitch, nextState);
        if (typeof renderLessonStrip === 'function') renderLessonStrip();
        renderHubVault();
        if (typeof showToast === 'function') {
          showToast(pkIcon('trophy', 18), nextState ? 'Grandmaster Vault Preview Active' : 'Prerequisite Restored', nextState ? 'All 54 bonus drills unlocked for preview & testing.' : 'Bonus drills require completing all 222 base lessons.');
        }
      };
    }

    const tiers = [
      {
        tierNum: 1,
        titleEn: 'Tier 1: Speed Acceleration & Pro Stamina',
        titleKm: 'ដំណាក់កាលទី ១៖ ល្បឿនលឿន & ការស៊ូទ្រាំកម្រិតខ្ពស់',
        descEn: 'High-cadence rhythmic bursts and stamina endurance drills across 18 specialized lessons (Levels 13/14).',
        descKm: 'លំហាត់បង្កើនចង្វាក់វាយល្បឿនលឿន និងការស៊ូទ្រាំសាច់ដុំម្រាមដៃក្នុង ១៨ មេរៀន (កម្រិត ១៣/១៤)។',
        tracks: [
          { trackId: 'standard', name: 'Khmer Standard', levelId: 'standard-L13' },
          { trackId: 'nida', name: 'Khmer NiDA', levelId: 'nida-L13' },
          { trackId: 'english', name: 'English QWERTY', levelId: 'en-L14' }
        ]
      },
      {
        tierNum: 2,
        titleEn: 'Tier 2: Royal Court Chronicles, Epics & Classical Poetry',
        titleKm: 'ដំណាក់កាលទី ២៖ រាជពង្សាវតារ អក្សរសិល្ប៍បុរាណ & កាព្យ',
        descEn: 'Master intricate Cambodian royal vocabulary, Reamker classical epics, and poetic meter across 18 lessons (Levels 14/15).',
        descKm: 'ហាត់វាយពាក្យរាជសព្ទ វណ្ណកម្មរឿងរាមកេរ្តិ៍ និងកម្រងកាព្យបុរាណក្នុង ១៨ មេរៀន (កម្រិត ១៤/១៥)។',
        tracks: [
          { trackId: 'standard', name: 'Khmer Standard', levelId: 'standard-L14' },
          { trackId: 'nida', name: 'Khmer NiDA', levelId: 'nida-L14' },
          { trackId: 'english', name: 'English QWERTY', levelId: 'en-L15' }
        ]
      },
      {
        tierNum: 3,
        titleEn: 'Tier 3: Diplomatic Treaties, Constitutional Law & Philosophy',
        titleKm: 'ដំណាក់កាលទី ៣៖ សន្ធិសញ្ញាការទូត ច្បាប់រដ្ឋធម្មនុញ្ញ & ទស្សនវិជ្ជា',
        descEn: 'The ultimate professional typing challenge: formal legal statutes, national constitution clauses, and philosophical essays across 18 lessons (Levels 15/16).',
        descKm: 'ការប្រកួតប្រជែងវាយអត្ថបទផ្លូវការកំពូល៖ បទប្បញ្ញត្តិច្បាប់ រដ្ឋធម្មនុញ្ញជាតិ និងទស្សនវិជ្ជាសកលក្នុង ១៨ មេរៀន (កម្រិត ១៥/១៦)។',
        tracks: [
          { trackId: 'standard', name: 'Khmer Standard', levelId: 'standard-L15' },
          { trackId: 'nida', name: 'Khmer NiDA', levelId: 'nida-L15' },
          { trackId: 'english', name: 'English QWERTY', levelId: 'en-L16' }
        ]
      }
    ];

    tiersGrid.innerHTML = '';

    tiers.forEach(tier => {
      const tierCard = document.createElement('article');
      tierCard.className = 'lm-vault-tier-card';

      let lessonsHtml = '';
      tier.tracks.forEach(trackGroup => {
        let list = (typeof LESSON_SETS !== 'undefined' && LESSON_SETS[trackGroup.trackId]) ? LESSON_SETS[trackGroup.trackId] : null;
        if (!list || !list.length) {
          if (trackGroup.trackId === 'standard' && typeof LESSONS_STANDARD !== 'undefined') list = LESSONS_STANDARD;
          else if (trackGroup.trackId === 'nida' && typeof LESSONS_NIDA !== 'undefined') list = LESSONS_NIDA;
          else if (trackGroup.trackId === 'english' && typeof LESSONS_ENGLISH !== 'undefined') list = LESSONS_ENGLISH;
        }

        const tierLessons = Array.isArray(list) ? list.filter(l => l.level === trackGroup.levelId) : [];
        if (tierLessons.length > 0) {
          lessonsHtml += `<div class="lm-vt-track-header"><span class="lm-vt-track-pill ${trackGroup.trackId}">${trackGroup.name} (${tierLessons.length})</span></div><div class="lm-vt-lessons-row-group">`;
          tierLessons.forEach(l => {
            const best = getLessonBest(l.id);
            const locked = isLessonLocked(l.id);
            const statusIcon = best && best.mastered
              ? `<span class="lm-vt-status-mastered"><svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg></span>`
              : locked
              ? `<span class="lm-vt-status-locked"><svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>`
              : `<span class="lm-vt-status-ready"><svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg></span>`;

            const title = (isKm && l.titleKm) ? l.titleKm : l.title;
            lessonsHtml += `
              <div class="lm-vt-lesson-row ${locked ? 'locked' : 'unlocked'} ${best && best.mastered ? 'mastered' : ''}">
                <div class="lm-vt-lr-left">
                  <span class="lm-vt-lr-status">${statusIcon}</span>
                  <span class="lm-vt-lr-code">${l.id}</span>
                  <span class="lm-vt-lr-title">${title}</span>
                </div>
                <div class="lm-vt-lr-right">
                  ${best ? `<span class="lm-vt-lr-score">${best.accuracy}%</span>` : ''}
                  <button type="button" class="lm-vt-lr-launch-btn" ${locked ? 'disabled' : ''} onclick="window.launchMasterLesson('${l.id}', '${trackGroup.trackId}')">
                    <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                    <span>${locked ? (isKm ? 'ជាប់សោ' : 'Locked') : (isKm ? 'ចាប់ផ្តើម' : 'Start')}</span>
                  </button>
                </div>
              </div>
            `;
          });
          lessonsHtml += `</div>`;
        }
      });

      tierCard.innerHTML = `
        <div class="lm-vt-header">
          <div class="lm-vt-eyebrow">
            <span class="lm-vt-tier-badge">TIER ${tier.tierNum} // 18 DRILLS</span>
          </div>
          <h4 class="lm-vt-title">${isKm ? tier.titleKm : tier.titleEn}</h4>
          <p class="lm-vt-desc">${isKm ? tier.descKm : tier.descEn}</p>
        </div>
        <div class="lm-vt-body">
          ${lessonsHtml}
        </div>
      `;

      tiersGrid.appendChild(tierCard);
    });
  }
  window.renderHubVault = renderHubVault;

  function showGrandmasterVaultFanfareModal() {
    const modal = document.getElementById('grandmasterFanfareModal');
    if (!modal) return;
    modal.hidden = false;
    const countEl = document.getElementById('gmFanfareBaseCount');
    if (countEl) countEl.textContent = `${countCompletedBaseLessons()} / 222`;

    const enterBtn = document.getElementById('enterGrandmasterVaultBtn');
    const closeBtn = document.getElementById('closeGrandmasterFanfareBtn');
    const customBtn = document.getElementById('gmCreateCustomBtn');

    if (customBtn) {
      customBtn.onclick = function() {
        closeGrandmasterFanfareModal();
        if (typeof PK_CUSTOM_LESSONS !== 'undefined' && typeof PK_CUSTOM_LESSONS.openHub === 'function') {
          PK_CUSTOM_LESSONS.openHub();
        }
      };
    }

    if (enterBtn) {
      enterBtn.onclick = function() {
        closeGrandmasterFanfareModal();
        openLearnMoreHub('vault');
      };
    }
    if (closeBtn) {
      closeBtn.onclick = closeGrandmasterFanfareModal;
    }
    modal.onclick = function(e) {
      if (e.target === modal) closeGrandmasterFanfareModal();
    };

    if (typeof playChime === 'function') playChime();
    if (typeof confettiBurst === 'function') {
      confettiBurst(window.innerWidth / 2, window.innerHeight * 0.35, 45);
    }
  }

  function closeGrandmasterFanfareModal() {
    const modal = document.getElementById('grandmasterFanfareModal');
    if (!modal) return;
    if (typeof window.closeModalAnimated === 'function') {
      window.closeModalAnimated(modal);
    } else {
      modal.hidden = true;
    }
  }

  window.showGrandmasterVaultFanfareModal = showGrandmasterVaultFanfareModal;
  window.closeGrandmasterFanfareModal = closeGrandmasterFanfareModal;

  function openLearnMoreHub(initialTab: any) {
    const modal = getHubModal();
    if(!modal) return;
    setupHubEvents();

    initialTab = initialTab || 'alphabet';
    modal.hidden = false;

    // Switch tab
    const tabAlphabet = document.getElementById('lmTabBtn-alphabet');
    const tabLessons = document.getElementById('lmTabBtn-lessons');
    const tabMaster = document.getElementById('lmTabBtn-master');
    const tabVault = document.getElementById('lmTabBtn-vault');
    const panelAlphabet = document.getElementById('lmPanel-alphabet');
    const panelLessons = document.getElementById('lmPanel-lessons');
    const panelMaster = document.getElementById('lmPanel-master');
    const panelVault = document.getElementById('lmPanel-vault');

    [tabAlphabet, tabLessons, tabMaster, tabVault].forEach(t => { if(t) t.classList.remove('active'); });
    [panelAlphabet, panelLessons, panelMaster, panelVault].forEach(p => { if(p) p.classList.remove('active'), p.hidden = true; });

    if(initialTab === 'lessons') {
      if(tabLessons) tabLessons.classList.add('active');
      if(panelLessons) panelLessons.classList.add('active'), panelLessons.hidden = false;
      renderHubLessons();
    } else if(initialTab === 'master') {
      if(tabMaster) tabMaster.classList.add('active');
      if(panelMaster) panelMaster.classList.add('active'), panelMaster.hidden = false;
    } else if(initialTab === 'vault') {
      if(tabVault) tabVault.classList.add('active');
      if(panelVault) panelVault.classList.add('active'), panelVault.hidden = false;
      renderHubVault();
    } else {
      if(tabAlphabet) tabAlphabet.classList.add('active');
      if(panelAlphabet) panelAlphabet.classList.add('active'), panelAlphabet.hidden = false;
      renderAlphabetMatrix();
    }

    const closeBtn = document.getElementById('learnMoreHubCloseBtn');
    if(closeBtn) closeBtn.focus();
  }

  function closeLearnMoreHub() {
    const modal = getHubModal();
    if(!modal) return;
    if(typeof window.closeModalAnimated === 'function') {
      window.closeModalAnimated(modal);
    } else {
      modal.hidden = true;
    }
  }

  window.openLearnMoreHub = openLearnMoreHub;
  window.closeLearnMoreHub = closeLearnMoreHub;

  window.launchMasterLesson = function(lessonId: any, layoutId: any) {
    if(isLessonLocked(lessonId)) {
      if(typeof showToast === 'function') {
        const isKm = document.documentElement.classList.contains('site-km-mode');
        showToast(
          pkIcon('lock', 16),
          isKm ? 'វគ្គនេះជាប់សោ' : 'Lesson Locked',
          isKm ? 'សូមបញ្ចប់មេរៀនគ្រឹះទាំង ២២២ ជាមុនសិន។' : 'Complete all 222 base lessons to unlock the Grandmaster Vault.'
        );
      }
      return;
    }
    if(layoutId && typeof switchLayout === 'function' && currentLayoutId !== layoutId) {
      switchLayout(layoutId);
    }

    if(typeof renderLessonStrip === 'function') {
      renderLessonStrip();
    }
    closeLearnMoreHub();

    setTimeout(() => {
      if(typeof startLesson === 'function') {
        startLesson(lessonId, true);
      }
      const board = document.getElementById('boardWrap') || document.body;
      if(board && typeof board.focus === 'function') board.focus();
    }, 120);
  };

  // Wire up top button on page load
  if(document.readyState !== 'loading') {
    setupHubEvents();
  } else {
    document.addEventListener('DOMContentLoaded', setupHubEvents);
  }
})();


function initLearningOverviewUI(){
  if(typeof document === 'undefined') return;

  const modal = document.getElementById('learningOverviewModal');
  const openBtn = document.getElementById('topOverviewBtn');
  const closeBtn = document.getElementById('learningOverviewCloseBtn');
  const startRecBtn = document.getElementById('loStartRecommendedBtn');

  function openOverviewModal(){
    if(!modal) return;
    const l = (typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'standard');
    const overview = getLearningOverview(l);
    const stages = getCurriculumStages(l);
    const isKm = document.documentElement && document.documentElement.classList.contains('site-km-mode');

    const whereEl = document.getElementById('loAnsWhereAmI');
    const masteredEl = document.getElementById('loAnsMastered');
    const nextEl = document.getElementById('loAnsNext');
    const whyEl = document.getElementById('loAnsWhy');
    const autonomyEl = document.getElementById('loAnsAutonomy');

    if(whereEl){
      whereEl.textContent = isKm
        ? `${overview.learningNow.stageTitleKm} (ដំណាក់កាល ${overview.learningNow.stageId})`
        : `${overview.learningNow.stageTitleEn} (Stage ${overview.learningNow.stageId})`;
    }
    if(masteredEl){
      masteredEl.textContent = isKm
        ? `${overview.masteredSkills.count} នៃ ${overview.masteredSkills.total} មេរៀន (${overview.completed.masteredPercent}% ស្ទាត់)`
        : `${overview.masteredSkills.count} of ${overview.masteredSkills.total} lessons (${overview.completed.masteredPercent}% mastered)`;
    }
    if(nextEl){
      nextEl.textContent = overview.nextRecommended.lessonTitle || (isKm ? 'បញ្ចប់កម្មវិធីសិក្សា' : 'Curriculum Complete');
    }
    if(whyEl){
      whyEl.textContent = isKm ? overview.nextRecommended.reasonKm : overview.nextRecommended.reasonEn;
    }
    if(autonomyEl){
      autonomyEl.textContent = isKm
        ? `សម្រេចបាន ${overview.completed.masteredPercent}% លើដំណើរឆ្ពោះទៅកាន់ការវាយដោយមិនបាច់មើលក្តារចុច។`
        : `Achieved ${overview.completed.masteredPercent}% along the path to complete touch typing fluency.`;
    }

    const stagesListEl = document.getElementById('loStagesList');
    if(stagesListEl){
      stagesListEl.innerHTML = stages.map(stg => {
        const sp = getStageProgress(stg.id, l);
        const statusClass = sp.isComplete ? 'mastered' : (sp.completed > 0 ? 'in-progress' : 'locked');
        const statusLabel = sp.isComplete
          ? (isKm ? 'បានស្ទាត់' : 'Mastered')
          : (sp.completed > 0 ? (isKm ? 'កំពុងរៀន' : 'In Progress') : (isKm ? 'ជាប់សោ' : 'Locked'));

        return `
          <div class="lo-stage-card ${sp.isComplete ? 'completed' : ''}">
            <div class="lo-stage-top">
              <span class="lo-stage-num">0${stg.id}</span>
              <span class="lo-stage-title">${isKm ? stg.titleKm : stg.titleEn}</span>
              <span class="lo-stage-status ${statusClass}">${statusLabel}</span>
            </div>
            <div class="lo-stage-desc">${isKm ? (stg.descriptionKm || (stg as any).descKm) : (stg.descriptionEn || (stg as any).descEn)}</div>
            <div class="lo-stage-bar-wrap">
              <div class="lo-stage-track"><div class="lo-stage-fill" style="width:${sp.percent}%"></div></div>
              <span class="lo-stage-pct">${sp.mastered}/${sp.total}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    modal.hidden = false;
    if(closeBtn) closeBtn.focus();
  }

  function closeOverviewModal(){
    if(typeof window !== 'undefined' && typeof window.closeModalAnimated === 'function' && modal){
      window.closeModalAnimated(modal);
    } else if(modal){
      modal.hidden = true;
    }
  }

  if(openBtn) openBtn.addEventListener('click', openOverviewModal);
  if(closeBtn) closeBtn.addEventListener('click', closeOverviewModal);
  if(modal) modal.addEventListener('click', e => { if(e.target === modal) closeOverviewModal(); });

  if(startRecBtn){
    startRecBtn.addEventListener('click', () => {
      const l = (typeof currentLayoutId !== 'undefined' ? currentLayoutId : 'standard');
      const overview = getLearningOverview(l);
      closeOverviewModal();

      if(overview.nextRecommended.type === 'adaptive_review'){
        if(typeof PK_ADAPTIVE !== 'undefined' && typeof PK_ADAPTIVE.startSession === 'function'){
          PK_ADAPTIVE.startSession(l);
        }
      } else if(overview.learningNow.lesson){
        startLesson(overview.learningNow.lesson, true);
        const player = document.getElementById('lessonPlayer') || document.getElementById('practiceArea');
        if(player && typeof player.scrollIntoView === 'function'){
          player.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    });
  }
}

if(typeof document !== 'undefined'){
  if(document.readyState !== 'loading'){
    initLearningOverviewUI();
  } else {
    document.addEventListener('DOMContentLoaded', initLearningOverviewUI);
  }
}


if(typeof window !== 'undefined'){
  window.PK_LESSONS = {
    LEARNING_STAGES,
    getCurriculumStages,
    getStageForLevel,
    getStageProgress,
    getLearningOverview,
    initLearningOverviewUI
  };
}
if(typeof global !== 'undefined'){
  global.PK_LESSONS = {
    LEARNING_STAGES,
    getCurriculumStages,
    getStageForLevel,
    getStageProgress,
    getLearningOverview
  };
}
if(typeof module !== 'undefined' && module.exports){
  module.exports = global.PK_LESSONS;
}


// ============================================================
// CYBER LESSONS DOCK & MINI-HUD CONTROLS
// ============================================================
function toggleLessonsDock(forceState?: any) {
  const strip = document.getElementById('lessonStrip');
  if (!strip) return;
  const willCollapse = (forceState !== undefined)
    ? !forceState
    : !strip.classList.contains('dock-collapsed');

  if (willCollapse) {
    strip.classList.add('dock-collapsed');
    document.documentElement.classList.add('dock-is-collapsed');
    try { localStorage.setItem('pk_lessons_dock_collapsed', '1'); } catch(e){}
  } else {
    strip.classList.remove('dock-collapsed');
    document.documentElement.classList.remove('dock-is-collapsed');
    try { localStorage.setItem('pk_lessons_dock_collapsed', '0'); } catch(e){}
  }
  updateFocusLessonHud();
}
window.toggleLessonsDock = toggleLessonsDock;

function updateFocusLessonHud() {
  if (typeof document === 'undefined') return;
  let hud = document.getElementById('focusLessonHud');
  if (!hud) {
    hud = document.createElement('div');
    hud.className = 'focus-lesson-hud notranslate';
    hud.id = 'focusLessonHud';
    hud.setAttribute('translate', 'no');
    hud.innerHTML = `
      <button type="button" class="flh-dock-btn" id="flhDockBtn" title="Open Lessons List (Alt+K)">
        <svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        <span class="flh-text" id="flhText">Lessons (Alt+K)</span>
      </button>
      <button type="button" class="flh-next-btn" id="flhNextBtn" title="Next Drill (Alt+N)">
        <span class="i18n-t" data-en="Next" data-km="បន្ទាប់">Next</span>
        <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
        <kbd class="flh-kbd">Alt+N</kbd>
      </button>
    `;
    const dBtn = hud.querySelector('#flhDockBtn');
    if (dBtn) dBtn.addEventListener('click', () => toggleLessonsDock(true));
    const nBtn = hud.querySelector('#flhNextBtn');
    if (nBtn) nBtn.addEventListener('click', () => {
      if (typeof startNextLessonDrill === 'function') startNextLessonDrill();
    });
    document.body.appendChild(hud);
  }
  const textEl = hud.querySelector('#flhText');
  if (textEl) {
    if (typeof currentLesson !== 'undefined' && currentLesson && currentLesson.title) {
      textEl.textContent = currentLesson.title;
    } else {
      textEl.textContent = 'Lessons (Alt+K)';
    }
  }
}
window.updateFocusLessonHud = updateFocusLessonHud;

function startNextLessonDrill() {
  if (typeof LESSONS === 'undefined' || !LESSONS || !LESSONS.length) return;
  let nextDef = null;
  if (typeof currentLesson !== 'undefined' && currentLesson) {
    const curIdx: any = LESSONS.findIndex((l: any) => l.id === currentLesson.id);
    if (curIdx >= 0 && curIdx < LESSONS.length - 1) {
      nextDef = LESSONS[curIdx + 1];
    }
  }
  if (!nextDef) {
    nextDef = LESSONS.find((l: any) => {
      const b = (typeof getLessonBest === 'function') ? getLessonBest(l.id) : null;
      return !b || !b.mastered;
    }) || LESSONS[0];
  }
  if (nextDef && typeof startLesson === 'function') {
    startLesson(nextDef.id, true);
    if (typeof showToast === 'function') {
      showToast(pkIcon('zap', 16), 'Next Drill', nextDef.title);
    }
    updateFocusLessonHud();
  }
}
window.startNextLessonDrill = startNextLessonDrill;

// ============================================================
// STAGE RAIL HORIZONTAL SCROLL ENGINE (Wheel, Drag & Nav Arrows)
// ============================================================
function initReiStageRailScroll(wrapEl: any) {
  if (!wrapEl) return;
  const sBar = wrapEl.querySelector('#reiStripStagesBar') || wrapEl;
  if (!sBar || sBar.__hScrollInitialized) return;
  sBar.__hScrollInitialized = true;

  const pBtn = wrapEl.querySelector('#reiStageScrollPrev');
  const nBtn = wrapEl.querySelector('#reiStageScrollNext');

  function updateScrollButtons() {
    if (!sBar) return;
    const maxScroll = sBar.scrollWidth - sBar.clientWidth;
    const hasOverflow = maxScroll > 2;
    if (pBtn) pBtn.disabled = sBar.scrollLeft <= 2;
    if (nBtn) nBtn.disabled = sBar.scrollLeft >= maxScroll - 2;
    wrapEl.classList.toggle('can-scroll-left', sBar.scrollLeft > 2);
    wrapEl.classList.toggle('can-scroll-right', hasOverflow && sBar.scrollLeft < maxScroll - 2);
  }

  sBar.addEventListener('scroll', updateScrollButtons, { passive: true });

  if (pBtn) {
    pBtn.addEventListener('click', () => {
      sBar.scrollBy({ left: -140, behavior: 'smooth' });
    });
  }
  if (nBtn) {
    nBtn.addEventListener('click', () => {
      sBar.scrollBy({ left: 140, behavior: 'smooth' });
    });
  }

  // Mouse Wheel: Converts vertical mouse wheel delta into horizontal scroll
  wrapEl.addEventListener('wheel', (e: any) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta !== 0) {
      const maxScroll = sBar.scrollWidth - sBar.clientWidth;
      if ((delta < 0 && sBar.scrollLeft > 0) || (delta > 0 && sBar.scrollLeft < maxScroll)) {
        e.preventDefault();
        sBar.scrollLeft += delta * 1.1;
        updateScrollButtons();
      }
    }
  }, { passive: false });

  // Mouse Drag-to-Scroll
  let isDown = false;
  let startX = 0;
  let startScroll = 0;
  let didDrag = false;

  sBar.addEventListener('mousedown', (e: any) => {
    isDown = true;
    didDrag = false;
    startX = e.pageX - sBar.offsetLeft;
    startScroll = sBar.scrollLeft;
  });

  window.addEventListener('mouseup', () => {
    isDown = false;
  });

  sBar.addEventListener('mousemove', (e: any) => {
    if (!isDown) return;
    const x = e.pageX - sBar.offsetLeft;
    const walk = (x - startX) * 1.3;
    if (Math.abs(walk) > 4) didDrag = true;
    sBar.scrollLeft = startScroll - walk;
    updateScrollButtons();
  });

  sBar.addEventListener('click', (e: any) => {
    if (didDrag) {
      e.preventDefault();
      e.stopPropagation();
      didDrag = false;
    }
  }, true);

  // Auto-scroll active stage button into view cleanly after any desktop View Transition settles
  const runStageRailAlign = () => {
    const activeBtn = sBar.querySelector('.rei-stage-btn.active');
    if (activeBtn && activeBtn.offsetLeft > 8 && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    updateScrollButtons();
  };
  if (typeof window.pkWhenTransitionSettled === 'function') {
    window.pkWhenTransitionSettled(runStageRailAlign);
  } else {
    setTimeout(runStageRailAlign, 60);
  }
}
window.initReiStageRailScroll = initReiStageRailScroll;

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const existingWrap = document.getElementById('reiStripStagesWrap') || document.querySelector('.rei-strip-stages-wrap');
    if (existingWrap) initReiStageRailScroll(existingWrap);
  });
}
