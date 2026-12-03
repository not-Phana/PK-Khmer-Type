const fs = require('fs');
const path = require('path');

const src = fs.readFileSync('index.html', 'utf8');

function buildReiHtml(isSubdir = false) {
  let html = src;

  // 1. Fix asset links if in subdir
  if (isSubdir) {
    html = html.replace(/href="css\//g, 'href="../css/');
    html = html.replace(/src="js\//g, 'src="../js/');
    html = html.replace(/src="data\//g, 'src="../data/');
    html = html.replace(/src="logo\.svg"/g, 'src="../logo.svg"');
    html = html.replace(/href="logo\.svg"/g, 'href="../logo.svg"');
    html = html.replace(/href="manifest\.json"/g, 'href="../manifest.json"');
    html = html.replace(/_m\.href\s*=\s*'manifest\.json'/g, "_m.href = '../manifest.json'");
    html = html.replace(/register\('\.\/sw\.js'\)/g, "register('../sw.js')");
    html = html.replace(/href="icon-/g, 'href="../icon-');
    html = html.replace(/href="welcome\.html"/g, 'href="../welcome.html"');
    html = html.replace(/href="dashboard\.html"/g, 'href="../dashboard.html"');
    html = html.replace(/href="Documents\//g, 'href="../Documents/');
    html = html.replace(/src="assets\//g, 'src="../assets/');
  }

  // 2. Title & Rei Flag Meta
  html = html.replace(
    /<title>.*?<\/title>/,
    `<title>PK Khmer Type Rei — Cambodian & English Typing Tutor</title>\n  <script>window.__IS_REI__ = true; window.__IS_REI_SUBDIR__ = ${isSubdir ? 'true' : 'false'};</script>`
  );
  html = html.replace(/<html\s+lang="en"\s+class="([^"]*)"/, '<html lang="en" class="is-rei $1"');
  html = html.replace('<body', '<body class="is-rei"');

  // Favicon update for Rei
  html = html.replace(/<link rel="icon" type="image\/svg\+xml" href="logo\.svg">/, '<link rel="icon" type="image/svg+xml" href="' + (isSubdir ? '../' : '') + 'assets/rei-logo.svg">');

  // 3. Top Actions Toolbar & Side Docks Removal (Matching User Images 1, 3, 5)
  // Replaces from <div class="top-actions" through </aside> (removing top buttons, #profileSidebar, and #guideDock)
  const topActionsAndDocksRegex = /<div class="top-actions" role="toolbar"[\s\S]*?<\/aside>/;
  const newTopActions = `<div class="top-actions" role="toolbar" aria-label="Rei Command Bar">
  <!-- Group 0: Brand Crest & Studio Switcher -->
  <a href="${isSubdir ? '../index.html' : 'index.html'}" class="rei-brand-link" title="PK Khmer Type Rei — Switch to Studio Mode" aria-label="PK Khmer Type Rei">
    <img src="${isSubdir ? '../' : ''}assets/rei-logo.svg" width="22" height="22" alt="Rei" class="rei-brand-logo-img">
    <span class="rei-brand-text">REI <span class="rei-brand-glyph">រៀន</span></span>
  </a>

  <div class="top-actions-divider" aria-hidden="true"></div>

  <!-- Group 1: Workspace Tools -->
  <div class="top-actions-group" role="group" aria-label="Workspace Tools">
    <button id="focusModeBtn" class="focus-mode-btn" aria-label="Toggle Focus Mode" title="Focus Mode (Hide distractions, Alt+F)"><svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/></svg> <span class="focus-btn-text i18n-t" data-en="Focus" data-km="ផ្ដោត">Focus</span> <kbd class="focus-kbd-badge">Alt+F</kbd></button>
    <button id="tipsModalBtn" class="top-action-btn tips-modal-btn pro-tips-highlight-btn" title="Touch-Typing &amp; Khmer Mastery Tips (Alt+T)" aria-label="Open Mastery Tips"><svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg> <span class="i18n-t" data-en="Pro Tips" data-km="គន្លឹះ">Pro Tips</span> <kbd class="top-lang-kbd" aria-hidden="true">Alt+T</kbd></button>
  </div>

  <div class="top-actions-divider" aria-hidden="true"></div>

  <!-- Group 2: Preferences (Language, Sound, Wallpaper, Dark/Light Theme) -->
  <div class="top-actions-group" role="group" aria-label="Preferences and Status">
    <button id="topLangToggleBtn" class="top-action-btn lang-toggle-btn" aria-label="Translate English to Khmer" title="Translate English ⇄ Khmer (Alt+L)">
      <span class="lang-switch-capsule" aria-hidden="true">
        <span class="lang-capsule-tag en active" id="topLangBadgeEn">EN</span>
        <span class="lang-capsule-arrow">
          <svg class="pk-icon" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"/></svg>
        </span>
        <span class="lang-capsule-tag km" id="topLangBadgeKm">ខ្មែរ</span>
      </span>
      <span id="topLangToggleLabel" class="top-lang-text-accessible">Translate to Khmer</span>
      <kbd class="top-lang-kbd" aria-hidden="true">Alt+L</kbd>
    </button>
    <button id="soundToggle" class="top-action-btn sound-toggle-btn on" aria-pressed="true" title="Toggle Mechanical Key Sound"><svg class="pk-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg> <span class="i18n-t" data-en="Key sound" data-km="សំឡេងគ្រាប់ចុច">Key sound</span></button>
    <button id="reiWallpaperBtn" class="top-action-btn wallpaper-toggle-btn" title="Choose or Upload Wallpaper" aria-label="Change Background Wallpaper">
      <svg class="pk-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
      <span class="i18n-t" data-en="Wallpaper" data-km="ផ្ទាំងរូបភាព">Wallpaper</span>
    </button>
    <button id="reiThemeToggleBtn" class="top-action-btn theme-toggle-btn" title="Change Color: Toggle Dark and Light Mode" aria-label="Change Color Theme">
      <svg class="pk-icon" id="reiThemeIcon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
      <span class="i18n-t" id="reiThemeText" data-en="Light" data-km="ពន្លឺ">Light</span>
    </button>
    <button id="projectScaleBtnRei" class="top-action-btn scale-telemetry-btn" title="Inspect Project Scale &amp; Engine Scope (250K+ LOC)" aria-label="Open Project Scale Telemetry">
      <svg class="pk-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V10M18 20V4M6 20v-4"/></svg>
      <span>250K LOC</span>
    </button>
  </div>
</div>`;
  html = html.replace(topActionsAndDocksRegex, newTopActions);

  // 4. Hero Title: Add Rei Crest Logo & Rei Badge
  html = html.replace(
    /(<div class="site-crest-icon"[^>]*>[\s\S]*?<img src=")[^"]*(" alt="PK Khmer Type Official Crest Logo"[^>]*>)/,
    `$1${isSubdir ? '../' : ''}assets/rei-logo.svg$2`
  );
  html = html.replace(
    /PK Khmer Type <a[^>]*class="hero-edition-tag[^"]*"[^>]*>[\s\S]*?<\/a>/,
    `PK Khmer Type <a href="${isSubdir ? '../index.html' : 'index.html'}" class="hero-edition-tag rei hero-edition-switch" id="heroEditionSwitch" title="Switch to PK Khmer Type Studio Pro" aria-label="PK Khmer Type Rei — Switch to PK Khmer Type Studio Pro"><span class="hero-edition-label">Rei</span><svg class="hero-edition-switch-icon" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l4 4-4 4"/><path d="M20 7H4"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h16"/></svg></a>`
  );
  html = html.replace(
    '<span class="pk-mdg-brand-name">PK KHMER TYPE STUDIO PRO</span>',
    '<span class="pk-mdg-brand-name">PK KHMER TYPE REI</span>'
  );

  // 5. Cleanly structure #lessonStrip in initial HTML with Stage Rail and 0 leaked static mockup cards
  const initialReiLessonStrip = `<div class="lesson-strip notranslate" id="lessonStrip" translate="no">
  <div class="rei-how-to-use-guide" id="reiHowToUseGuide" hidden>
    <div class="rei-htu-step"><span class="rei-htu-num">1</span><span class="rei-htu-main">Pick Stage</span></div>
    <div class="rei-htu-step"><span class="rei-htu-num">2</span><span class="rei-htu-main">Choose Drill</span></div>
    <div class="rei-htu-step"><span class="rei-htu-num">3</span><span class="rei-htu-main">Type by Guide</span></div>
  </div>
  <div class="rei-strip-stages-wrap" id="reiStripStagesWrap">
    <button type="button" class="rei-stage-scroll-btn prev" id="reiStageScrollPrev" aria-label="Scroll stages left" title="Scroll left">
      <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
    </button>
    <div class="rei-strip-stages-bar" id="reiStripStagesBar" tabindex="0" role="region" aria-label="Stages rail">
      <button type="button" class="rei-stage-btn active" data-stage="1" title="Stage 1: Home Row Anchors &amp; Vowels">1. Home Row</button>
      <button type="button" class="rei-stage-btn locked" data-stage="2" aria-disabled="true" title="Stage 2: Top Row Reaches">2. Top Row</button>
      <button type="button" class="rei-stage-btn locked" data-stage="3" aria-disabled="true" title="Stage 3: Bottom Row Reaches">3. Bottom Row</button>
      <button type="button" class="rei-stage-btn locked" data-stage="4" aria-disabled="true" title="Stage 4: Shift Consonants &amp; Vowels">4. Shift Keys</button>
      <button type="button" class="rei-stage-btn locked" data-stage="5" aria-disabled="true" title="Stage 5: Subscripts &amp; Diacritics">5. Subscripts</button>
      <button type="button" class="rei-stage-btn locked" data-stage="6" aria-disabled="true" title="Stage 6: Word Practice">6. Words</button>
      <button type="button" class="rei-stage-btn locked" data-stage="7" aria-disabled="true" title="Stage 7: Sentences &amp; Flow">7. Flow</button>
      <button type="button" class="rei-stage-btn" data-stage="all" title="View All Lessons">All (222)</button>
    </div>
    <button type="button" class="rei-stage-scroll-btn next" id="reiStageScrollNext" aria-label="Scroll stages right" title="Scroll right">
      <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
    </button>
  </div>
  <div class="rei-stage-tip-banner" id="reiStageTipBanner">
    <div class="rst-header">
      <svg class="pk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>
      <span class="rst-title" id="reiStageTipTitle">Stage 1 · Home Row Foundation</span>
    </div>
    <p class="rst-desc" id="reiStageTipDesc">Anchor Left Index on F (ថ) and Right Index on J (ញ). Return fingers to home keys after every stroke without looking down.</p>
  </div>
</div>`;

  html = html.replace(
    /(<div class="lesson-strip notranslate" id="lessonStrip" translate="no">)[\s\S]*?(<p id="lessonUnavailableNote")/i,
    `${initialReiLessonStrip}\n\n$2`
  );

  
  // 5b. Interactive Live Finger Reach Guidance HUD in Lesson Panel
  html = html.replace(
    '<div class="lesson-char-row" id="lessonCharRow"></div>',
    `<div class="rei-finger-reach-hud" id="reiFingerReachHud" aria-live="polite">
      <span class="rei-reach-dot rest"></span>
      <span class="rei-reach-label">Home Row Resting (Index anchors on F & J)</span>
    </div>
    <div class="lesson-char-row" id="lessonCharRow"></div>`
  );

  // 6. Wallpaper Modal Enhancements:
  // Add Upload Image button into wallpaper-input-deck
  const uploadDeckBtn = `<input type="file" id="modalWallpaperFileInput" accept="image/*" style="display:none;">
      <button type="button" class="wallpaper-upload-btn" id="modalUploadWallpaperBtn" title="Upload local image from computer">
        <svg class="pk-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        <span class="i18n-t" data-en="Upload Photo" data-km="ផ្ទុកឡើង">Upload Photo</span>
      </button>`;
  html = html.replace(
    '<button type="button" class="wallpaper-apply-btn" id="wallpaperApplyBtn">',
    `${uploadDeckBtn}\n      <button type="button" class="wallpaper-apply-btn" id="wallpaperApplyBtn">`
  );

  // Add Reset Default button into wallpaper-modal-footer
  const resetFooterBtn = `<button type="button" class="modal-secondary-btn danger" id="wallpaperModalResetBtn" title="Remove wallpaper and restore default background">
          <svg class="pk-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
          <span class="i18n-t" data-en="Reset Default" data-km="លុបផ្ទាំងរូបភាព">Reset Default</span>
        </button>`;
  html = html.replace(
    '<button type="button" class="modal-secondary-btn" id="wallpaperModalCancelBtn">',
    `${resetFooterBtn}\n        <button type="button" class="modal-secondary-btn" id="wallpaperModalCancelBtn">`
  );

  // 7. Remove Chassis Buttons: Dashboard STATS, Documents DOCS, 3D Studio 3D (Matching User Image 5)
  const chassisActionsRegex = /<div class="chassis-actions">[\s\S]*?<\/div>/;
  html = html.replace(chassisActionsRegex, '<div class="chassis-actions"></div>');

  // 8. Remove Lower Toolbar (Matching User Image 2)
  const toolbarRegex = /<div class="toolbar">[\s\S]*?<\/div>/;
  html = html.replace(toolbarRegex, '<!-- Lower toolbar omitted in Rei — Key Sound moved to Top Command Bar -->');

  // 8.1 Customize Quick Guide Hint copy for Rei Tutor
  const reiOldHintPattern = /<p class="hint i18n-t"[\s\S]*?<\/p>/;
  const reiNewHint = `<p class="hint i18n-t" data-en="Pick a layout above: the &lt;b&gt;Khmer Keyboard Layout&lt;/b&gt;, the official &lt;b&gt;Khmer NiDA Keyboard&lt;/b&gt;, or plain &lt;b&gt;English (US)&lt;/b&gt;. Blank keys carry no mapping on that layer — just like the real thing. Pick a &lt;b&gt;Stage&lt;/b&gt; and &lt;b&gt;Drill&lt;/b&gt; above to master touch-typing step-by-step." data-km="ជ្រើសរើសប្លង់ខាងលើ៖ &lt;b&gt;ប្លង់ក្តារចុចខ្មែរ&lt;/b&gt; ជាផ្លូវការ &lt;b&gt;ក្តារចុចខ្មែរ និដា&lt;/b&gt; ឬ &lt;b&gt;English (US)&lt;/b&gt; សុទ្ធ។ គ្រាប់ចុចទទេគ្មានតម្លៃលើស្រទាប់នោះទេ — ដូចក្តារចុចពិតដែរ។ ជ្រើសរើស &lt;b&gt;ដំណាក់កាល&lt;/b&gt; និង &lt;b&gt;លំហាត់&lt;/b&gt; ខាងលើ ដើម្បីហ្វឹកហាត់វាយអក្សរមួយជំហានម្តងៗ។">Pick a layout above: the <b>Khmer Keyboard Layout</b>, the official <b>Khmer NiDA Keyboard</b>, or plain <b>English (US)</b>. Blank keys carry no mapping on that layer — just like the real thing. Pick a <b>Stage</b> and <b>Drill</b> above to master touch-typing step-by-step.</p>`;
  html = html.replace(reiOldHintPattern, reiNewHint);


  // 9. Remove Site Footer and AI Alliance Box (Matching User Image 4)
  const footerRegex = /<footer class="site-footer" id="siteFooter">[\s\S]*?<\/footer>/;
  const newFooter = `<footer class="site-footer" style="margin-top: 32px; padding: 20px; text-align: center; color: var(--ink-dim); font-size: 0.82rem; border-top: 1px solid var(--line, rgba(255,255,255,0.12));">
    <span>PK Khmer Type Rei · Traditional Touch-Typing Tutor</span>
    <span style="margin: 0 10px; opacity: 0.4;">·</span>
    <button type="button" id="projectScaleBtnReiFooter" class="rei-scale-btn" style="background:none; border:none; color: var(--gold-bright, var(--gold, #ffd166)); cursor:pointer; font-size: 0.8rem; text-decoration: underline;">Scale: 250K+ LOC (412 Files · 199 Tests)</button>
    <span style="margin: 0 10px; opacity: 0.4;">·</span>
    <a href="${isSubdir ? '../index.html' : 'index.html'}" style="color: var(--gold); text-decoration: none; font-weight: 600;">Switch to Full Studio</a>
  </footer>`;
  html = html.replace(footerRegex, newFooter);

  // 10. Cleanly Remove pkCollaboratorsModal without leaving unbalanced divs
  const cleanCollabRegex = /<div class="modal-backdrop" id="pkCollaboratorsModal"[\s\S]*?(?=<!-- ================= Khmer NiDA Keyboard Guide & Download Modal)/;
  html = html.replace(cleanCollabRegex, '');

  // 11. Inject Dedicated Rei Responsive Styles in Head
  const reiCss = `
  <!-- PK Khmer Type Rei Dedicated Responsive Tutor Styles -->
  <style id="reiDedicatedStyles">
    /* Remove any leftover side drawers or floating widgets */
    #guideDock, .guide-dock, #profileSidebar, .profile-sidebar {
      display: none !important;
    }

    /* Sleek, Compact Top Actions Bar */
    .top-actions {
      padding: 3px 6px !important;
      gap: 4px !important;
    }
    .top-actions .top-actions-group {
      gap: 3px !important;
    }
    .top-actions button,
    .top-actions a.top-action-btn {
      height: 28px !important;
      min-height: 28px !important;
      padding: 0 8px !important;
      font-size: 0.71rem !important;
      gap: 5px !important;
    }
    .top-actions button .pk-icon,
    .top-actions a.top-action-btn .pk-icon {
      width: 13px !important;
      height: 13px !important;
    }
    .top-actions .focus-kbd-badge,
    .top-actions .top-lang-kbd {
      font-size: 0.58rem !important;
      padding: 1px 4px !important;
      border-radius: 4px !important;
    }
    .top-actions .top-actions-divider {
      height: 16px !important;
      margin: 0 1px !important;
    }

    /* Rei Header Brand Crest Link */
    .rei-brand-link {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 2px 8px 2px 5px;
      background: var(--accent-soft, rgba(255, 209, 102, 0.1));
      border: 1px solid var(--accent-border, rgba(255, 209, 102, 0.28));
      border-radius: 6px;
      text-decoration: none;
      color: inherit;
      transition: all 0.2s ease;
      cursor: pointer;
      height: 28px;
      flex-shrink: 0;
    }
    .rei-brand-link:hover {
      background: var(--accent-soft, rgba(255, 209, 102, 0.18));
      border-color: var(--gold, #ffd166);
      transform: translateY(-1px);
      box-shadow: 0 4px 12px var(--accent-glow, rgba(255, 209, 102, 0.2));
    }
    .rei-brand-logo-img {
      width: 18px;
      height: 18px;
      display: block;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));
    }
    .rei-brand-text {
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: var(--gold-bright, var(--gold, #ffd166));
    }
    .rei-brand-glyph {
      font-family: 'Noto Serif Khmer', 'Khmer OS Battambang', serif;
      font-weight: 600;
      color: #38bdf8;
      margin-left: 2px;
    }
    html.theme-light .rei-brand-link,
    html.theme-sepia .rei-brand-link {
      background: var(--accent-soft);
      border-color: var(--accent-border);
    }
    html.theme-light .rei-brand-text {
      color: #92400e;
    }
    html.theme-light .rei-brand-glyph {
      color: #0369a1;
    }
    html.theme-sepia .rei-brand-text {
      color: #7c2d12;
    }
    html.theme-sepia .rei-brand-glyph {
      color: #0e7490;
    }
    html.theme-glass .rei-brand-link {
      background: rgba(15, 23, 42, 0.72);
      border-color: rgba(255, 255, 255, 0.26);
    }
    html.theme-glass .rei-brand-text {
      color: #7dd3fc;
    }
    html.theme-glass .rei-brand-glyph {
      color: #e0f2fe;
    }

    /* Expandable Luxury Sidebar for Rei */
    .is-rei #lessonStrip.expanded,
    .is-rei .lesson-strip.expanded {
      width: min(94vw, 680px) !important;
    }
    .is-rei .lesson-strip.expanded .lesson-level-list {
      display: grid !important;
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      gap: 8px !important;
    }

    /* Desktop View (>= 1024px): Retain native right sidebar layout with centered main deck */
    @media(min-width: 1024px) {
      body.is-rei {
        padding-right: 375px !important;
        box-sizing: border-box !important;
        transition: padding-right 0.22s ease !important;
      }
      body.is-rei.strip-expanded {
        padding-right: min(94vw, 710px) !important;
      }
      .is-rei #lessonStrip,
      .is-rei .lesson-strip {
        position: fixed !important;
        right: 16px !important;
        top: 76px !important;
        bottom: 16px !important;
        width: 345px !important;
        max-height: calc(100vh - 92px) !important;
        margin: 0 !important;
        z-index: 60 !important;
        border-radius: 8px !important;
        overflow-y: auto !important;
        overflow-x: hidden !important;
        background: var(--glass-surface, var(--stone-1, rgba(14, 18, 36, 0.96))) !important;
        border: 1px solid var(--accent-border, var(--line)) !important;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35), 0 0 0 1px var(--accent-soft, rgba(255, 209, 102, 0.12)) !important;
        backdrop-filter: blur(18px) saturate(145%) !important;
        -webkit-backdrop-filter: blur(18px) saturate(145%) !important;
        display: flex !important;
        flex-direction: column !important;
        transition: width 0.22s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.22s ease !important;
      }
      .is-rei .top-actions {
        max-width: 960px !important;
        margin: 0 auto 10px !important;
      }
      .is-rei .hero {
        margin-top: 10px !important;
        margin-bottom: 8px !important;
      }
      .is-rei .hero-tagline,
      .is-rei .profile-credit {
        display: none !important;
      }
      .is-rei .kb-layout-shelf {
        margin: 8px auto !important;
      }
      .is-rei .kb-stats-shelf {
        margin: 8px auto !important;
      }
      .is-rei .kb-layer-shelf {
        margin: 8px auto !important;
      }
      .is-rei .manuscript {
        max-width: 960px !important;
        margin: 10px auto !important;
      }
      .is-rei .board-wrap {
        max-width: 960px !important;
        margin: 0 auto 155px auto !important;
        transition: margin-bottom .28s cubic-bezier(.16,1,.3,1) !important;
      }
      html.hands-guide-off .is-rei .board-wrap,
      .is-rei .board-wrap.hands-hidden {
        margin: 0 auto 24px auto !important;
      }
      .is-rei .pro-tips-banner-card {
        margin: 0 auto 16px auto !important;
      }
      .is-rei .lesson-panel {
        width: min(92vw, 840px) !important;
        max-width: min(100%, 840px) !important;
        margin: 12px auto 12px !important;
        padding: 15px 22px 14px;
      }
      .is-rei .lesson-top { gap: 12px; }
      .is-rei .lesson-top-left { gap: 10px; }
      .is-rei .lesson-live-indicator { padding: 3px 9px 3px 8px; }
      .is-rei .lli-text { font-size: 0.62rem; letter-spacing: 0.08em; }
      .is-rei .lesson-deck-title { font-size: 0.96rem; letter-spacing: 0.04em; }
      .is-rei .lesson-top-right { gap: 7px; }
      .is-rei .lesson-quick-btn { padding: 5px 11px; font-size: 0.74rem; }
      .is-rei .lesson-counter-capsule { padding: 4px 11px; font-size: 0.8rem; }
      .is-rei .lesson-stats { gap: 8px; padding-top: 10px; }
      .is-rei .stat-pod { padding: 5px 11px; gap: 6px; }
      .is-rei .stat-pod-icon { width: 14px; height: 14px; }
      .is-rei .stat-pod-body { gap: 5px; }
      .is-rei .stat-pod-title { font-size: 0.61rem; letter-spacing: 0.05em; }
      .is-rei .stat-pod-num { font-size: 0.88rem; }
      .is-rei #lessonExitBtn,
      .is-rei .lesson-exit-tactical-btn { padding: 6px 13px; font-size: 0.69rem; letter-spacing: 0.04em; }
      .is-rei .lesson-panel:not([hidden]) {
        display: block !important;
      }
      html.focus-mode .is-rei .board-wrap,
      html.focus-mode.is-rei .board-wrap {
        max-width: min(100%, 820px) !important;
        margin: 0 auto 14px auto !important;
      }
      html.focus-mode .is-rei .lesson-panel,
      html.focus-mode.is-rei .lesson-panel {
        max-width: min(100%, 780px) !important;
        margin: 6px auto 10px auto !important;
      }
    }

    /* Tablet and Mobile (< 1024px) */
    @media(max-width: 1023px) {
      body.is-rei {
        padding-right: 0 !important;
      }
      .is-rei #lessonStrip,
      .is-rei .lesson-strip {
        position: relative !important;
        right: auto !important;
        top: auto !important;
        width: 100% !important;
        max-width: 960px !important;
        margin: 16px auto !important;
      }
    }

    
    /* Focus Mode: Cool Ergonomic Cyber Lessons Bar (Available for Learning) */
    html.focus-mode body.is-rei,
    html.focus-mode.is-rei body {
      padding-right: 375px !important;
      box-sizing: border-box !important;
    }
    @media(max-width: 1023px) {
      html.focus-mode body.is-rei,
      html.focus-mode.is-rei body {
        padding-right: 0 !important;
      }
    }
    html.focus-mode #lessonStrip,
    html.focus-mode .lesson-strip,
    html.focus-mode .is-rei #lessonStrip,
    html.focus-mode .is-rei .lesson-strip {
      display: flex !important;
      visibility: visible !important;
      opacity: 0.98 !important;
      width: 355px !important;
      max-height: calc(100vh - 92px) !important;
      border-radius: 8px !important;
      background: var(--glass-surface, var(--stone-1, rgba(14, 18, 38, 0.96))) !important;
      border: 1px solid var(--accent-border, var(--line)) !important;
      box-shadow: 0 16px 45px rgba(0, 0, 0, 0.45), 0 0 24px var(--accent-soft, rgba(255, 209, 102, 0.14)) !important;
      backdrop-filter: blur(20px) saturate(150%) !important;
      -webkit-backdrop-filter: blur(20px) saturate(150%) !important;
      transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease !important;
    }
    html.focus-mode #lessonStrip.dock-collapsed,
    html.focus-mode .lesson-strip.dock-collapsed {
      transform: translateX(calc(100% + 24px)) !important;
      opacity: 0 !important;
      pointer-events: none !important;
    }

    /* Active Target Key Pulse Animation */
    @keyframes rei-target-pulse {
      0%, 100% {
        box-shadow: 0 0 0 0 var(--accent-glow, rgba(255, 209, 102, 0.7)), 0 0 12px var(--accent-glow, rgba(255, 209, 102, 0.5));
      }
      50% {
        box-shadow: 0 0 0 5px rgba(255, 209, 102, 0), 0 0 20px var(--accent-glow, rgba(255, 209, 102, 0.85));
      }
    }
    .is-rei .key.lesson-target,
    .is-rei .key.active-target {
      animation: rei-target-pulse 1.3s infinite cubic-bezier(0.4, 0, 0.6, 1) !important;
      border-color: var(--gold, #ffd166) !important;
      color: var(--gold-bright, var(--gold, #ffd166)) !important;
      z-index: 4 !important;
    }

    /* Live Finger Reach HUD */
    .rei-finger-reach-hud {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      padding: 6px 15px;
      margin: 0 auto 10px;
      max-width: 720px;
      background: var(--glass-surface, var(--stone-1, rgba(14, 18, 36, 0.92)));
      border: 1px solid var(--accent-border, var(--line));
      border-radius: 6px;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.24);
      font-size: 0.82rem;
      letter-spacing: 0.02em;
      color: var(--ink, #f8fafc);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      transition: all 0.15s ease;
    }
    .rei-reach-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .rei-reach-dot.rest {
      background: var(--ink-dim, #94a3b8);
    }
    .rei-reach-finger {
      font-weight: 700;
    }
    .rei-reach-arrow {
      color: var(--ink-dim, #94a3b8);
      opacity: 0.8;
    }
    .rei-reach-key-badge {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--stone-2, rgba(255, 255, 255, 0.12));
      border: 1px solid var(--line, rgba(255, 255, 255, 0.2));
      font-family: var(--font-mono, monospace);
      font-weight: 700;
      color: var(--gold-bright, var(--gold, #ffd166));
    }
    .rei-reach-shift {
      color: #f472b6;
      font-size: 0.74rem;
    }
    html.theme-light .rei-reach-shift,
    html.theme-sepia .rei-reach-shift {
      color: #be185d;
    }
    .rei-reach-char {
      font-family: var(--font-khmer, sans-serif);
      font-size: 1.06rem;
      font-weight: 700;
      color: var(--ink, #ffffff);
      margin-left: 2px;
    }
    .rei-reach-action {
      font-size: 0.75rem;
      color: var(--ink-dim, #94a3b8);
      font-style: italic;
    }

    
/* Easy-To-Use 3-Step Guide */
.rei-how-to-use-guide {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 10px;
  background: var(--accent-soft, rgba(255, 209, 102, 0.05));
  border-bottom: 1px solid var(--accent-border, rgba(255, 209, 102, 0.15));
  font-size: 0.72rem;
  flex-shrink: 0;
}
.rei-htu-step {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.rei-htu-num {
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: var(--accent-soft, rgba(255, 209, 102, 0.2));
  color: var(--gold-bright, var(--gold, #ffd166));
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.65rem;
  flex-shrink: 0;
}
.rei-htu-step.active .rei-htu-num {
  background: var(--gold, #ffd166);
  color: var(--accent-text, #0f172a);
}
.rei-htu-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  overflow: hidden;
}
.rei-htu-main {
  font-weight: 700;
  color: var(--ink, #f1f5f9);
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
.rei-htu-sub {
  font-size: 0.62rem;
  color: var(--ink-dim, #94a3b8);
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
.rei-htu-arrow {
  color: var(--ink-dim, #94a3b8);
  opacity: 0.6;
  flex-shrink: 0;
}

/* Stage Tip Banner Progress and Quick Action */
.rst-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 3px;
}
.rst-progress-pill {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 8px;
  background: var(--accent-soft, rgba(255, 209, 102, 0.18));
  color: var(--gold-bright, var(--gold, #ffd166));
  white-space: nowrap;
  flex-shrink: 0;
}
.rst-progress-track {
  width: 100%;
  height: 4px;
  background: var(--stone-2, rgba(255, 255, 255, 0.12));
  border-radius: 2px;
  margin: 6px 0 8px;
  overflow: hidden;
}
.rst-progress-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--gold, #ffd166) 0%, var(--success-ink, #10b981) 100%);
  border-radius: 2px;
  transition: width 0.3s ease;
}
.rst-action-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  flex-wrap: wrap;
}
.rst-quick-start-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 6px;
  background: linear-gradient(135deg, var(--gold-bright, #ffd166) 0%, var(--gold, #f59e0b) 100%);
  color: var(--accent-text, #0f172a);
  border: none;
  font-weight: 700;
  font-size: 0.72rem;
  cursor: pointer;
  box-shadow: 0 2px 6px var(--accent-glow, rgba(245, 158, 11, 0.35));
  transition: all 0.15s ease;
}
.rst-quick-start-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 10px var(--accent-glow, rgba(245, 158, 11, 0.5));
}
.rst-done-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--success-ink, #10b981);
}
.rst-advance-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 6px;
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: #ffffff;
  border: none;
  font-weight: 700;
  font-size: 0.72rem;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(16, 185, 129, 0.35);
  transition: all 0.15s ease;
}
.rst-advance-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 10px rgba(16, 185, 129, 0.5);
}

/* Next Recommended Drill Highlight */
.lesson-card.next-recommended {
  border: 1.5px solid var(--success-ink, #10b981) !important;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.14) 0%, var(--stone-1, rgba(14, 18, 36, 0.95)) 100%) !important;
  box-shadow: 0 0 16px rgba(16, 185, 129, 0.24) !important;
  position: relative;
}
.rei-next-tag {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 0.6rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  padding: 1px 5px;
  border-radius: 4px;
  background: #047857;
  color: #ffffff;
  vertical-align: middle;
}
.rei-card-start-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  padding: 3px 8px;
  border-radius: 5px;
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: #ffffff;
  border: none;
  font-size: 0.68rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(5, 150, 105, 0.4);
  transition: all 0.12s ease;
}
.rei-card-start-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 3px 8px rgba(5, 150, 105, 0.6);
}

/* Stage Complete Card */
.rei-stage-complete-card {
  margin: 10px 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.35);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.rscc-text {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.74rem;
  color: var(--ink);
}
.rscc-text svg {
  color: var(--success-ink, #10b981);
  flex-shrink: 0;
}
.rscc-sub {
  font-size: 0.68rem;
  color: var(--ink-dim, #94a3b8);
}

/* Light & Sepia Mode Overrides for Next Recommended and Guide */
html.theme-light .rei-how-to-use-guide {
  background: #f8fafc !important;
  border-bottom: 1px solid #e2e8f0 !important;
}
html.theme-sepia .rei-how-to-use-guide {
  background: #f5ebd6 !important;
  border-bottom: 1px solid #d5c4a3 !important;
}
html.theme-light .rei-htu-main {
  color: #0f172a !important;
}
html.theme-sepia .rei-htu-main {
  color: #2c1b0c !important;
}
html.theme-light .rei-htu-num {
  background: #e2e8f0 !important;
  color: #475569 !important;
}
html.theme-sepia .rei-htu-num {
  background: #e5d6ba !important;
  color: #523920 !important;
}
html.theme-light .rei-htu-step.active .rei-htu-num {
  background: #b45309 !important;
  color: #ffffff !important;
}
html.theme-sepia .rei-htu-step.active .rei-htu-num {
  background: #9a3412 !important;
  color: #ffffff !important;
}
html.theme-light .rst-progress-pill {
  background: #fef3c7 !important;
  color: #92400e !important;
}
html.theme-sepia .rst-progress-pill {
  background: #f3e0b8 !important;
  color: #7c2d12 !important;
}
html.theme-light .rst-progress-track {
  background: #e2e8f0 !important;
}
html.theme-sepia .rst-progress-track {
  background: #e5d6ba !important;
}
html.theme-light .lesson-card.next-recommended {
  border: 1.5px solid #047857 !important;
  background: linear-gradient(135deg, #ecfdf5 0%, #ffffff 100%) !important;
  box-shadow: 0 4px 14px rgba(4, 120, 87, 0.18) !important;
}
html.theme-sepia .lesson-card.next-recommended {
  border: 1.5px solid #15803d !important;
  background: linear-gradient(135deg, #f0f7e6 0%, #faf4e8 100%) !important;
  box-shadow: 0 4px 14px rgba(21, 128, 61, 0.16) !important;
}
html.theme-light .rei-stage-complete-card,
html.theme-sepia .rei-stage-complete-card {
  background: #ecfdf5 !important;
  border-color: #86efac !important;
}
html.theme-light .rscc-text,
html.theme-sepia .rscc-text {
  color: #064e3b !important;
}
html.theme-light .rscc-sub,
html.theme-sepia .rscc-sub {
  color: #047857 !important;
}

    /* Stage Pedagogical Tip Banner */
    .rei-stage-tip-banner {
      margin: 8px 10px 4px;
      padding: 8px 12px;
      background: var(--accent-soft, rgba(255, 209, 102, 0.08));
      border: 1px solid var(--accent-border, rgba(255, 209, 102, 0.22));
      border-radius: 8px;
      font-size: 0.76rem;
      line-height: 1.45;
      color: var(--ink);
      flex-shrink: 0;
    }
    .rst-header {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: 700;
      font-size: 0.72rem;
      color: var(--gold-bright, var(--gold, #ffd166));
      margin-bottom: 3px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .rst-desc {
      margin: 0;
      color: var(--ink-dim, #cbd5e1);
      font-size: 0.74rem;
    }
    .rei-stage-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-left: 4px;
      padding: 1px 5px;
      font-size: 0.65rem;
      font-weight: 700;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.15);
      color: inherit;
    }
    .rei-stage-badge.check {
      background: #047857;
      color: #ffffff;
      padding: 1px 4px;
    }

    html.theme-light .rei-finger-reach-hud {
      background: rgba(255, 255, 255, 0.96) !important;
      border: 1px solid #cbd5e1 !important;
      box-shadow: 0 3px 10px rgba(15, 23, 42, 0.06) !important;
      color: #0f172a !important;
    }
    html.theme-light .rei-reach-arrow {
      color: #475569 !important;
      opacity: 1 !important;
    }
    html.theme-light .rei-reach-key-badge {
      background: #f1f5f9 !important;
      border-color: #cbd5e1 !important;
      color: #0f172a !important;
    }
    html.theme-light .rei-reach-char {
      color: #0f172a !important;
    }
    html.theme-light .rei-reach-action {
      color: #475569 !important;
    }
    html.theme-sepia .rei-finger-reach-hud {
      background: rgba(250, 244, 232, 0.96) !important;
      border: 1px solid #ccbc9e !important;
      box-shadow: 0 3px 10px rgba(44, 27, 12, 0.08) !important;
      color: #2c1b0c !important;
    }
    html.theme-sepia .rei-reach-arrow {
      color: #6e5033 !important;
      opacity: 1 !important;
    }
    html.theme-sepia .rei-reach-key-badge {
      background: #efe3cc !important;
      border-color: #ccbc9e !important;
      color: #2c1b0c !important;
    }
    html.theme-sepia .rei-reach-char {
      color: #2c1b0c !important;
    }
    html.theme-sepia .rei-reach-action {
      color: #523920 !important;
    }
    /* Smoked Frosted Glass for Rei HUD & Sidebar */
    html.theme-glass .rei-finger-reach-hud {
      background: rgba(10, 16, 32, 0.74) !important;
      border: 1px solid rgba(255, 255, 255, 0.24) !important;
      color: #f8fafc !important;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35) !important;
      backdrop-filter: blur(18px) saturate(150%) !important;
      -webkit-backdrop-filter: blur(18px) saturate(150%) !important;
    }
    html.theme-glass .rei-reach-key-badge {
      background: rgba(15, 23, 42, 0.8) !important;
      border-color: rgba(255, 255, 255, 0.25) !important;
      color: #7dd3fc !important;
    }
    html.theme-glass .rei-reach-char {
      color: #ffffff !important;
    }
    html.theme-glass .rei-reach-action {
      color: #cbd5e1 !important;
    }
    html.theme-glass.is-rei #lessonStrip,
    html.theme-glass .is-rei #lessonStrip,
    html.theme-glass.focus-mode #lessonStrip,
    html.theme-glass.focus-mode .is-rei #lessonStrip {
      background: rgba(10, 16, 32, 0.72) !important;
      border: 1px solid rgba(255, 255, 255, 0.24) !important;
      box-shadow: 0 18px 46px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.14) !important;
      backdrop-filter: blur(22px) saturate(155%) !important;
      -webkit-backdrop-filter: blur(22px) saturate(155%) !important;
    }
    html.theme-glass .lesson-card.next-recommended {
      background: linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(12, 20, 38, 0.82) 100%) !important;
    }
    html.theme-temple.is-rei #lessonStrip,
    html.theme-temple .is-rei #lessonStrip,
    html.theme-temple.focus-mode #lessonStrip,
    html.theme-temple.focus-mode .is-rei #lessonStrip {
      background: rgba(26, 19, 12, 0.96) !important;
      border-color: rgba(245, 194, 107, 0.32) !important;
    }
    html.theme-moonlight.is-rei #lessonStrip,
    html.theme-moonlight .is-rei #lessonStrip,
    html.theme-moonlight.focus-mode #lessonStrip,
    html.theme-moonlight.focus-mode .is-rei #lessonStrip {
      background: rgba(11, 18, 38, 0.96) !important;
      border-color: rgba(125, 211, 252, 0.3) !important;
    }
    html.theme-jungle.is-rei #lessonStrip,
    html.theme-jungle .is-rei #lessonStrip,
    html.theme-jungle.focus-mode #lessonStrip,
    html.theme-jungle.focus-mode .is-rei #lessonStrip {
      background: rgba(10, 29, 20, 0.96) !important;
      border-color: rgba(110, 231, 183, 0.3) !important;
    }
    html.theme-sunset.is-rei #lessonStrip,
    html.theme-sunset .is-rei #lessonStrip,
    html.theme-sunset.focus-mode #lessonStrip,
    html.theme-sunset.focus-mode .is-rei #lessonStrip {
      background: rgba(34, 15, 28, 0.96) !important;
      border-color: rgba(251, 146, 160, 0.3) !important;
    }
    html.theme-light .rei-stage-tip-banner {
      background: #fefce8 !important;
      border-color: #fde047 !important;
      color: #713f12 !important;
    }
    html.theme-light .rst-header {
      color: #92400e !important;
    }
    html.theme-light .rst-desc {
      color: #713f12 !important;
    }
    html.theme-sepia .rei-stage-tip-banner {
      background: #f6ead0 !important;
      border-color: #d4b982 !important;
      color: #3d240c !important;
    }
    html.theme-sepia .rst-header {
      color: #7c2d12 !important;
    }
    html.theme-sepia .rst-desc {
      color: #523920 !important;
    }
    html.theme-light .is-rei .key.lesson-target,
    html.theme-light .is-rei .key.active-target {
      border-color: #b45309 !important;
      color: #78350f !important;
      box-shadow: 0 0 0 3px rgba(180, 83, 9, 0.32), 0 4px 12px rgba(180, 83, 9, 0.22) !important;
    }
    html.theme-sepia .is-rei .key.lesson-target,
    html.theme-sepia .is-rei .key.active-target {
      border-color: #9a3412 !important;
      color: #7c2d12 !important;
      box-shadow: 0 0 0 3px rgba(154, 52, 18, 0.32), 0 4px 12px rgba(154, 52, 18, 0.22) !important;
    }

    /* Horizontal Stage Selector Rail with Nav Arrows & Wheel Support */
    .rei-strip-stages-wrap {
      position: relative !important;
      display: flex !important;
      align-items: center !important;
      background: var(--stone-2, rgba(0, 0, 0, 0.25)) !important;
      border-bottom: 1px solid var(--line, rgba(255, 255, 255, 0.08)) !important;
      flex-shrink: 0 !important;
      width: 100% !important;
      box-sizing: border-box !important;
      overflow: hidden !important;
      padding: 4px 6px !important;
      gap: 4px !important;
    }
    .rei-strip-stages-wrap::before,
    .rei-strip-stages-wrap::after {
      display: none !important;
    }
    .rei-stage-scroll-btn {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 26px !important;
      height: 26px !important;
      flex-shrink: 0 !important;
      margin: 0 4px !important;
      border-radius: 50% !important;
      background: var(--stone-1, rgba(255, 255, 255, 0.08)) !important;
      border: 1px solid var(--line, rgba(255, 255, 255, 0.16)) !important;
      color: var(--gold-bright, #ffd166) !important;
      cursor: pointer !important;
      z-index: 6 !important;
      padding: 0 !important;
      transition: all 0.15s ease !important;
    }
    .rei-stage-scroll-btn:hover:not(:disabled) {
      background: var(--accent-soft, rgba(255, 209, 102, 0.22)) !important;
      border-color: var(--gold, rgba(255, 209, 102, 0.5)) !important;
      transform: scale(1.1) !important;
      box-shadow: 0 0 10px var(--accent-glow, rgba(255, 209, 102, 0.35)) !important;
    }
    .rei-stage-scroll-btn:disabled {
      opacity: 0.25 !important;
      cursor: default !important;
      pointer-events: none !important;
    }
    .rei-strip-stages-bar {
      display: flex !important;
      flex-direction: row !important;
      flex-wrap: nowrap !important;
      align-items: center !important;
      gap: 6px !important;
      padding: 6px 4px !important;
      overflow-x: auto !important;
      overflow-y: hidden !important;
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
      -webkit-overflow-scrolling: touch !important;
      scroll-behavior: smooth !important;
      flex: 1 !important;
      min-width: 0 !important;
      cursor: grab !important;
    }
    .rei-strip-stages-bar:active {
      cursor: grabbing !important;
    }
    .rei-strip-stages-bar::-webkit-scrollbar {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
    }
    .rei-stage-btn {
      padding: 5px 11px;
      font-size: 0.72rem;
      font-weight: 600;
      border-radius: 6px;
      background: var(--stone-1, rgba(255, 255, 255, 0.07));
      color: var(--ink);
      border: 1px solid var(--line, rgba(255, 255, 255, 0.12));
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      transition: all 0.15s ease;
    }
    .rei-stage-btn:hover {
      background: var(--accent-soft, rgba(255, 209, 102, 0.18));
      border-color: var(--accent-border, rgba(255, 209, 102, 0.35));
    }
    .rei-stage-btn.locked {
      opacity: 0.58 !important;
      background: var(--stone-2, rgba(15, 23, 42, 0.4)) !important;
      border-color: var(--line, rgba(255, 255, 255, 0.08)) !important;
      color: var(--ink-dim, #94a3b8) !important;
      cursor: not-allowed !important;
    }
    .rei-stage-btn.locked:hover {
      opacity: 0.85 !important;
      background: var(--accent-soft, rgba(245, 158, 11, 0.12)) !important;
      border-color: var(--accent-border, rgba(245, 158, 11, 0.4)) !important;
      color: #ffd166 !important;
    }
    .rei-stage-badge.locked {
      background: var(--accent-soft, rgba(245, 158, 11, 0.18)) !important;
      border: 1px solid var(--accent-border, rgba(245, 158, 11, 0.35)) !important;
      color: #f59e0b !important;
      padding: 1px 5px !important;
    }
    html.theme-light .rei-stage-btn.locked {
      opacity: 0.65 !important;
      background: #f1f5f9 !important;
      border-color: #cbd5e1 !important;
      color: #475569 !important;
    }
    html.theme-sepia .rei-stage-btn.locked {
      opacity: 0.65 !important;
      background: #efe3cc !important;
      border-color: #ccbc9e !important;
      color: #523920 !important;
    }
    html.theme-light .rei-stage-badge.locked,
    html.theme-sepia .rei-stage-badge.locked {
      background: #fef3c7 !important;
      border-color: #d97706 !important;
      color: #92400e !important;
    }
    @keyframes pk-shake {
      0%, 100% { transform: translateX(0); }
      20%, 60% { transform: translateX(-4px); }
      40%, 80% { transform: translateX(4px); }
    }
    .shake {
      animation: pk-shake 0.42s ease !important;
    }

    .rei-stage-btn.active {
      background: var(--gold, #ffd166) !important;
      color: var(--accent-text, #0f172a) !important;
      font-weight: 700 !important;
      border-color: var(--gold, #ffd166) !important;
      box-shadow: 0 2px 8px var(--accent-glow, rgba(255, 209, 102, 0.35));
    }
    html.theme-light .rei-stage-btn.active {
      background: #f59e0b !important;
      color: #1a0f02 !important;
      border-color: #d97706 !important;
    }
    html.theme-sepia .rei-stage-btn.active {
      background: #9a3412 !important;
      color: #ffffff !important;
      border-color: #7c2d12 !important;
    }

    .lesson-level-header {
      cursor: pointer;
      user-select: none;
    }

    /* Upload & Reset Buttons inside Wallpaper Modal */
    .wallpaper-upload-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      font-size: 0.8rem;
      font-weight: 600;
      border-radius: 8px;
      background: rgba(59, 130, 246, 0.15);
      color: #60a5fa;
      border: 1px solid rgba(59, 130, 246, 0.35);
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.15s ease;
    }
    .wallpaper-upload-btn:hover {
      background: rgba(59, 130, 246, 0.28);
      border-color: #60a5fa;
      color: #ffffff;
    }
    html.theme-light .wallpaper-upload-btn,
    html.theme-sepia .wallpaper-upload-btn {
      background: #eff6ff;
      color: #1d4ed8;
      border-color: #93c5fd;
    }
    html.theme-light .wallpaper-upload-btn:hover,
    html.theme-sepia .wallpaper-upload-btn:hover {
      background: #1d4ed8;
      border-color: #1d4ed8;
      color: #ffffff;
    }
    .modal-secondary-btn.danger {
      border-color: rgba(239, 68, 68, 0.4) !important;
      color: #f87171 !important;
    }
    .modal-secondary-btn.danger:hover {
      background: rgba(239, 68, 68, 0.15) !important;
      color: #ffffff !important;
    }
    html.theme-light .modal-secondary-btn.danger,
    html.theme-sepia .modal-secondary-btn.danger {
      border-color: #fca5a5 !important;
      color: #b91c1c !important;
      background: #fef2f2 !important;
    }
    html.theme-light .modal-secondary-btn.danger:hover,
    html.theme-sepia .modal-secondary-btn.danger:hover {
      background: #b91c1c !important;
      border-color: #b91c1c !important;
      color: #ffffff !important;
    }

    /* ================= Elevated 3D Tactile Light Mode ================= */
    html.theme-light body {
      background: #f1f5f9 !important;
      color: #0f172a !important;
    }

    html.theme-light .hero-title {
      color: #0f172a !important;
      text-shadow: none !important;
    }

    /* 3D Tactile Keycaps in Light Mode */
    html.theme-light .board-chassis,
    html.theme-light .keyboard-board {
      background: #ffffff !important;
      border: 1px solid #cbd5e1 !important;
      box-shadow: 0 16px 40px rgba(15, 23, 42, 0.08), 0 0 0 1px #e2e8f0 !important;
    }

    html.theme-light .key {
      background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%) !important;
      border: 1px solid #cbd5e1 !important;
      box-shadow: 0 3px 0 #94a3b8, 0 4px 8px rgba(15, 23, 42, 0.06) !important;
      color: #0f172a !important;
      transition: transform 0.08s cubic-bezier(0.2, 0, 0, 1), box-shadow 0.08s ease, background 0.15s ease !important;
    }

    html.theme-light .key:hover {
      transform: translateY(-2px) !important;
      box-shadow: 0 5px 0 #94a3b8, 0 8px 16px rgba(15, 23, 42, 0.1) !important;
      background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%) !important;
    }

    html.theme-light .key:active,
    html.theme-light .key.is-down,
    html.theme-light .key.key-pressed {
      transform: translateY(2px) !important;
      box-shadow: 0 1px 0 #94a3b8, 0 2px 4px rgba(15, 23, 42, 0.08) !important;
    }

    html.theme-light .key.active-target,
    html.theme-light .key.highlight {
      background: linear-gradient(180deg, #fef3c7 0%, #fde68a 100%) !important;
      border-color: #f59e0b !important;
      box-shadow: 0 3px 0 #d97706, 0 4px 14px rgba(245, 158, 11, 0.35) !important;
      color: #92400e !important;
    }

    html.theme-light .key .key-char {
      color: #0f172a !important;
      font-weight: 700 !important;
    }

    html.theme-light .key .key-sub,
    html.theme-light .key .key-label {
      color: #64748b !important;
      font-weight: 600 !important;
    }

    /* Light Mode Manuscript & Prompt Display */
    html.theme-light .manuscript {
      background: #ffffff !important;
      border: 1px solid #cbd5e1 !important;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.05) !important;
    }

    html.theme-light .prompt-text,
    html.theme-light .manuscript-prompt {
      color: #334155 !important;
    }

    html.theme-light .char.char-typed,
    html.theme-light .prompt-char.typed {
      color: #059669 !important;
    }

    html.theme-light .char.char-current,
    html.theme-light .prompt-char.active {
      background: rgba(245, 158, 11, 0.22) !important;
      border-bottom: 3px solid #d97706 !important;
      color: #0f172a !important;
    }

    /* Light Mode Telemetry & Shelves */
    html.theme-light .kb-stats-shelf,
    html.theme-light .kb-layout-shelf,
    html.theme-light .kb-layer-shelf {
      background: #ffffff !important;
      border: 1px solid #e2e8f0 !important;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.04) !important;
    }

    html.theme-light .top-actions {
      background: rgba(255, 255, 255, 0.88) !important;
      border: 1px solid #cbd5e1 !important;
      box-shadow: 0 6px 16px rgba(15, 23, 42, 0.06) !important;
    }

    html.theme-light .top-action-btn {
      background: #f8fafc !important;
      border: 1px solid #cbd5e1 !important;
      color: #334155 !important;
    }

    html.theme-light .top-action-btn:hover {
      background: #f1f5f9 !important;
      color: #0f172a !important;
    }

    /* Light Mode Lesson Sidebar & Cards */
    html.theme-light.is-rei #lessonStrip,
    html.theme-light .is-rei #lessonStrip,
    html.theme-light.focus-mode #lessonStrip,
    html.theme-light.focus-mode .is-rei #lessonStrip {
      background: #ffffff !important;
      border: 1px solid #cbd5e1 !important;
      box-shadow: 0 12px 30px rgba(15, 23, 42, 0.1) !important;
    }

    html.theme-light .lesson-strip-body,
    html.theme-light.is-rei .lesson-strip-body,
    html.theme-light #lessonStripBody,
    html.theme-light.is-rei #lessonStripBody {
      background: #ffffff !important;
      color: #0f172a !important;
    }

    html.theme-light .lesson-level-header {
      background: #f8fafc !important;
      border: 1px solid #e2e8f0 !important;
      border-left: 3px solid #d97706 !important;
      color: #0f172a !important;
    }
    html.theme-light .lesson-level-header:hover {
      background: #f1f5f9 !important;
      border-color: #cbd5e1 !important;
    }
    html.theme-light .llh-chevron {
      color: #d97706 !important;
    }

    html.theme-light .adaptive-sidebar-card {
      background: linear-gradient(135deg, #fffbeb 0%, #f8fafc 100%) !important;
      border: 1px solid #fde68a !important;
      color: #0f172a !important;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05) !important;
    }

    html.theme-light .rei-strip-stages-wrap {
      background: #f8fafc !important;
      border-bottom: 1px solid #e2e8f0 !important;
    }

    html.theme-light .rei-strip-stages-wrap::before,
    html.theme-light .rei-strip-stages-wrap::after {
      display: none !important;
    }

    html.theme-light .rei-stage-scroll-btn {
      background: #ffffff !important;
      border: 1px solid #cbd5e1 !important;
      color: #d97706 !important;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08) !important;
    }

    html.theme-light .rei-stage-scroll-btn:hover:not(:disabled) {
      background: #fffbeb !important;
      border-color: #f59e0b !important;
      color: #b45309 !important;
      transform: scale(1.08) !important;
      box-shadow: 0 2px 8px rgba(217, 119, 6, 0.2) !important;
    }

    html.theme-light .rei-stage-scroll-btn:disabled {
      background: #f8fafc !important;
      border-color: #e2e8f0 !important;
      color: #94a3b8 !important;
      opacity: 0.45 !important;
      box-shadow: none !important;
    }

    html.theme-light .rei-strip-stages-bar {
      background: transparent !important;
      border-bottom: none !important;
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
    }

    html.theme-light .rei-strip-stages-bar::-webkit-scrollbar {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
    }

    html.theme-light .rei-stage-btn {
      background: #e2e8f0 !important;
      color: #334155 !important;
      border-color: #cbd5e1 !important;
    }

    html.theme-light .rei-stage-btn.active {
      background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%) !important;
      color: #ffffff !important;
      border-color: #b45309 !important;
      box-shadow: 0 3px 8px rgba(217, 119, 6, 0.3) !important;
    }

    html.theme-light .lesson-card {
      background: #ffffff !important;
      border: 1px solid #e2e8f0 !important;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04) !important;
    }

    html.theme-light .lesson-card:hover {
      background: #f8fafc !important;
      border-color: #cbd5e1 !important;
      transform: translateY(-1px) !important;
      box-shadow: 0 6px 14px rgba(15, 23, 42, 0.08) !important;
    }

    html.theme-light .lesson-card.locked {
      background: #f8fafc !important;
      border-color: #e2e8f0 !important;
      opacity: 0.6 !important;
    }

    html.theme-light .lesson-card.active {
      background: #fffbeb !important;
      border: 2px solid #d97706 !important;
      box-shadow: 0 4px 16px rgba(217, 119, 6, 0.18) !important;
    }

    html.theme-light .lesson-card-title {
      color: #0f172a !important;
      font-weight: 600 !important;
    }

    html.theme-light .lesson-card-sub {
      color: #64748b !important;
    }

    html.theme-light .lesson-card-num {
      background: #f1f5f9 !important;
      color: #475569 !important;
      border: 1px solid #e2e8f0 !important;
    }

    /* ================= Warm Sepia Mode for Rei Sidebar & Tactile Deck ================= */
    html.theme-sepia body {
      background: #efe5d2 !important;
      color: #2c1b0c !important;
    }
    html.theme-sepia .hero-title {
      color: #2c1b0c !important;
      text-shadow: none !important;
    }
    html.theme-sepia .board-chassis,
    html.theme-sepia .keyboard-board,
    html.theme-sepia .manuscript,
    html.theme-sepia .kb-stats-shelf,
    html.theme-sepia .kb-layout-shelf,
    html.theme-sepia .kb-layer-shelf {
      background: #faf4e8 !important;
      border-color: #ccbc9e !important;
    }
    html.theme-sepia .top-actions {
      background: rgba(250, 244, 232, 0.92) !important;
      border: 1px solid #ccbc9e !important;
    }
    html.theme-sepia .top-action-btn {
      background: #f3e9d6 !important;
      border-color: #ccbc9e !important;
      color: #3d240c !important;
    }
    html.theme-sepia .top-action-btn:hover {
      background: #e5d6ba !important;
      color: #2c1b0c !important;
    }
    html.theme-sepia.is-rei #lessonStrip,
    html.theme-sepia .is-rei #lessonStrip,
    html.theme-sepia.focus-mode #lessonStrip,
    html.theme-sepia.focus-mode .is-rei #lessonStrip {
      background: #faf4e8 !important;
      border: 1px solid #ccbc9e !important;
      box-shadow: 0 12px 30px rgba(44, 27, 12, 0.12) !important;
    }
    html.theme-sepia .lesson-strip-body,
    html.theme-sepia.is-rei .lesson-strip-body,
    html.theme-sepia #lessonStripBody,
    html.theme-sepia.is-rei #lessonStripBody {
      background: #faf4e8 !important;
      color: #2c1b0c !important;
    }
    html.theme-sepia .lesson-level-header {
      background: #f3e9d6 !important;
      border: 1px solid #d5c4a3 !important;
      border-left: 3px solid #9a3412 !important;
      color: #2c1b0c !important;
    }
    html.theme-sepia .rei-strip-stages-wrap {
      background: #efe3cc !important;
      border-bottom: 1px solid #d5c4a3 !important;
    }
    html.theme-sepia .rei-stage-scroll-btn {
      background: #faf4e8 !important;
      border: 1px solid #ccbc9e !important;
      color: #9a3412 !important;
    }
    html.theme-sepia .rei-stage-btn {
      background: #e5d6ba !important;
      color: #3d240c !important;
      border-color: #ccbc9e !important;
    }
    html.theme-sepia .rei-stage-btn.active {
      background: linear-gradient(135deg, #b45309 0%, #9a3412 100%) !important;
      color: #ffffff !important;
      border-color: #7c2d12 !important;
    }
    html.theme-sepia .lesson-card {
      background: #faf4e8 !important;
      border: 1px solid #d5c4a3 !important;
    }
    html.theme-sepia .lesson-card:hover {
      background: #f3e9d6 !important;
      border-color: #bfa784 !important;
    }
    html.theme-sepia .lesson-card.active {
      background: #f6ead0 !important;
      border: 2px solid #9a3412 !important;
    }
    html.theme-sepia .lesson-card-title {
      color: #2c1b0c !important;
    }
    html.theme-sepia .lesson-card-sub {
      color: #6e5033 !important;
    }
    html.theme-sepia .lesson-card-num {
      background: #efe3cc !important;
      color: #523920 !important;
      border: 1px solid #d5c4a3 !important;
    }
  </style>
</head>`;
  html = html.replace('</head>', reiCss);

  // 12. Rei Controller Script before closing </body>
  const reiControllerScript = `
  <!-- PK Khmer Type Rei Controller Script -->
  <script>
    (function(){
      // 1. Theme Switcher (All 8 Studio Themes + Live System Sync)
      var themeBtn = document.getElementById('reiThemeToggleBtn');
      var themeText = document.getElementById('reiThemeText');
      var themeIcon = document.getElementById('reiThemeIcon');
      var ALL_THEMES = ['dark', 'light', 'sepia', 'temple', 'moonlight', 'jungle', 'sunset', 'glass'];
      var ALL_THEME_CLASSES = ['theme-light', 'theme-sepia', 'theme-temple', 'theme-moonlight', 'theme-jungle', 'theme-sunset', 'theme-glass'];
      var THEME_META_COLORS = {
        dark: '#0a0d16',
        light: '#f1f5f9',
        sepia: '#efe5d2',
        temple: '#120e0a',
        moonlight: '#070c1a',
        jungle: '#06140e',
        sunset: '#160a13',
        glass: '#0b1120'
      };

      function resolveEffectiveReiTheme(raw) {
        if (!raw || raw === 'system') {
          var isSysDark = !(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
          return isSysDark ? 'dark' : 'light';
        }
        return ALL_THEMES.indexOf(raw) !== -1 ? raw : 'dark';
      }

      function updateThemeUI(isLightArg, explicitEffectiveTheme) {
        var root = document.documentElement;
        var resolvedTheme = explicitEffectiveTheme;
        if (!resolvedTheme) {
          if (typeof isLightArg === 'string' && (isLightArg === 'system' || ALL_THEMES.indexOf(isLightArg) !== -1)) {
            resolvedTheme = resolveEffectiveReiTheme(isLightArg);
          } else {
            resolvedTheme = isLightArg ? 'light' : 'dark';
          }
        }
        ALL_THEME_CLASSES.forEach(function(cls) { root.classList.remove(cls); });
        if (resolvedTheme !== 'dark') {
          root.classList.add('theme-' + resolvedTheme);
        }
        var isLightSurface = (resolvedTheme === 'light' || resolvedTheme === 'sepia');
        root.dataset.themeMode = savedTheme || resolvedTheme;
        root.dataset.themeEffective = resolvedTheme;
        root.style.colorScheme = isLightSurface ? 'light' : 'dark';

        var metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme && THEME_META_COLORS[resolvedTheme]) {
          metaTheme.setAttribute('content', THEME_META_COLORS[resolvedTheme]);
        }

        var isLightBtn = isLightSurface;
        if (themeText) {
          themeText.setAttribute('data-en', isLightBtn ? 'Dark' : 'Light');
          themeText.setAttribute('data-km', isLightBtn ? 'ងងឹត' : 'ពន្លឺ');
          var isKm = (root.getAttribute('lang') === 'km') ||
            (document.getElementById('topLangBadgeKm') && document.getElementById('topLangBadgeKm').classList.contains('active'));
          themeText.textContent = isLightBtn ? (isKm ? 'ងងឹត' : 'Dark') : (isKm ? 'ពន្លឺ' : 'Light');
        }
        if (themeIcon) {
          themeIcon.innerHTML = isLightBtn
            ? '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
            : '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
        }
      }

      window.__updateReiThemeUI = updateThemeUI;

      var savedTheme = localStorage.getItem('pk_rei_theme') || localStorage.getItem('khmerSettingTheme') || (document.documentElement.classList.contains('theme-light') ? 'light' : 'dark');
      var effInit = resolveEffectiveReiTheme(savedTheme);
      updateThemeUI(effInit === 'light', effInit);

      if (themeBtn) {
        themeBtn.addEventListener('click', function(){
          var root = document.documentElement;
          var isCurrentlyLightSurface = root.classList.contains('theme-light') || root.classList.contains('theme-sepia');
          var nextMode = isCurrentlyLightSurface ? 'dark' : 'light';
          localStorage.setItem('pk_rei_theme', nextMode);
          localStorage.setItem('khmerSettingTheme', nextMode);
          if (typeof window.applyTheme === 'function') {
            window.applyTheme(nextMode, false, { resetCustomAccent: true });
          } else {
            updateThemeUI(nextMode === 'light', nextMode);
          }
          if (typeof playClick === 'function') playClick('down');
        });
      }

      if (window.matchMedia) {
        var sysMqRei = window.matchMedia('(prefers-color-scheme: dark)');
        var onReiSysChange = function() {
          var stored = localStorage.getItem('pk_rei_theme') || localStorage.getItem('khmerSettingTheme') || 'dark';
          if (stored === 'system') {
            var nextEff = resolveEffectiveReiTheme('system');
            if (typeof window.applyTheme === 'function') {
              window.applyTheme('system', false, { skipSave: true });
            } else {
              updateThemeUI(nextEff === 'light', nextEff);
            }
          }
        };
        if (typeof sysMqRei.addEventListener === 'function') sysMqRei.addEventListener('change', onReiSysChange);
        else if (typeof sysMqRei.addListener === 'function') sysMqRei.addListener(onReiSysChange);
      }

      window.addEventListener('storage', function(ev) {
        if (!ev || !ev.key || ev.key === 'pk_rei_theme' || ev.key === 'khmerSettingTheme') {
          var synced = localStorage.getItem('pk_rei_theme') || localStorage.getItem('khmerSettingTheme') || 'dark';
          var effSynced = resolveEffectiveReiTheme(synced);
          if (typeof window.applyTheme === 'function') {
            window.applyTheme(synced, false, { skipSave: true });
          } else {
            updateThemeUI(effSynced === 'light', effSynced);
          }
        }
      });

      // 2. Wallpaper Studio Launcher
      var wpBtn = document.getElementById('reiWallpaperBtn');
      if (wpBtn) {
        wpBtn.addEventListener('click', function(){
          if (typeof window.openWallpaperUrlModal === 'function') {
            window.openWallpaperUrlModal();
          }
        });
      }
    })();
  </script>
</body>`;
  html = html.replace('</body>', reiControllerScript);

  return html;
}

const reiSubdirHtml = buildReiHtml(true);
const reiRootHtml = buildReiHtml(false);

fs.writeFileSync('rei/index.html', reiSubdirHtml, 'utf8');
fs.writeFileSync('rei.html', reiRootHtml, 'utf8');

// Ensure assets directory is copied to rei/assets for local resource resolution
const assetsSrcDir = path.resolve('assets');
const assetsDestDir = path.resolve('rei', 'assets');
if (fs.existsSync(assetsSrcDir)) {
  if (!fs.existsSync(assetsDestDir)) {
    fs.mkdirSync(assetsDestDir, { recursive: true });
  }
  fs.cpSync(assetsSrcDir, assetsDestDir, { recursive: true });
}

console.log('Successfully generated rei/index.html and rei.html with full native PK Khmer Type UI & assets!');
