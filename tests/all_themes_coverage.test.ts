import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const THEMES = ['dark', 'light', 'sepia', 'temple', 'moonlight', 'jungle', 'sunset', 'glass'];

test('Theme System 1.1: Core theme definitions exist in base.css, settings.css, lessons.css, and custom-lessons.css', () => {
  const baseCss = fs.readFileSync(path.resolve('css/base.css'), 'utf8');
  const settingsCss = fs.readFileSync(path.resolve('css/settings.css'), 'utf8');
  const lessonsCss = fs.readFileSync(path.resolve('css/lessons.css'), 'utf8');
  const customLessonsCss = fs.readFileSync(path.resolve('css/custom-lessons.css'), 'utf8');

  for (const th of ['light', 'sepia', 'temple', 'moonlight', 'jungle', 'sunset', 'glass']) {
    assert.ok(baseCss.includes(`theme-${th}`), `base.css should define styles for theme-${th}`);
    assert.ok(settingsCss.includes(`theme-${th}`), `settings.css should define styles for theme-${th}`);
    assert.ok(customLessonsCss.includes(`theme-${th}`), `custom-lessons.css should define styles for theme-${th}`);
  }

  // Ensure lessons.css has high-contrast target keys and flow banner for light & sepia
  assert.ok(lessonsCss.includes('.lesson-flow-banner'), 'lessons.css should style .lesson-flow-banner');
  assert.ok(lessonsCss.includes('.nk-keycap'), 'lessons.css should style .nk-keycap');
  assert.ok(lessonsCss.includes('html.theme-light .lesson-flow-banner'), 'lessons.css should style flow banner for light theme');
  assert.ok(lessonsCss.includes('html.theme-sepia .lesson-flow-banner'), 'lessons.css should style flow banner for sepia theme');
  assert.ok(lessonsCss.includes('html.theme-light .nk-keycap'), 'lessons.css should style target keycap for light theme');
  assert.ok(lessonsCss.includes('html.theme-sepia .nk-keycap'), 'lessons.css should style target keycap for sepia theme');
});

test('Theme System 1.2: Custom Lessons modal in custom-lessons.css uses adaptive variables and prevents dark leaks', () => {
  const customLessonsCss = fs.readFileSync(path.resolve('css/custom-lessons.css'), 'utf8');
  assert.ok(customLessonsCss.includes('--cl-modal-bg: #ffffff;'), 'Light theme should define pure white cl-modal-bg');
  assert.ok(customLessonsCss.includes('--cl-modal-bg: #faf5ec;'), 'Sepia theme should define sepia cl-modal-bg');
  assert.ok(customLessonsCss.includes('background-color: var(--cl-modal-bg) !important;'), 'cl-modal-card should enforce var(--cl-modal-bg)');
});

test('Theme System 1.3: Smoked Glass theme incorporates translucent dark surfaces and backdrop filters', () => {
  const baseCss = fs.readFileSync(path.resolve('css/base.css'), 'utf8');
  const welcomeCss = fs.readFileSync(path.resolve('css/welcome.css'), 'utf8');

  assert.ok(baseCss.includes('html.theme-glass'), 'base.css should define html.theme-glass');
  assert.ok(welcomeCss.includes('html.theme-glass'), 'welcome.css should define html.theme-glass');
  assert.ok(baseCss.includes('backdrop-filter: blur('), 'base.css glass theme should specify backdrop-filter blur');
});

test('Theme System 1.4: HTML targets feature early theme boot and theme synchronization', () => {
  const targets = [
    'index.html',
    'dashboard.html',
    'welcome.html',
    'launch/index.html',
    'Documents/index.html',
    'motion-graphic.html',
    '404.html'
  ];

  for (const rel of targets) {
    const html = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.ok(
      html.includes('pkEarlyThemeBoot') ||
      html.includes('theme-light') ||
      html.includes('applyTheme') ||
      html.includes('ALL_CLASSES'),
      `${rel} should include theme boot script or theme class registry`
    );
  }
});

test('Theme System 1.5: Strict Zero-Emoji compliance across all theme-related sources', () => {
  const filesToCheck = [
    'css/base.css',
    'css/custom-lessons.css',
    'css/lessons.css',
    'css/settings.css',
    'css/welcome.css',
    'dashboard.html',
    'js/settings.js',
    'js/desktop-transition.js',
    'tests/all_themes_coverage.test.ts'
  ];

  // Regex matching Unicode emoji ranges
  const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/u;

  for (const rel of filesToCheck) {
    const filePath = path.resolve(rel);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf8');
    const match = content.match(emojiRegex);
    assert.strictEqual(
      match,
      null,
      `Strict Zero-Emoji Violation in ${rel}: found "${match ? match[0] : ''}"`
    );
  }
});

test('Theme System 1.6: Scale Matrix, Pro Tips, Quick Guide, and core active pills bind to live theme/accent tokens', () => {
  const baseCss = fs.readFileSync(path.resolve('css/base.css'), 'utf8');
  const lessonsCss = fs.readFileSync(path.resolve('css/lessons.css'), 'utf8');
  const settingsJs = fs.readFileSync(path.resolve('dist/js/settings.js'), 'utf8');
  const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');

  // Scale Matrix & Pro Tips / Quick Guide must follow var(--gold-bright) / var(--accent-*)
  const scaleHeadingBlock = lessonsCss.match(/\.scale-pillars-heading\s*\{[^}]*\}/);
  assert.ok(scaleHeadingBlock && scaleHeadingBlock[0].includes('var(--gold-bright'), 'scale-pillars-heading should use var(--gold-bright)');
  const scaleIconBlock = lessonsCss.match(/\.scale-pillar-icon\s*\{[^}]*\}/);
  assert.ok(scaleIconBlock && scaleIconBlock[0].includes('var(--gold-bright'), 'scale-pillar-icon should use var(--gold-bright)');
  const scaleValueBlock = lessonsCss.match(/\.scale-stat-value\s*\{[^}]*\}/);
  assert.ok(scaleValueBlock && scaleValueBlock[0].includes('var(--gold-bright') && scaleValueBlock[0].includes('var(--gold'), 'scale-stat-value should use theme gold tokens');
  const proTipTagBlock = lessonsCss.match(/\.pro-tip-tag-prominent\s*\{[^}]*\}/);
  assert.ok(proTipTagBlock && proTipTagBlock[0].includes('var(--gold-bright') && proTipTagBlock[0].includes('var(--accent-ink'), 'pro-tip-tag-prominent should use theme accent tokens');
  const hintTagBlock = lessonsCss.match(/\.hint-hud-tag\s*\{[^}]*\}/);
  assert.ok(hintTagBlock && hintTagBlock[0].includes('var(--gold-bright') && hintTagBlock[0].includes('var(--accent-soft'), 'hint-hud-tag should use theme accent tokens');

  // Core active pills & cards should honor custom accent tokens
  const layoutActiveBlock = baseCss.match(/\.layout-pill\.active\s*\{[^}]*\}/);
  assert.ok(layoutActiveBlock && layoutActiveBlock[0].includes('var(--gold-bright'), 'layout-pill.active should use var(--gold-bright)');
  const ascBtnBlock = lessonsCss.match(/\.asc-btn\s*\{[^}]*\}/);
  assert.ok(ascBtnBlock && ascBtnBlock[0].includes('var(--gold-bright'), 'asc-btn should use var(--gold-bright)');

  // JS accent engine and early boot sync
  assert.ok(settingsJs.includes('"--fx-cyan"') && settingsJs.includes('"--fx-violet"'), 'settings.js should sync and clean --fx-cyan/--fx-violet');
  assert.ok(indexHtml.includes('rootEl.dataset.themeEffective') && indexHtml.includes('khmerSettingAccentCustom'), 'index.html early boot should set themeEffective and restore custom accent');
});

test('Theme System 1.7: Toolbar deck, hand color quick button, footer, and collaborator card match active theme tokens', () => {
  const baseCss = fs.readFileSync(path.resolve('css/base.css'), 'utf8');
  const lessonsCss = fs.readFileSync(path.resolve('css/lessons.css'), 'utf8');
  const keyboardCss = fs.readFileSync(path.resolve('css/keyboard.css'), 'utf8');
  const deployYml = fs.readFileSync(path.resolve('.github/workflows/deploy.yml'), 'utf8');
  const desktopReleaseYml = fs.readFileSync(path.resolve('.github/workflows/desktop-release.yml'), 'utf8');

  const toolbarBlock = lessonsCss.match(/\.toolbar\s*\{[^}]*\}/);
  assert.ok(toolbarBlock && toolbarBlock[0].includes('var(--stone-2') && toolbarBlock[0].includes('var(--stone-1'), '.toolbar should use theme stone surfaces instead of hardcoded navy');
  const toolbarOnBlock = lessonsCss.match(/\.toolbar button\.on,\s*[\r\n]+\s*\.toolbar button\[aria-pressed="true"\]\s*\{[^}]*\}/);
  assert.ok(toolbarOnBlock && toolbarOnBlock[0].includes('var(--gold-bright') && toolbarOnBlock[0].includes('var(--accent-ink'), '.toolbar button.on should bind to active accent tokens');
  assert.ok(lessonsCss.includes('.toolbar .weak-keys-drill-btn'), '.toolbar .weak-keys-drill-btn should have unified toolbar button styling');

  const quickColorBlock = keyboardCss.match(/\.toolbar \.hands-color-quick-btn\s*\{[^}]*\}/);
  assert.ok(quickColorBlock && quickColorBlock[0].includes('var(--stone-3') && quickColorBlock[0].includes('var(--accent-border'), 'hands-color-quick-btn should use theme tokens');

  const footerInnerBlock = baseCss.match(/\.site-footer-inner\s*\{[^}]*\}/);
  assert.ok(footerInnerBlock && footerInnerBlock[0].includes('var(--stone-2') && footerInnerBlock[0].includes('var(--stone-1'), '.site-footer-inner should use theme stone surfaces');
  const collabMiniBlock = baseCss.match(/\.pk-collab-mini-box\s*\{[^}]*\}/);
  assert.ok(collabMiniBlock && collabMiniBlock[0].includes('var(--stone-2') && collabMiniBlock[0].includes('var(--stone-1'), '.pk-collab-mini-box should use theme stone surfaces');
  const legalTagBlock = baseCss.match(/\.pk-cmb-legal-tag\s*\{[^}]*\}/);
  assert.ok(legalTagBlock && legalTagBlock[0].includes('var(--gold-bright') && legalTagBlock[0].includes('var(--accent-soft'), '.pk-cmb-legal-tag should bind to active theme accent tokens');

  assert.ok(deployYml.includes('downloads') && deployYml.includes('cargo test'), 'deploy.yml should test Rust crates and stage downloads');
  assert.ok(desktopReleaseYml.includes('pk-khmer-desktop') && desktopReleaseYml.includes('pk-khmer-installer') && desktopReleaseYml.includes('action-gh-release'), 'desktop-release.yml should auto-build and publish desktop releases on push');
});

test('Desktop Lifecycle 1.8: Desktop host prevents premature server drop and bypasses loopback Service Worker', () => {
  const desktopRs = fs.readFileSync(path.resolve('crates/pk-khmer-desktop/src/main.rs'), 'utf8');
  const offlineBridgeJs = fs.readFileSync(path.resolve('dist/js/offline-bridge.js'), 'utf8');
  const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');
  const icoBytes = fs.readFileSync(path.resolve('assets/pk-khmer-type.ico'));

  assert.ok(desktopRs.includes('/api/rust/events'), 'Desktop host must maintain persistent SSE /api/rust/events connection');
  assert.ok(desktopRs.includes('is_existing_server_alive'), 'Desktop host must reuse already-running port 49271 instance');
  assert.ok(desktopRs.includes('--disable-background-timer-throttling'), 'Desktop Edge launch should prevent background timer throttling');
  assert.ok(indexHtml.includes("host === '127.0.0.1'") && offlineBridgeJs.includes('host === "127.0.0.1"'), 'Loopback desktop hosts must bypass/unregister sw.js');
  // Multi-resolution ICO count check (uint16 at offset 4)
  assert.ok(icoBytes.readUInt16LE(4) >= 5, 'pk-khmer-type.ico should bundle multiple icon sizes including high-DPI 256px');
});

test('Lesson Dock Layout 1.9: Lessons dock caps height cleanly and keeps header actions unclipped', () => {
  const lessonsCss = fs.readFileSync(path.resolve('css/lessons.css'), 'utf8');
  const responsiveCss = fs.readFileSync(path.resolve('css/responsive.css'), 'utf8');

  assert.ok(lessonsCss.includes('max-height:min(520px, 66vh)'), 'lessons.css must constrain base .lesson-strip height');
  assert.ok(responsiveCss.includes('max-height:min(580px, calc(100vh - 130px))'), 'responsive.css must cap desktop .lesson-strip dock height');
  assert.ok(lessonsCss.includes('#lessonStrip:not(.expanded) .lsh-collapse-txt'), 'Compact header should collapse label text so hide button fits cleanly');
});

test('Typing Race 1.10: Bounded scrollable arena, realistic passage budgets, in-place char updates, and zero-stroke timeout recovery', () => {
  const raceJs = fs.readFileSync(path.resolve('dist/js/race.js'), 'utf8');
  const typingCss = fs.readFileSync(path.resolve('css/typing.css'), 'utf8');
  const responsiveCss = fs.readFileSync(path.resolve('css/responsive.css'), 'utf8');
  const shortcutsJs = fs.readFileSync(path.resolve('dist/js/shortcuts.js'), 'utf8');

  assert.ok(raceJs.includes('function raceTargetCharBudget('), 'race.js must cap generated race passage length by duration');
  assert.ok(raceJs.includes("{ easy: 110, medium: 190, hard: 275"), 'Easy timed race should generate a short bite-sized passage rather than 360+ chars');
  assert.ok(raceJs.includes('function raceSyncCharClasses('), 'race.js must update active char classes in-place to preserve scroll and Khmer shaping');
  assert.ok(raceJs.includes('function stopRace()') && raceJs.includes('window.stopRace = stopRace'), 'race.js must expose stopRace for test-lab cleanup');
  assert.ok(raceJs.includes('raceOpenSetup();') && raceJs.includes('No keys were typed before time ran out.'), 'Zero-stroke race timeout must return cleanly to setup instead of deadlocking live UI');
  assert.ok(shortcutsJs.includes('startRace(true)'), 'shortcuts.js restart action must pass forceRestart=true');
  assert.ok(typingCss.includes('max-height:clamp(124px, 21vh, 178px)'), 'typing.css must bound .race-text height so the keyboard stays visible');
  assert.ok(responsiveCss.includes('.race-panel,') && responsiveCss.includes('calc(100vw - 810px)'), 'responsive.css must clear side docks for .race-panel at >=1540px');
});

test('Focus Mode 1.11: Keyboard keeps balanced width and height proportions', () => {
  const baseCss = fs.readFileSync(path.resolve('css/base.css'), 'utf8');
  assert.ok(baseCss.includes('max-width: min(92vw, 800px) !important;'), 'Focus mode .board-wrap should use a balanced 800px cap');
  assert.ok(baseCss.includes('height: 48px !important;'), 'Focus mode keys should use a balanced 48px height');
  assert.ok(baseCss.includes('width: max-content !important;') && baseCss.includes('html.focus-mode .top-actions-group[aria-label="Preferences and Account"]'), 'Focus mode .top-actions must shrink-wrap around visible controls without ghost bar');
});

test('Adaptive & Lesson Theme Parity 1.12: Adaptive panel, inner HUDs, and char rows bind to active theme tokens without navy leaks', () => {
  const lessonsCss = fs.readFileSync(path.resolve('css/lessons.css'), 'utf8');
  const typingCss = fs.readFileSync(path.resolve('css/typing.css'), 'utf8');
  const baseCss = fs.readFileSync(path.resolve('css/base.css'), 'utf8');

  assert.ok(!lessonsCss.includes('#101428') && !lessonsCss.includes('#0a0d1a'), 'lessons.css must not hardcode navy #101428/#0a0d1a in adaptive panel');
  const adaptivePanelBlock = lessonsCss.match(/\.adaptive-panel\s*\{[^}]*\}/);
  assert.ok(adaptivePanelBlock && adaptivePanelBlock[0].includes('var(--stone-2') && adaptivePanelBlock[0].includes('var(--stone-1'), '.adaptive-panel must bind to --stone-2/--stone-1');
  const charRowBlock = lessonsCss.match(/\.lesson-char-row\s*\{[^}]*\}/);
  assert.ok(charRowBlock && charRowBlock[0].includes('var(--stone-1') && charRowBlock[0].includes('var(--stone-edge'), '.lesson-char-row must bind to --stone-1/--stone-edge');
  const stageBadgeBlock = lessonsCss.match(/\.adaptive-stage-badge\s*\{[^}]*\}/);
  assert.ok(stageBadgeBlock && stageBadgeBlock[0].includes('var(--gold-bright') && stageBadgeBlock[0].includes('var(--accent-soft'), '.adaptive-stage-badge must bind to active accent tokens');
  assert.ok(typingCss.includes('background:var(--stone-2, #121214);'), '.board-wrap must bind to --stone-2');
  const afhExpBlock = baseCss.match(/\.afh-explanation\s*\{[^}]*\}/);
  assert.ok(afhExpBlock && afhExpBlock[0].includes('var(--gold-bright') && afhExpBlock[0].includes('var(--accent-soft'), '.afh-explanation must bind to active accent tokens');
});
