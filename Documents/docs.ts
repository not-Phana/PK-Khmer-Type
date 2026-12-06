/* ============================================================
   PK Khmer Type — Documentation Interactive Script
   Search, Scrollspy, Tabs, Copy Buttons & Bilingual Toggle
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  // 1. Scrollspy for Sidebar Table of Contents
  const sections = document.querySelectorAll('.doc-section');
  const tocLinks = document.querySelectorAll('.toc-link');

  function updateActiveToc() {
    let currentId = '';
    const scrollPos = window.scrollY + 130;

    sections.forEach(sec => {
      const top = (sec as any).offsetTop;
      const height = (sec as any).offsetHeight;
      if (scrollPos >= top && scrollPos < top + height) {
        currentId = sec.getAttribute('id') || '';
      }
    });

    if (currentId) {
      tocLinks.forEach(link => {
        const href = link.getAttribute('href');
        if (href === '#' + currentId) {
          link.classList.add('active');
        } else {
          link.classList.remove('active');
        }
      });
    }
  }

  window.addEventListener('scroll', updateActiveToc, { passive: true });
  updateActiveToc();

  // 2. High-Performance Omnisearch Engine with Dropdown & In-Page Jumps
  function initSearchEngine() {
    const searchInput = document.getElementById('docsSearchInput');
    const searchWrap = document.querySelector('.search-wrap');
    if (!searchInput || !searchWrap) return;

    let dropdown = document.getElementById('searchResultsDropdown');
    if (!dropdown) {
      dropdown = document.createElement('div');
      dropdown.id = 'searchResultsDropdown';
      dropdown.className = 'search-dropdown';
      dropdown.hidden = true;
      searchWrap.appendChild(dropdown);
    }

    let clearBtn = document.getElementById('searchClearBtn');
    if (!clearBtn) {
      clearBtn = document.createElement('button');
      clearBtn.id = 'searchClearBtn';
      clearBtn.className = 'search-clear-btn';
      (clearBtn as any).type = 'button';
      clearBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
      clearBtn.title = 'Clear search';
      clearBtn.hidden = true;
      searchWrap.appendChild(clearBtn);
    }

    // Category mappings for breadcrumb display
    const sectionCategories: Record<string, any> = {
      'overview': { en: 'Getting Started', km: 'ការចាប់ផ្តើម' },
      'keycap-3d': { en: 'Interactive 3D Object', km: 'ម៉ូឌែល 3D ផ្ទាល់' },
      'quickstart': { en: 'Getting Started', km: 'ការចាប់ផ្តើម' },
      'studio-controls': { en: 'Studio HUD & Controls', km: 'របារបញ្ជាស្ទូឌីយោ' },
      'shortcuts': { en: 'Getting Started', km: 'ការចាប់ផ្តើម' },
      'keyboard-layouts': { en: 'Keyboards & Script', km: 'ក្តារចុច និងអក្សរ' },
      'khmer-mechanics': { en: 'Keyboards & Script', km: 'ក្តារចុច និងអក្សរ' },
      'modifier-layers': { en: 'Keyboards & Script', km: 'ក្តារចុច និងអក្សរ' },
      'curriculum': { en: 'Pedagogy & Drills', km: 'គរុកោសល្យ និងលំហាត់' },
      'adaptive-practice': { en: 'Pedagogy & Drills', km: 'គរុកោសល្យ និងលំហាត់' },
      'interactive-modes': { en: 'Pedagogy & Drills', km: 'គរុកោសល្យ និងលំហាត់' },
      'persistence': { en: 'System & Specs', km: 'ប្រព័ន្ធ និងបច្ចេកទេស' },
      'audio-engine': { en: 'System & Specs', km: 'ប្រព័ន្ធ និងបច្ចេកទេស' },
      'tech-reference': { en: 'System & Specs', km: 'ប្រព័ន្ធ និងបច្ចេកទេស' },
      'faq': { en: 'FAQ & Support', km: 'សំណួរញឹកញាប់' }
    };

    // Semantic keyword aliases for rapid discoverability
    const sectionKeywords: Record<string, any> = {
      'keycap-3d': '3d, threejs, webgl, model, keycap, switch, spring, stem, explode, wireframe, mechanical, cherry, oem, angkor gold, cyber neon, ceramic, ម៉ូឌែល, គ្រាប់ចុច, ស្ព្រីង, មេកានិច',
      'overview': 'overview, philosophy, vision, muscle memory, abugida, mission, ทស្សនវិស័យ, ទិដ្ឋភាពទូទៅ, ចក្ខុវិស័យ',
      'quickstart': 'quick start, guide, beginner, steps, tutorial, getting started, ចាប់ផ្តើម, មគ្គុទ្ទេសក៍, ជំហាន',
      'studio-controls': 'command bar, top actions, hud, focus, alt+f, guide, shortcuts, translate to khmer, statistics, settings, sign in, toolbar, របារបញ្ជា, ផ្ដោត, ណែនាំ, ផ្លូវកាត់, ស្ថិតិ, ការកំណត់',
      'shortcuts': 'shortcuts, hotkeys, keys, focus mode, language, caps lock, search, space, shift, alt+f, alt+l, esc, គ្រាប់ចុចកាត់, ផ្លូវកាត់',
      'keyboard-layouts': 'layouts, standard, nida, qwerty, english, mondol, home row, fingers, f j bumps, ប្លង់, ក្តារចុច, ស្តង់ដារ, នីដា',
      'khmer-mechanics': 'mechanics, rules, grammar, subscript, coeng, base consonant, ្, spacing, shift space, ជើង, ព្យញ្ជនៈ, ស្រៈ, ក្បួន',
      'modifier-layers': 'layers, modifiers, base, shift, altgr, ctrl, currency, riel, ៛, pikuu, ៖, ស្រទាប់, គ្រាប់ចុច',
      'curriculum': 'curriculum, levels, lessons, exercises, 40 levels, 218 lessons, 664 exercises, track, master unlock, កម្មវិធីសិក្សា, កម្រិត, មេរៀន',
      'adaptive-practice': 'adaptive, keybr, mastery, dynamic, penalty, -3%, speed, wpm, gain, +5%, weak keys, remedial, continuous, បត់បែន, ពិន័យ, ដកពិន្ទុ, ល្បឿន',
      'interactive-modes': 'modes, race, temple trial, bots, pacers, competitive, guided, remedial, drills, ការប្រណាំង, ប្រកួត, ហាត់',
      'persistence': 'persistence, refresh, session, localstorage, state, resume, backup, export, import, រក្សាទុក, ទិន្នន័យ, refresh',
      'audio-engine': 'audio, sound, web audio, synthesizer, click, switch, clack, chime, oscillator, zero files, សំឡេង, ចុច',
      'tech-reference': 'architecture, technical, repository, files, scripts, validate, audit, pwa, offline, រចនាសម្ព័ន្ធ, ឯកសារយោង, កូដ',
      'faq': 'faq, frequently asked questions, dotted circle, ◌, offline, backup, export, help, support, សំណួរ, ស្រៈនិស្ស័យ'
    };

    // Build Search Index
    const searchIndex: any[] = [];
    sections.forEach(sec => {
      const id = sec.id;
      const titleEl = sec.querySelector('.section-title .doc-i18n') || sec.querySelector('.section-title');
      const titleEn = titleEl ? ((titleEl as any).dataset?.en || titleEl.textContent.trim()) : id;
      const titleKm = titleEl ? ((titleEl as any).dataset?.km || titleEl.textContent.trim()) : id;

      const chunks: any[] = [];
      sec.querySelectorAll('.doc-p, .callout, tr, .feature-box, .spec-list li, pre code').forEach(el => {
        const i18n = el.querySelector('.doc-i18n');
        if (i18n) {
          if ((i18n as any).dataset?.en) chunks.push({ text: (i18n as any).dataset.en, lang: 'en' });
          if ((i18n as any).dataset?.km) chunks.push({ text: (i18n as any).dataset.km, lang: 'km' });
        }
        const text = el.textContent.trim();
        if (text) chunks.push({ text: text, lang: 'both' });
      });

      const cat = sectionCategories[id] || { en: 'Documentation', km: 'ឯកសារ' };
      const keywords = sectionKeywords[id] || '';

      searchIndex.push({
        id: id,
        titleEn: titleEn,
        titleKm: titleKm,
        catEn: cat.en,
        catKm: cat.km,
        keywords: keywords,
        chunks: chunks,
        element: sec
      });
    });

    let selectedIndex = -1;
    let currentMatches: any[] = [];

    function escapeRegex(str: any) {
      return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function highlightTerms(text: any, terms: any) {
      if (!terms || terms.length === 0) return text;
      let res = text;
      terms.forEach((t: any) => {
        if (!t) return;
        const re = new RegExp(`(${escapeRegex(t)})`, 'gi');
        res = res.replace(re, '<mark class="search-highlight">$1</mark>');
      });
      return res;
    }

    function createSnippet(chunks: any, queryTerms: any, isKmQuery: any) {
      let bestChunk = null;
      let bestScore = -1;

      for (const c of chunks) {
        const textLower = c.text.toLowerCase();
        let matches = 0;
        for (const t of queryTerms) {
          if (textLower.includes(t)) matches++;
        }
        if (matches > bestScore) {
          bestScore = matches;
          bestChunk = c.text;
        }
      }

      if (!bestChunk && chunks.length > 0) {
        bestChunk = chunks[0].text;
      }
      if (!bestChunk) return '';

      const cleaned = bestChunk.replace(/\s+/g, ' ').trim();
      const firstTerm = queryTerms[0] || '';
      const idx = cleaned.toLowerCase().indexOf(firstTerm.toLowerCase());

      let excerpt = '';
      if (idx === -1 || cleaned.length <= 130) {
        excerpt = cleaned.slice(0, 130) + (cleaned.length > 130 ? '...' : '');
      } else {
        const start = Math.max(0, idx - 45);
        const end = Math.min(cleaned.length, idx + firstTerm.length + 80);
        const prefix = start > 0 ? '...' : '';
        const suffix = end < cleaned.length ? '...' : '';
        excerpt = prefix + cleaned.slice(start, end).trim() + suffix;
      }

      return highlightTerms(excerpt, queryTerms);
    }

    function jumpToTarget(targetId: any) {
      const targetSec = document.getElementById(targetId);
      if (!targetSec) return;

      (dropdown as any).hidden = true;
      selectedIndex = -1;
      (searchInput as any).blur();

      // Ensure all sections are displayed
      sections.forEach(s => (s as any).style.display = '');

      // Smooth scroll to section
      targetSec.scrollIntoView({ behavior: 'smooth', block: 'start' });

      // Pulse glow
      targetSec.classList.remove('search-pulse-glow');
      void targetSec.offsetWidth; // force reflow
      targetSec.classList.add('search-pulse-glow');
      setTimeout(() => targetSec.classList.remove('search-pulse-glow'), 2200);
    }

    function renderResults(rawQuery: any) {
      (dropdown as any).innerHTML = '';
      currentMatches = [];
      selectedIndex = -1;

      const q = rawQuery.trim().toLowerCase();
      if (!q) {
        (dropdown as any).hidden = true;
        (clearBtn as any).hidden = true;
        return;
      }

      (clearBtn as any).hidden = false;
      const terms = q.split(/\s+/).filter((t: any) => t.length > 0);
      const isKmQuery = /[\u1780-\u17FF]/.test(q);
      const activeLang = localStorage.getItem('pk_doc_lang') || 'en';

      searchIndex.forEach(item => {
        let score = 0;
        const titleToSearch = (item.titleEn + ' ' + item.titleKm + ' ' + item.id).toLowerCase();
        const kwToSearch = item.keywords.toLowerCase();

        terms.forEach((t: any) => {
          if (item.id === t) score += 100;
          if (titleToSearch.includes(t)) score += 60;
          if (kwToSearch.includes(t)) score += 40;
        });

        for (const c of item.chunks) {
          const textLower = c.text.toLowerCase();
          for (const t of terms) {
            if (textLower.includes(t)) {
              score += 15;
            }
          }
        }

        if (score > 0) {
          const displayTitle = (isKmQuery || activeLang === 'km') ? item.titleKm : item.titleEn;
          const displayCat = (isKmQuery || activeLang === 'km') ? item.catKm : item.catEn;
          const snippet = createSnippet(item.chunks, terms, isKmQuery);

          currentMatches.push({
            id: item.id,
            title: displayTitle,
            cat: displayCat,
            score: score,
            snippet: snippet
          });
        }
      });

      currentMatches.sort((a, b) => b.score - a.score);

      if (currentMatches.length === 0) {
        (dropdown as any).hidden = false;
        (dropdown as any).innerHTML = `
          <div class="search-empty-state">
            <div style="font-weight:600; color:var(--doc-ink);">No documentation results for <strong>"${rawQuery}"</strong></div>
            <div style="margin-top:8px; font-size:0.8rem; color:var(--doc-ink-dim);">
              Suggestions: <code>3d</code>, <code>keycap</code>, <code>coeng</code>, <code>adaptive</code>, <code>shortcuts</code>, <code>race</code>, <code>ប្លង់</code>, <code>ជើង</code>
            </div>
          </div>
        `;
        return;
      }

      (dropdown as any).hidden = false;
      const header = document.createElement('div');
      header.className = 'search-dropdown-header';
      header.innerHTML = `
        <span>${currentMatches.length} ${currentMatches.length === 1 ? 'Result' : 'Results'}</span>
        <span style="font-size:0.68rem; color:var(--doc-ink-dim); font-weight:normal;">&uarr;&darr; navigate · &crarr; jump · Esc close</span>
      `;
      (dropdown as any).appendChild(header);

      const topResults = currentMatches.slice(0, 9);
      topResults.forEach((match, index) => {
        const itemEl = document.createElement('a');
        itemEl.href = '#' + match.id;
        itemEl.className = 'search-result-item';
        itemEl.dataset.index = String(index);

        const highlightedTitle = highlightTerms(match.title, terms);

        itemEl.innerHTML = `
          <div class="search-result-title">
            <span>${highlightedTitle}</span>
            <span class="search-result-badge">${match.cat}</span>
          </div>
          <div class="search-result-snippet">${match.snippet}</div>
        `;

        itemEl.addEventListener('click', (e) => {
          e.preventDefault();
          jumpToTarget(match.id);
        });

        (dropdown as any).appendChild(itemEl);
      });
    }

    searchInput.addEventListener('input', (e) => {
      renderResults((e.target as any).value);
    });

    searchInput.addEventListener('focus', () => {
      if ((searchInput as any).value.trim().length > 0) {
        renderResults((searchInput as any).value);
      }
    });

    clearBtn.addEventListener('click', () => {
      (searchInput as any).value = '';
      renderResults('');
      searchInput.focus();
    });

    // Keyboard Navigation within search input
    searchInput.addEventListener('keydown', (e) => {
      const items = dropdown.querySelectorAll('.search-result-item');
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (items.length === 0) return;
        selectedIndex = (selectedIndex + 1) % items.length;
        items.forEach((it, idx) => it.classList.toggle('selected', idx === selectedIndex));
        items[selectedIndex].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (items.length === 0) return;
        selectedIndex = (selectedIndex - 1 + items.length) % items.length;
        items.forEach((it, idx) => it.classList.toggle('selected', idx === selectedIndex));
        items[selectedIndex].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedIndex >= 0 && currentMatches[selectedIndex]) {
          jumpToTarget(currentMatches[selectedIndex].id);
        } else if (currentMatches.length > 0) {
          jumpToTarget(currentMatches[0].id);
        }
      } else if (e.key === 'Escape') {
        dropdown.hidden = true;
        searchInput.blur();
      }
    });

    // Close dropdown on click outside
    document.addEventListener('click', (e) => {
      if (!searchWrap.contains(e.target as Node | null)) {
        dropdown!.hidden = true;
      }
    });

    // Global Hotkeys: '/' or 'Ctrl+K'
    window.addEventListener('keydown', (e) => {
      if ((e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'k')) && document.activeElement !== searchInput) {
        e.preventDefault();
        searchInput.focus();
        (searchInput as any).select();
      }
    });
  }

  initSearchEngine();

  // 3. One-Click Copy for Code Snippets
  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const codeWrap = btn.closest('.code-block-wrap');
      if (!codeWrap) return;
      const codeEl = codeWrap.querySelector('pre code') || codeWrap.querySelector('pre');
      if (!codeEl) return;
      const text = (codeEl as any).innerText;

      try {
        await navigator.clipboard.writeText(text);
        const originalText = btn.innerHTML;
        btn.innerHTML = `<svg class="doc-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
        (btn as any).style.color = 'var(--doc-mint)';
        setTimeout(() => {
          btn.innerHTML = originalText;
          (btn as any).style.color = '';
        }, 2000);
      } catch (err) {
        console.error('Copy failed:', err);
      }
    });
  });

  // 4. Tab Navigation for Keyboard Layout Previews
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = (btn as any).dataset.tab;
      tabBtns.forEach(b => b.classList.toggle('active', b === btn));
      tabPanes.forEach(p => p.classList.toggle('active', p.id === target));
    });
  });

  // 5. Mobile Drawer Toggle with Backdrop & Escape Support
  const mobileToggle = document.getElementById('mobileMenuBtn');
  const sidebar = document.getElementById('docsSidebar');
  if (mobileToggle && sidebar) {
    let backdrop = document.getElementById('docsSidebarBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'docsSidebarBackdrop';
      backdrop.className = 'docs-sidebar-backdrop';
      document.body.appendChild(backdrop);
    }

    function setMobileDrawer(open: any) {
      (sidebar as any).classList.toggle('open', open);
      (backdrop as any).classList.toggle('open', open);
      (mobileToggle as any).setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    mobileToggle.addEventListener('click', () => {
      const nextState = !sidebar.classList.contains('open');
      setMobileDrawer(nextState);
    });

    backdrop.addEventListener('click', () => {
      setMobileDrawer(false);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sidebar.classList.contains('open')) {
        setMobileDrawer(false);
      }
    });

    // Close when clicking a link on mobile
    tocLinks.forEach(link => {
      link.addEventListener('click', () => {
        if (window.innerWidth <= 1024) {
          setMobileDrawer(false);
        }
      });
    });
  }

  // 6. Bilingual Language Toggle (English / Khmer)
  const langToggleBtn = document.getElementById('docsLangToggle');
  let currentDocLang = localStorage.getItem('pk_doc_lang') || 'en';

  function applyDocLanguage(lang: any) {
    currentDocLang = lang;
    localStorage.setItem('pk_doc_lang', lang);
    document.querySelectorAll('.doc-i18n').forEach(el => {
      const translation = (el as any).dataset[lang];
      if (translation) el.innerHTML = translation;
    });
    if (langToggleBtn) {
      const lbl = langToggleBtn.querySelector('.lang-label');
      if (lbl) lbl.textContent = lang === 'en' ? 'ខ្មែរ' : 'English';
    }
  }

  if (langToggleBtn) {
    langToggleBtn.addEventListener('click', () => {
      const nextLang = currentDocLang === 'en' ? 'km' : 'en';
      applyDocLanguage(nextLang);
    });
  }
  applyDocLanguage(currentDocLang);

  // =========================================================================
  // 8. STUDIO COMMAND BAR REPLICA INTERACTIVITY
  // =========================================================================
  const replicaBtns = document.querySelectorAll('.cmd-replica-btn[data-cmd-target]');
  const specCards = document.querySelectorAll('.cmd-spec-card[data-cmd-card]');

  function activateCommandSpec(targetKey: any) {
    replicaBtns.forEach(btn => {
      btn.classList.toggle('is-selected', (btn as any).dataset.cmdTarget === targetKey);
    });
    specCards.forEach(card => {
      card.classList.toggle('is-highlighted', (card as any).dataset.cmdCard === targetKey);
    });
  }

  replicaBtns.forEach(btn => {
    const key = (btn as any).dataset.cmdTarget;
    btn.addEventListener('mouseenter', () => activateCommandSpec(key));
    btn.addEventListener('click', () => activateCommandSpec(key));
  });

  specCards.forEach(card => {
    const key = (card as any).dataset.cmdCard;
    card.addEventListener('mouseenter', () => activateCommandSpec(key));
    card.addEventListener('click', () => activateCommandSpec(key));
  });

  // =========================================================================
  // 9. CYBERPUNK 3D SWITCH CHAMBER INTERACTIVE CONSOLE
  // =========================================================================
  function initCyberpunkSwitchChamber() {
    const showcaseCard = document.getElementById('keycap3dShowcaseCard');
    const switchRig = document.getElementById('wipInteractiveSwitch');
    const actuateBadge = document.getElementById('wipActuateBadge');
    const chamberEl = document.getElementById('wipSwitchChamber');
    if (!showcaseCard || !switchRig) return;

    let actuationCount = 0;
    const actuateTag = document.getElementById('wipActuateTag');
    const telemForce = document.getElementById('wipTelemForce');
    const telemProfile = document.getElementById('wipTelemProfile');
    const profileName = document.getElementById('wipProfileName');

    // Web Audio Synthesizer for Lubed Mechanical Keyclick ("Thock")
    let audioCtx: any = null;
    function playMechanicalThock(pitchMultiplier = 1.0) {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        if (!audioCtx) audioCtx = new AudioContextClass();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const now = audioCtx.currentTime;

        // 1. Tactile snap click (high-frequency crisp impulse)
        const snapOsc = audioCtx.createOscillator();
        const snapGain = audioCtx.createGain();
        snapOsc.type = 'triangle';
        snapOsc.frequency.setValueAtTime(2400 * pitchMultiplier, now);
        snapOsc.frequency.exponentialRampToValueAtTime(320 * pitchMultiplier, now + 0.025);
        snapGain.gain.setValueAtTime(0.22, now);
        snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        snapOsc.connect(snapGain);
        snapGain.connect(audioCtx.destination);
        snapOsc.start(now);
        snapOsc.stop(now + 0.04);
        snapOsc.onended = () => {
          snapOsc.disconnect();
          snapGain.disconnect();
        };

        // 2. Resonant case thud / bottom-out (deep body sound)
        const thudOsc = audioCtx.createOscillator();
        const thudGain = audioCtx.createGain();
        thudOsc.type = 'sine';
        thudOsc.frequency.setValueAtTime(195 * pitchMultiplier, now + 0.005);
        thudOsc.frequency.exponentialRampToValueAtTime(65 * pitchMultiplier, now + 0.065);
        thudGain.gain.setValueAtTime(0.35, now + 0.005);
        thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        thudOsc.connect(thudGain);
        thudGain.connect(audioCtx.destination);
        thudOsc.start(now + 0.005);
        thudOsc.stop(now + 0.085);
        thudOsc.onended = () => {
          thudOsc.disconnect();
          thudGain.disconnect();
        };
      } catch (_) {}
    }

    // Actuate key action
    let actuateTimer: any = null;
    function triggerActuation() {
      actuationCount++;
      if (actuateTag) actuateTag.textContent = `ACTUATE: #${actuationCount}`;
      if (telemForce) {
        telemForce.textContent = '65 gf (Bottom Out)';
        setTimeout(() => {
          if (telemForce) telemForce.textContent = '55 gf';
        }, 280);
      }

      (showcaseCard as any).classList.add('is-actuating');
      (switchRig as any).classList.add('is-pressed');
      playMechanicalThock(1.0 + (Math.random() * 0.12 - 0.06));

      clearTimeout(actuateTimer);
      actuateTimer = setTimeout(() => {
        (showcaseCard as any).classList.remove('is-actuating');
        (switchRig as any).classList.remove('is-pressed');
      }, 180);
    }

    switchRig.addEventListener('click', triggerActuation);
    switchRig.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerActuation();
      }
    });

    if (actuateBadge) {
      actuateBadge.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerActuation();
      });
    }

    // 3D Mouse Parallax Tilt on Chamber
    if (chamberEl) {
      chamberEl.addEventListener('mousemove', (e) => {
        const rect = chamberEl.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;
        const rotX = Math.max(-16, Math.min(16, -y / 7));
        const rotY = Math.max(-16, Math.min(16, x / 7));
        switchRig.style.transform = `perspective(700px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(1.02)`;
      });
      chamberEl.addEventListener('mouseleave', () => {
        switchRig.style.transform = '';
      });
    }

    // Feature Chip Controls
    const featAnatomy = document.getElementById('wipFeatAnatomy');
    const featExplode = document.getElementById('wipFeatExplode');
    const featCurve = document.getElementById('wipFeatCurve');
    const featRgb = document.getElementById('wipFeatRgb');
    const featProfiles = document.getElementById('wipFeatProfiles');
    const featSound = document.getElementById('wipFeatSound');

    // 1. Switch Anatomy
    if (featAnatomy) {
      featAnatomy.addEventListener('click', () => {
        const isActive = showcaseCard.classList.toggle('is-anatomy');
        featAnatomy.classList.toggle('is-active', isActive);
      });
    }

    // 2. Explode View
    if (featExplode) {
      featExplode.addEventListener('click', () => {
        const isActive = showcaseCard.classList.toggle('is-exploded');
        featExplode.classList.toggle('is-active', isActive);
      });
    }

    // 3. Actuation Curve Drawer
    if (featCurve) {
      featCurve.addEventListener('click', () => {
        const isOpen = showcaseCard.classList.toggle('is-curve-open');
        featCurve.classList.toggle('is-active', isOpen);
      });
    }

    // 4. RGB Spectra Cycle (Angkor -> Cyan -> Magenta -> Mint)
    const rgbThemes = ['', 'theme-cyan', 'theme-magenta', 'theme-mint'];
    let rgbIdx = 0;
    if (featRgb) {
      featRgb.addEventListener('click', () => {
        rgbIdx = (rgbIdx + 1) % rgbThemes.length;
        rgbThemes.forEach(t => t && showcaseCard.classList.remove(t));
        if (rgbThemes[rgbIdx]) {
          showcaseCard.classList.add(rgbThemes[rgbIdx]);
          featRgb.classList.add('is-active');
        } else {
          featRgb.classList.remove('is-active');
        }
      });
    }

    // 5. Keycap Profile Cycle (OEM -> Cherry -> SA -> XDA)
    const profiles = ['OEM', 'Cherry', 'SA', 'XDA'];
    let profileIdx = 0;
    if (featProfiles) {
      featProfiles.addEventListener('click', () => {
        profileIdx = (profileIdx + 1) % profiles.length;
        const cur = profiles[profileIdx];
        if (profileName) profileName.textContent = cur;
        if (telemProfile) telemProfile.textContent = cur;
        featProfiles.classList.add('is-active');
      });
    }

    // 6. Rapid Multi-Thock Acoustic Demo
    if (featSound) {
      featSound.addEventListener('click', () => {
        featSound.classList.add('is-active');
        const pitches = [0.94, 1.05, 1.0];
        pitches.forEach((p, idx) => {
          setTimeout(() => {
            triggerActuation();
            if (idx === pitches.length - 1) {
              setTimeout(() => featSound.classList.remove('is-active'), 300);
            }
          }, idx * 130);
        });
      });
    }
  }

  initCyberpunkSwitchChamber();

  // 8-Theme + Live System Sync Engine
  const DOCS_THEME_META: Record<string, any> = {
    dark: '#060812',
    light: '#f4f7fb',
    sepia: '#f6efe2',
    temple: '#0f0b08',
    moonlight: '#090d1a',
    jungle: '#06140e',
    sunset: '#140914',
    glass: '#070b14'
  };
  const DOCS_THEME_CLASSES = ['theme-light', 'theme-sepia', 'theme-temple', 'theme-moonlight', 'theme-jungle', 'theme-sunset', 'theme-glass'];

  function applyDocsTheme(mode: any, opts: any) {
    const o = opts || {};
    const persist = o.persist !== false;
    const raw = mode || 'dark';
    const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    let eff = raw === 'system' ? (sysDark ? 'dark' : 'light') : raw;
    if (!DOCS_THEME_META[eff]) eff = 'dark';

    const root = document.documentElement;
    DOCS_THEME_CLASSES.forEach((c) => root.classList.remove(c));
    if (eff !== 'dark') root.classList.add('theme-' + eff);
    root.dataset.themeMode = raw;
    root.dataset.themeEffective = eff;
    root.style.colorScheme = (eff === 'light' || eff === 'sepia') ? 'light' : 'dark';

    const meta = document.getElementById('pkThemeColorMeta');
    if (meta) meta.setAttribute('content', DOCS_THEME_META[eff]);

    const sel = document.getElementById('docsThemeSelect');
    if (sel && (sel as any).value !== raw) (sel as any).value = raw;

    if (persist) {
      try {
        localStorage.setItem('khmerSettingTheme', raw);
        localStorage.setItem('pk_rei_theme', raw);
      } catch (_e) {}
    }
  }
  window.applyDocsTheme = applyDocsTheme;

  const docsThemeSel = document.getElementById('docsThemeSelect');
  let savedDocsTheme = 'dark';
  try {
    savedDocsTheme = localStorage.getItem('khmerSettingTheme') || localStorage.getItem('pk_rei_theme') || 'dark';
  } catch (_e) {}
  applyDocsTheme(savedDocsTheme, { persist: false });
  if (docsThemeSel) {
    docsThemeSel.addEventListener('change', (e) => applyDocsTheme((e.target as any).value, { persist: true }));
  }
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSysChange = () => {
      let cur = 'dark';
      try {
        cur = localStorage.getItem('khmerSettingTheme') || localStorage.getItem('pk_rei_theme') || 'dark';
      } catch (_e) {}
      if (cur === 'system') applyDocsTheme('system', { persist: false });
    };
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onSysChange);
  }
  window.addEventListener('storage', (e) => {
    if (e.key === 'khmerSettingTheme' || e.key === 'pk_rei_theme') {
      applyDocsTheme(e.newValue || 'dark', { persist: false });
    }
  });
});

