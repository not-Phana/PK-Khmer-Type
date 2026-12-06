import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

test('Performance Optimization: keyCoordCache prevents forced layout thrashing', () => {
  const keyboardCode = fs.readFileSync(path.resolve('dist/js/keyboard.js'), 'utf8');

  // Verify caching logic exists in code
  assert.match(keyboardCode, /let keyCoordCache = \{\};/);
  assert.match(keyboardCode, /function invalidateKeyCoordCache\(\)/);
  assert.match(keyboardCode, /keyCoordCache\[id\]/);

  // Set up mock DOM environment
  let gbcCallCount = 0;
  const mockKeyEl = {
    getBoundingClientRect() {
      gbcCallCount++;
      return { left: 100, top: 200, width: 40, height: 40, right: 140, bottom: 240 };
    }
  };

  const sandbox = {
    window: {
      addEventListener: () => {},
      removeEventListener: () => {},
      matchMedia: () => ({ matches: false })
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false }),
    global: {},
    document: {
      documentElement: { classList: { contains: () => false, add: () => {}, remove: () => {} } },
      getElementById: () => null,
      createElement: () => ({ style: {}, appendChild: () => {}, classList: { add: () => {}, remove: () => {}, contains: () => false } }),
      createElementNS: () => ({ setAttribute: () => {}, appendChild: () => {}, dataset: {}, style: {}, classList: { add: () => {}, remove: () => {}, contains: () => false } }),
      querySelectorAll: () => []
    },
    SVGNS: 'http://www.w3.org/2000/svg',
    boardWrap: {
      getBoundingClientRect() {
        return { left: 0, top: 0, width: 800, height: 400, right: 800, bottom: 400 };
      }
    },
    handsOverlay: {
      setAttribute: () => {},
      classList: { add: () => {}, remove: () => {}, toggle: () => {} },
      style: {}
    },
    handGroupL: { appendChild: () => {} },
    handGroupR: { appendChild: () => {} },
    palmShapeL: { setAttribute: () => {} },
    palmShapeR: { setAttribute: () => {} },
    palmShadeL: { setAttribute: () => {} },
    palmShadeR: { setAttribute: () => {} },
    palmHiL: { setAttribute: () => {} },
    palmHiR: { setAttribute: () => {} },
    palmCoreL: { setAttribute: () => {} },
    palmCoreR: { setAttribute: () => {} },
    keyEls: {
      a: mockKeyEl,
      space: {
        getBoundingClientRect() {
          return { left: 200, top: 300, width: 300, height: 40, right: 500, bottom: 340 };
        }
      }
    },
    console,
    Math,
    Object,
    Array,
    Set,
    Map,
    Date
  };
  sandbox.window = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(keyboardCode, sandbox);

  // Register mock key element and invalidate initial cache
  (sandbox as any).setKeyElements({ a: mockKeyEl });
  (sandbox as any).invalidateKeyCoordCache();

  // First call should query DOM and cache coordinates
  gbcCallCount = 0;
  const c1 = (sandbox as any).keyCenter('a', { left: 0, top: 0 });
  assert.equal(gbcCallCount, 1);
  assert.equal(c1.x, 120);
  assert.equal(c1.y, 220);

  // Subsequent calls MUST use cache with 0 getBoundingClientRect calls
  const c2 = (sandbox as any).keyCenter('a', { left: 0, top: 0 });
  const c3 = (sandbox as any).keyCenter('a', { left: 0, top: 0 });
  assert.equal(gbcCallCount, 1, 'keyCenter should not call getBoundingClientRect on subsequent lookups');
  assert.deepEqual(c2, c1);
  assert.deepEqual(c3, c1);

  // Invalidate cache
  (sandbox as any).invalidateKeyCoordCache();
  const c4 = (sandbox as any).keyCenter('a', { left: 0, top: 0 });
  assert.equal(gbcCallCount, 2, 'invalidateKeyCoordCache should cause fresh measurement on next lookup');
  assert.deepEqual(c4, c1);
});

test('Performance Optimization: strikeFinger avoids forced synchronous reflow', () => {
  const keyboardCode = fs.readFileSync(path.resolve('dist/js/keyboard.js'), 'utf8');

  // Verify getBoundingClientRect is NOT called in strikeFinger
  assert.doesNotMatch(keyboardCode, /void fe\.g\.getBoundingClientRect\(\)/, 'void fe.g.getBoundingClientRect() must be eliminated');
  assert.match(keyboardCode, /fe\.g\.getAnimations/, 'strikeFinger should use getAnimations for smooth restart');
});

test('Dead Code Elimination: Dead finger SVG nodes and per-frame mutations are removed', () => {
  const keyboardCode = fs.readFileSync(path.resolve('dist/js/keyboard.js'), 'utf8');
  const keyboardCss = fs.readFileSync(path.resolve('css/keyboard.css'), 'utf8');

  // SVG elements should not be appended into finger group
  assert.doesNotMatch(keyboardCode, /g\.appendChild\(joint1\)/);
  assert.doesNotMatch(keyboardCode, /g\.appendChild\(shine\)/);
  assert.doesNotMatch(keyboardCode, /g\.appendChild\(energy\)/);
  assert.doesNotMatch(keyboardCode, /g\.appendChild\(nail\)/);

  // RenderFrame should not mutate dead attributes every frame
  assert.doesNotMatch(keyboardCode, /fe\.joint1\.setAttribute\('r', '0'\)/);
  assert.doesNotMatch(keyboardCode, /fe\.shine\.setAttribute\('d', ''\)/);
  assert.doesNotMatch(keyboardCode, /fe\.nail\.setAttribute\('d', ''\)/);

  // Dead CSS selectors in keyboard.css should be eliminated
  assert.doesNotMatch(keyboardCss, /\.hands-overlay \.target-reticle/);
  assert.doesNotMatch(keyboardCss, /\.hands-overlay \.finger-nail,/);
});

test('Dead Code Elimination: Unused math, obsolete finger stubs, dead DOM handlers, and phantom SW registration are eliminated', () => {
  const keyboardCode = fs.readFileSync(path.resolve('dist/js/keyboard.js'), 'utf8');
  const lessonsCode = fs.readFileSync(path.resolve('dist/js/lessons.js'), 'utf8');
  const statisticsCode = fs.readFileSync(path.resolve('dist/js/statistics.js'), 'utf8');
  const customLessonsCode = fs.readFileSync(path.resolve('dist/js/custom-lessons.js'), 'utf8');
  const appCode = fs.readFileSync(path.resolve('dist/js/app.js'), 'utf8');
  const typingCss = fs.readFileSync(path.resolve('css/typing.css'), 'utf8');
  const keyboardCss = fs.readFileSync(path.resolve('css/keyboard.css'), 'utf8');

  // js/keyboard.js: obsolete vector math and nail/frame stubs
  assert.doesNotMatch(keyboardCode, /function sub\(/);
  assert.doesNotMatch(keyboardCode, /function add\(/);
  assert.doesNotMatch(keyboardCode, /function scalePt\(/);
  assert.doesNotMatch(keyboardCode, /function norm\(/);
  assert.doesNotMatch(keyboardCode, /function qPoint\(/);
  assert.doesNotMatch(keyboardCode, /function qTangent\(/);
  assert.doesNotMatch(keyboardCode, /function buildNailPath\(/);
  assert.doesNotMatch(keyboardCode, /function pointAtFrame\(/);

  // js/lessons.js: write-only state & no-op stubs
  assert.doesNotMatch(lessonsCode, /lessonExtendedOnce/);
  assert.doesNotMatch(lessonsCode, /function adaptiveReinforce\(/);
  assert.doesNotMatch(lessonsCode, /function adaptiveExtend\(/);
  assert.doesNotMatch(lessonsCode, /adaptiveExtend\(\)/);
  assert.doesNotMatch(lessonsCode, /adaptiveReinforce\(/);

  // js/statistics.js & js/custom-lessons.js: dead DOM element listeners
  assert.doesNotMatch(statisticsCode, /profileCredit/);
  assert.doesNotMatch(customLessonsCode, /clConfirmCloseBtn/);

  // js/app.js: dead non-existent service worker registration
  assert.doesNotMatch(appCode, /navigator\.serviceWorker\.register/);

  // css/typing.css & css/keyboard.css: dead CSS animation and override rules
  assert.doesNotMatch(typingCss, /\.rune-ring/);
  assert.doesNotMatch(keyboardCss, /\.pk-cursor-reticle/);
});

test('Performance Optimization: typing FX coordinate caching avoids layout recalculation', () => {
  const typingCode = fs.readFileSync(path.resolve('dist/js/typing.js'), 'utf8');

  assert.match(typingCode, /let fxCoordCache = new WeakMap\(\);/);
  assert.match(typingCode, /fxCoordCache\.get\(el\)/);
  assert.match(typingCode, /fxCoordCache\.set\(el, cached\)/);
});

test('Performance Optimization: saveActiveLessonSession debounces disk serialization', () => {
  const lessonsCode = fs.readFileSync(path.resolve('dist/js/lessons.js'), 'utf8');

  assert.match(lessonsCode, /let _activeLessonSaveTimer = null;/);
  assert.match(lessonsCode, /function _doSaveActiveLessonSession\(\)/);
  assert.match(lessonsCode, /saveActiveLessonSession\(immediate = false\)/);
  assert.match(lessonsCode, /saveActiveLessonSession\.flush/);
  assert.match(lessonsCode, /window\.addEventListener\('beforeunload', \(\) => saveActiveLessonSession\(true\)\)/);
});

test('Performance Optimization: smooth-cursor physicsStep pauses when idle', () => {
  const cursorCode = fs.readFileSync(path.resolve('dist/js/smooth-cursor.js'), 'utf8');

  assert.match(cursorCode, /const arrowDist = Math\.hypot\(targetX - arrowX, targetY - arrowY\);/);
  assert.match(cursorCode, /const badgeDist = Math\.hypot\(badgeTargetX - badgeX, badgeTargetY - badgeY\);/);
  assert.match(cursorCode, /rafId = null;\s*return;/);
  assert.match(cursorCode, /startPhysicsLoop\(\);/);
});

test('Strict Zero-Emoji Policy: Verified across all modified files', () => {
  const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/u;
  const files = [
    'js/keyboard.ts',
    'js/lessons.ts',
    'js/typing.ts',
    'js/smooth-cursor.ts',
    'js/statistics.ts',
    'js/custom-lessons.ts',
    'js/app.ts',
    'js/vendor/supabase.js',
    'css/keyboard.css',
    'css/typing.css',
    'css/base.css',
    'tests/performance_optimization_and_dead_code.test.ts'
  ];

  for (const file of files) {
    const content = fs.readFileSync(path.resolve(file), 'utf8');
    const match = content.match(emojiRegex);
    assert.equal(match, null, `Forbidden Unicode emoji found in ${file}: ${match ? match[0] : ''}`);
  }
});
