/* ============================================================
   PK Khmer Type — Statistics, Achievements & Leaderboards
   ============================================================ */

/* ---------- achievement toasts ---------- */
const toastStack = document.getElementById('toastStack');
const seenAchievements = new Set();
function showToast(icon: any, title: any, sub: any){
  if(!toastStack) return;
  if(arguments.length === 1){
    title = icon;
    icon = typeof pkIcon === 'function' ? pkIcon('check', 18) : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
    sub = '';
  } else if(arguments.length === 2 && typeof icon === 'string' && !icon.trim().startsWith('<')){
    sub = title;
    title = icon;
    icon = typeof pkIcon === 'function' ? pkIcon('info', 18) : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
  }
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span class="toast-icon">${icon || ''}</span><div><div class="toast-title">${title || ''}</div>${sub ? `<div class="toast-sub">${sub}</div>` : ''}</div>`;
  toastStack.appendChild(t);
  setTimeout(()=>{ if(t.parentNode) t.remove(); }, 2600);
}
function achievementOnce(key: any, icon: any, title: any, sub: any){
  if(seenAchievements.has(key)) return;
  seenAchievements.add(key);
  showToast(icon, title, sub);
}


/* ---------- confetti ---------- */
function getThemeConfettiColors(){
  const cl = document.documentElement.classList;
  const isLightLike = cl.contains('theme-light') || cl.contains('theme-sepia');
  let accentBright = '';
  let accent = '';
  try {
    const cs = getComputedStyle(document.documentElement);
    accentBright = (cs.getPropertyValue('--gold-bright') || '').trim();
    accent = (cs.getPropertyValue('--gold') || '').trim();
  } catch (e) {}
  if (isLightLike) {
    return [accent || '#0284c7', accentBright || '#0369a1', '#b45309', '#be123c', '#047857'];
  }
  return [accentBright || '#ffd166', accent || '#ff9d2e', '#4a84c4', '#c8474c', '#5fd694'];
}
function confettiBurst(cx: any, cy: any, count: any){
  if(document.documentElement.classList.contains('anim-mode-off') ||
     document.documentElement.classList.contains('anim-mode-minimal') ||
     document.documentElement.classList.contains('reduce-motion') ||
     document.documentElement.classList.contains('reduced-motion')) {
    return;
  }
  count = count || 26;
  const colors = getThemeConfettiColors();
  for(let i=0;i<count;i++){
    const p = document.createElement('div');
    p.className = 'confetti-piece';
    p.style.background = colors[Math.floor(Math.random()*colors.length)];
    p.style.left = cx + 'px';
    p.style.top = cy + 'px';
    const angle = Math.random()*Math.PI*2;
    const dist = 60 + Math.random()*220;
    const dx = Math.cos(angle)*dist;
    const dy = Math.sin(angle)*dist*0.6 - 40 - Math.random()*80;
    const rot = Math.round(Math.random()*720 - 360);
    const dur = 900 + Math.random()*700;
    document.body.appendChild(p);
    const anim = p.animate([
      { transform:'translate(0,0) rotate(0deg)', opacity:1 },
      { transform:`translate(${dx*0.6}px, ${dy}px) rotate(${rot*0.5}deg)`, opacity:1, offset:0.45 },
      { transform:`translate(${dx}px, ${dy + 260}px) rotate(${rot}deg)`, opacity:0 }
    ], { duration:dur, easing:'cubic-bezier(.2,.6,.3,1)' });
    anim.onfinish = ()=> p.remove();
  }
}


function triggerRecordCelebration(){
  const flash = document.createElement('div');
  flash.className = 'record-flash';
  document.body.appendChild(flash);
  setTimeout(()=>{ if(flash.parentNode) flash.remove(); }, 970);

  const pop = document.createElement('div');
  pop.className = 'record-pop';
  pop.innerHTML = pkIcon('zap', 18) + ' New Best!';
  document.body.appendChild(pop);
  setTimeout(()=>{ if(pop.parentNode) pop.remove(); }, 1400);

  confettiBurst(window.innerWidth/2, window.innerHeight*0.4, 30);
}


/* ---------- saved lesson stats (persist in localStorage & only track in lessons) ---------- */
const LS_LESSON_STATS = 'khmerLessonStats';

function loadSavedLessonStats(){
  try {
    const raw = localStorage.getItem(LS_LESSON_STATS);
    if(raw){
      const parsed = JSON.parse(raw);
      if(parsed && typeof parsed.keys === 'number') return parsed;
    }
  } catch(e){}

  // Check legacy totals so existing count (like 534 from user's screen) is preserved!
  let legacyKeys = 0;
  let legacyBestWpm = 0;
  try {
    const leg = JSON.parse(localStorage.getItem('khmerGlobalStats') || '{}');
    if(leg && leg.keys) legacyKeys = leg.keys;
    if(leg && leg.bestWpm) legacyBestWpm = leg.bestWpm;
  } catch(e){}

  return {
    keys: legacyKeys || 0,
    correct: legacyKeys || 0,
    wrong: 0,
    bestWpm: legacyBestWpm || 0,
    wpm: legacyBestWpm || 0,
    accuracy: 100
  };
}

let savedLessonStats = loadSavedLessonStats();
window.savedLessonStats = savedLessonStats;

function saveLessonStats(){
  try {
    localStorage.setItem(LS_LESSON_STATS, JSON.stringify(savedLessonStats));
  } catch(e){}
}

const statKeysEl = document.getElementById('statKeys');
const statAccuracyEl = document.getElementById('statAccuracy');
const statWpmEl = document.getElementById('statWpm');
const statMasteryEl = document.getElementById('statMastery');

function bump(el: any){
  if(!el) return;
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}

function updateLessonStatsUI(){
  if(statKeysEl){
    statKeysEl.textContent = savedLessonStats.keys;
    bump(statKeysEl);
  }
  if(statAccuracyEl){
    statAccuracyEl.textContent = (savedLessonStats.accuracy || 100) + '%';
  }
  if(statWpmEl){
    statWpmEl.textContent = savedLessonStats.wpm || savedLessonStats.bestWpm || 0;
  }

  const gk = document.getElementById('gStatKeys'); if(gk) gk.textContent = savedLessonStats.keys;
  const ga = document.getElementById('gStatAcc'); if(ga) ga.textContent = (savedLessonStats.accuracy || 100) + '%';
  const gw = document.getElementById('gStatWpm'); if(gw) gw.textContent = savedLessonStats.wpm || savedLessonStats.bestWpm || 0;
  if(typeof window.updateSettingsStorageStats === 'function') window.updateSettingsStorageStats();
}

// Initial display on startup so saved values (e.g. 534) appear immediately
updateLessonStatsUI();

var recordKeystroke = function(correct: any){
  // ONLY track and go up when learning lessons!
  const isAdaptiveActive = (typeof PK_ADAPTIVE !== 'undefined' && typeof PK_ADAPTIVE.isActive === 'function' && PK_ADAPTIVE.isActive());
  if((typeof lessonActive === 'undefined' || !lessonActive) && !isAdaptiveActive) return;

  savedLessonStats.keys++;
  if(correct) savedLessonStats.correct++;
  else savedLessonStats.wrong++;

  const attempts = savedLessonStats.correct + savedLessonStats.wrong;
  const acc = attempts > 0 ? Math.min(100, Math.max(0, Math.round((savedLessonStats.correct / attempts) * 100))) : 100;
  savedLessonStats.accuracy = acc;

  // Calculate live lesson WPM
  if(typeof lessonStartTime !== 'undefined' && lessonStartTime > 0){
    const elapsedMin = (Date.now() - lessonStartTime) / 60000;
    if(elapsedMin >= 0.04){
      const typedCount = (typeof lessonIndex === 'number' ? lessonIndex : 1);
      const rawLiveWpm = (elapsedMin > 0 && Number.isFinite(elapsedMin)) ? (typedCount / 5) / elapsedMin : 0;
      const liveWpm = (Number.isFinite(rawLiveWpm) && rawLiveWpm >= 0) ? Math.min(180, Math.max(0, Math.round(rawLiveWpm))) : 0;
      if(liveWpm > 0){
        savedLessonStats.wpm = liveWpm;
        if(liveWpm > (savedLessonStats.bestWpm || 0)){
          savedLessonStats.bestWpm = liveWpm;
        }
      }
    }
  }

  saveLessonStats();
  updateLessonStatsUI();

  [25,100,250,500,1000,2500].forEach(m=>{
    if(savedLessonStats.keys === m) achievementOnce('keys-'+m, pkIcon('flame', 20), `${m} keys typed!`, 'Keep the momentum going');
  });
}

function recordLessonBackspace(){
  const isAdaptiveActive = (typeof PK_ADAPTIVE !== 'undefined' && typeof PK_ADAPTIVE.isActive === 'function' && PK_ADAPTIVE.isActive());
  if((typeof lessonActive === 'undefined' || !lessonActive) && !isAdaptiveActive) return;
  if(savedLessonStats.keys > 0) savedLessonStats.keys--;
  if(savedLessonStats.correct > 0) savedLessonStats.correct--;

  const attempts = savedLessonStats.correct + savedLessonStats.wrong;
  const acc = attempts > 0 ? Math.min(100, Math.max(0, Math.round((savedLessonStats.correct / attempts) * 100))) : 100;
  savedLessonStats.accuracy = acc;

  saveLessonStats();
  updateLessonStatsUI();
}

window.recordLessonBackspace = recordLessonBackspace;

function updateMasteryStat(){
  const total = LESSONS.length;
  const done = LESSONS.filter((l: any)=>{ const b = getLessonBest(l.id); return b && b.mastered; }).length;
  (statMasteryEl as any).textContent = done + '/' + total;
  bump(statMasteryEl);
  const gm = document.getElementById('gStatMastery'); if(gm) gm.textContent = done + '/' + total;
  if(typeof window.updateSettingsStorageStats === 'function') window.updateSettingsStorageStats();
  if(done === total) achievementOnce('all-lessons', pkIcon('crown', 20), 'Temple Master!', 'All ' + total + ' lessons mastered');
  else if(done === Math.ceil(total/2)) achievementOnce('half-lessons', pkIcon('castle', 20), 'Halfway there', done + ' of ' + total + ' lessons mastered');
}

function checkStreakAchievement(s: any){
  [5,10,15,20,30].forEach(m=>{
    if(s === m) achievementOnce('streak-'+m, pkIcon('zap', 20), `${m}-word streak!`, 'The temple trial heats up');
  });
}


function initStatisticsDashboard(){
  function escapeHtml(s: any){
    return String(s || '').replace(/[&<>"']/g, ch => (({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'} as Record<string, string>)[ch] || ch));
  }

  function safeGet(k: any, fallback: any){
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const v = localStorage.getItem(k);
      return v !== null ? v : fallback;
    } catch(e) {
      return fallback;
    }
  }

  function safeSet(k: any, val: any){
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(k, String(val));
    } catch(e) {}
  }

  /* ---------- global (all-time) stats tracking ---------- */
  function getTotalsKey(){
    return (typeof window !== 'undefined' && window.LS && window.LS.totals) ? window.LS.totals : 'khmerGlobalStats';
  }

  function loadTotals(){
    try{ return JSON.parse(safeGet(getTotalsKey(), 'null')) || { keys:0, correct:0, seconds:0, bestWpm:0, days:[] }; }
    catch(e){ return { keys:0, correct:0, seconds:0, bestWpm:0, days:[] }; }
  }
  const totals = loadTotals();

  function markDayPracticed(){
    const today = new Date().toISOString().slice(0, 10);
    if(!totals.days.includes(today)){
      totals.days.push(today);
    }
  }

  let totalsSaveTimer: any = null;
  function scheduleTotalsSave(){
    if(!totalsSaveTimer){
      totalsSaveTimer = setTimeout(() => {
        totalsSaveTimer = null;
        safeSet(getTotalsKey(), JSON.stringify(totals));
      }, 1000);
    }
  }
  function flushTotalsSaveImmediately(){
    if(totalsSaveTimer){
      clearTimeout(totalsSaveTimer);
      totalsSaveTimer = null;
    }
    safeSet(getTotalsKey(), JSON.stringify(totals));
  }
  if(typeof window !== 'undefined'){
    window.addEventListener('beforeunload', flushTotalsSaveImmediately);
    window.addEventListener('pkLessonCompleted', flushTotalsSaveImmediately);
  }

  const origRecordKeystroke = recordKeystroke;
  recordKeystroke = function(correct: any){
    const isAdaptiveActive = (typeof PK_ADAPTIVE !== 'undefined' && typeof PK_ADAPTIVE.isActive === 'function' && PK_ADAPTIVE.isActive());
    if((typeof lessonActive === 'undefined' || !lessonActive) && !isAdaptiveActive) return;
    origRecordKeystroke(correct);
    markDayPracticed();
    totals.keys = savedLessonStats.keys;
    totals.correct = savedLessonStats.correct;
    const wpmNow = parseInt((statWpmEl as any).textContent, 10) || 0;
    if(wpmNow > totals.bestWpm) totals.bestWpm = wpmNow;
    scheduleTotalsSave();
  };

  setInterval(() => {
    if (document.hidden) return;
    const isAdaptive = (typeof PK_ADAPTIVE !== 'undefined' && typeof PK_ADAPTIVE.isActive === 'function' && PK_ADAPTIVE.isActive());
    const isLesson = (typeof lessonActive !== 'undefined' && lessonActive);
    const isRace = (typeof raceActive !== 'undefined' && raceActive);
    const isTrial = (typeof trialActive !== 'undefined' && trialActive);
    if (!isAdaptive && !isLesson && !isRace && !isTrial) return;
    totals.seconds += 5;
    safeSet(getTotalsKey(), JSON.stringify(totals));
  }, 5000);

  function currentStreakDays(days: any){
    const set = new Set(days);
    let streak = 0;
    let d = new Date();
    while(true){
      const key = d.toISOString().slice(0,10);
      if(set.has(key)){ streak++; d.setDate(d.getDate()-1); }
      else break;
    }
    return streak;
  }

  /* ---------- statistics dashboard ---------- */
  const statsModal = document.getElementById('statsModal');
  const statsGrid = document.getElementById('statsGrid');
  const statsLessonBars = document.getElementById('statsLessonBars');
  /* Exposes a snapshot of the learner's real progress stats (lessons,
     streak, WPM, trial/race bests) for use outside this closure — the
     account panel in the auth modal reads this to show live progress. */
  window.getAccountSnapshot = function(){
    const t = loadTotals();
    const acc = t.keys > 0 ? Math.round((t.correct / t.keys) * 100) : 100;
    const streak = currentStreakDays(t.days);
    const lessonsMastered = LESSONS.filter((l: any)=>{ const b = getLessonBest(l.id); return b && b.mastered; }).length;
    let trialBest = 0;
    try{ trialBest = parseInt(localStorage.getItem('khmerTrialBest') || '0', 10) || 0; }catch(e){}
    let raceBestWpm = 0;
    RACE_DIFFICULTIES.forEach(d=>{
      RACE_LENGTHS.forEach(len=>{
        const rec = getRaceBest(d, len);
        if(rec && rec.wpm > raceBestWpm) raceBestWpm = rec.wpm;
      });
    });
    return {
      lessonsMastered, totalLessons: LESSONS.length,
      streak, trialBest, raceBestWpm,
      bestWpm: t.bestWpm, accuracy: acc,
      totalChars: t.keys, practiceMinutes: Math.round(t.seconds / 60), daysPracticed: t.days.length,
    };
  };

  /* ---------- lessons leaderboard ----------
     Uses Firestore when FIREBASE_CONFIG (near the top of the file)
     has been filled in, so everyone who visits shares one board.
     Falls back automatically to a per-device localStorage board
     when Firebase isn't configured or a request fails, so the
     feature always works even with zero setup. */
  const LESSONS_LB_KEY = 'khmerLessonsLeaderboard';
  const LESSONS_LB_NAME_KEY = 'khmerLessonsLbName';
  const LESSONS_LB_COLLECTION = 'lessons_leaderboard';

  function lbSlug(name: any){
    return (name || '').trim().toLowerCase().replace(/[^a-z0-9_\-]+/g, '_').slice(0, 60) || 'anon';
  }
  function loadLessonsLeaderboardLocal(){
    try{
      const raw = localStorage.getItem(LESSONS_LB_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    }catch(e){ return []; }
  }
  function saveLessonsLeaderboardLocal(list: any){
    try{ localStorage.setItem(LESSONS_LB_KEY, JSON.stringify(list)); }catch(e){}
  }
  function upsertLessonsLeaderboardLocal(name: any, mastered: any, total: any){
    const trimmed = (name || '').trim();
    if(!trimmed) return;
    const list = loadLessonsLeaderboardLocal();
    const key = trimmed.toLowerCase();
    const idx = list.findIndex(e=> e.name.toLowerCase() === key);
    const entry = {name: trimmed, mastered, total, updatedAt: Date.now()};
    if(idx === -1) list.push(entry); else list[idx] = entry;
    list.sort((a,b)=> b.mastered - a.mastered || a.name.localeCompare(b.name));
    saveLessonsLeaderboardLocal(list.slice(0, 50));
  }

  async function loadLessonsLeaderboardRemote(){
    const snap = await (fbDb as any).collection(LESSONS_LB_COLLECTION).orderBy('mastered', 'desc').limit(50).get();
    return snap.docs.map((d: any)=> d.data());
  }
  async function upsertLessonsLeaderboardRemote(name: any, mastered: any, total: any){
    const trimmed = (name || '').trim();
    if(!trimmed) return;
    await (fbDb as any).collection(LESSONS_LB_COLLECTION).doc(lbSlug(trimmed)).set({
      name: trimmed.slice(0, 24), mastered, total,
      updatedAt: (firebase as any).firestore.FieldValue.serverTimestamp(),
    }, {merge:true});
  }

  async function loadLessonsLeaderboard(){
    if(window.fbEnabled){
      try{ return await loadLessonsLeaderboardRemote(); }
      catch(e){ /* fall through to local */ }
    }
    return loadLessonsLeaderboardLocal();
  }
  async function upsertLessonsLeaderboard(name: any, mastered: any, total: any){
    if(window.fbEnabled){
      try{ await upsertLessonsLeaderboardRemote(name, mastered, total); return; }
      catch(e){ /* fall through to local */ }
    }
    upsertLessonsLeaderboardLocal(name, mastered, total);
  }

  const lessonsLbSubtitle = document.getElementById('lessonsLbSubtitle');
  if(lessonsLbSubtitle){
    const isKm = document.documentElement.classList.contains('site-km-mode');
    if(window.fbEnabled){
      lessonsLbSubtitle.setAttribute('data-en', 'A shared leaderboard — everyone who visits can see this.');
      lessonsLbSubtitle.setAttribute('data-km', 'តារាងអ្នកឈ្នះរួម — អ្នកទស្សនាទាំងអស់អាចមើលឃើញ។');
    } else {
      lessonsLbSubtitle.setAttribute('data-en', 'See who has mastered the most lessons on this device.');
      lessonsLbSubtitle.setAttribute('data-km', 'មើលថាអ្នកណាបានស្ទាត់ជំនាញមេរៀនច្រើនជាងគេនៅលើឧបករណ៍នេះ។');
    }
    lessonsLbSubtitle.textContent = lessonsLbSubtitle.getAttribute(isKm ? 'data-km' : 'data-en');
  }

  let lessonsLbLoadToken = 0;
  async function renderLessonsLeaderboard(){
    const listEl = document.getElementById('lessonsLbList');
    if(!listEl) return;
    const myToken = ++lessonsLbLoadToken;
    listEl.innerHTML = `<li class="race-lb-empty i18n-t" data-en="Loading…" data-km="កំពុងផ្ទុក…">Loading…</li>`;
    let list: any[] = [];
    try{ list = await loadLessonsLeaderboard(); }catch(e){ list = []; }
    if(myToken !== lessonsLbLoadToken) return; // a newer render started; drop this stale one
    if(!list.length){
      listEl.innerHTML = `<li class="race-lb-empty i18n-t" data-en="No one on the board yet — save your score to be first!" data-km="មិនទាន់មានអ្នកនៅលើតារាងនេះទេ — រក្សាទុកពិន្ទុរបស់អ្នកជាមុនគេ!">No one on the board yet — save your score to be first!</li>`;
      return;
    }
    const isKm = document.documentElement.classList.contains('site-km-mode');
    listEl.innerHTML = list.map((e,i)=>
      `<li class="race-lb-row${i===0 ? ' rank-1' : ''}" style="animation-delay:${i*35}ms">
        <span class="race-lb-rank">${i===0 ? pkIcon('crown', 14) : i===1 ? pkIcon('award', 14) : i===2 ? pkIcon('star', 14) : (i+1)}</span>
        <span class="race-lb-name">${escapeHtml(e.name || '')}</span>
        <span class="race-lb-score"><b>${e.mastered || 0}</b>/${e.total || 0} ${isKm ? 'ស្ទាត់' : 'mastered'}</span>
      </li>`
    ).join('');
  }

  let currentStatsLayout = 'standard';

  function renderStats(targetLayout?: any){
    if(targetLayout) currentStatsLayout = targetLayout;
    else if(typeof currentLayoutId !== "undefined") currentStatsLayout = currentLayoutId;

    const curL = (currentStatsLayout || "standard").toLowerCase();
    const isEnglishLayout = curL === "english";
    const isKm = document.documentElement.classList.contains("site-km-mode");

    const t = loadTotals();
    const acc = t.keys > 0 ? Math.round((t.correct / t.keys) * 100) : 100;
    const mins = Math.round(t.seconds / 60);
    const streak = currentStreakDays(t.days);

    const layoutLessons = (typeof window !== "undefined" && window.LESSON_SETS && window.LESSON_SETS[curL]) || LESSONS;
    const layoutLevels = (typeof window !== "undefined" && window.LEVEL_SETS && window.LEVEL_SETS[curL]) || LEVELS;

    const lessonsMastered = layoutLessons.filter((l: any)=>{ const b = getLessonBest(l.id); return b && b.mastered; }).length;
    let layoutSummary = null;
    let layoutKeys = t.keys;
    let layoutAcc = acc;
    let layoutBestWpm = t.bestWpm;
    let layoutCompletedLessons = lessonsMastered;
    let layoutTotalLessons = layoutLessons.length;

    const progressApi = (typeof window !== "undefined" && window.PK_PROGRESS) || (typeof global !== "undefined" && global.PK_PROGRESS);
    if(progressApi && typeof progressApi.getLearnerSummary === "function"){
      layoutSummary = progressApi.getLearnerSummary(curL);
      if(layoutSummary){
        layoutKeys = layoutSummary.totalTypingUnits || t.keys;
        layoutAcc = layoutSummary.overallAccuracy || acc;
        if(layoutSummary.lessons){
          layoutCompletedLessons = layoutSummary.lessons.mastered || 0;
          layoutTotalLessons = layoutSummary.lessons.total || layoutLessons.length;
        }
      }
    }

    let trialBest = 0;
    try{ trialBest = parseInt(localStorage.getItem("khmerTrialBest") || "0", 10) || 0; }catch(e){}

    let raceBestWpmOverall = 0;
    RACE_DIFFICULTIES.forEach(d=>{
      RACE_LENGTHS.forEach(len=>{
        const rec = getRaceBest(d, len);
        if(rec && rec.wpm > raceBestWpmOverall) raceBestWpmOverall = rec.wpm;
      });
    });

    const overallPct = layoutTotalLessons ? Math.round((layoutCompletedLessons / layoutTotalLessons) * 100) : 0;
    const R = 29, C = 2 * Math.PI * R;
    
    const heroTitle = isKm
      ? `${layoutCompletedLessons} នៃ ${layoutTotalLessons} មេរៀនដែលស្ទាត់`
      : `${layoutCompletedLessons} of ${layoutTotalLessons} lessons mastered`;
    
    const statsHero = document.getElementById("statsHero");
    if (statsHero) {
      statsHero.innerHTML = `
        <div class="stats-ring-wrap">
          <svg viewBox="0 0 74 74">
            <defs><linearGradient id="statsRingGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="var(--gold)"/><stop offset="100%" stop-color="var(--gold-bright)"/>
            </linearGradient></defs>
            <circle class="stats-ring-track" cx="37" cy="37" r="${R}"/>
            <circle class="stats-ring-fill" cx="37" cy="37" r="${R}"
              stroke-dasharray="${C}" stroke-dashoffset="${C}"/>
          </svg>
          <div class="stats-ring-label">${overallPct}%</div>
        </div>
        <div class="stats-hero-text">
          <p class="stats-hero-title i18n-t" data-en="${layoutCompletedLessons} of ${layoutTotalLessons} lessons mastered" data-km="${layoutCompletedLessons} នៃ ${layoutTotalLessons} មេរៀនដែលស្ទាត់">${heroTitle}</p>
          <div class="stats-hero-sub i18n-t" data-en="Best run: &lt;b&gt;${t.bestWpm} WPM&lt;/b&gt; · &lt;b&gt;${acc}%&lt;/b&gt; accuracy" data-km="ល្បឿនល្អបំផុត: &lt;b&gt;${t.bestWpm} WPM&lt;/b&gt; · សុក្រឹតភាព &lt;b&gt;${acc}%&lt;/b&gt;">${isKm ? `ល្បឿនល្អបំផុត: <b>${t.bestWpm} WPM</b> · សុក្រឹតភាព <b>${acc}%</b>` : `Best run: <b>${t.bestWpm} WPM</b> · <b>${acc}%</b> accuracy`}</div>
        </div>
        <div class="stats-hero-streak">${pkIcon("flame", 15)} <span class="i18n-t" data-en="${streak}-day streak" data-km="${streak} ថ្ងៃជាប់គ្នា">${isKm ? `${streak} ថ្ងៃជាប់គ្នា` : `${streak}-day streak`}</span></div>`;
      requestAnimationFrame(()=>{
        const fill = statsHero.querySelector(".stats-ring-fill");
        if(fill) (fill as any).style.strokeDashoffset = String(C - (overallPct/100)*C);
      });
    }

    // Top Navigation Tabs inside Statistics Modal
    const layoutTabsHtml = `
      <div class="stats-layout-bar" role="tablist" aria-label="Statistics Layout Filter">
        <button type="button" class="stats-layout-pill ${curL === "standard" ? "active" : ""}" data-stats-layout="standard">${isKm ? "ក្តារចុចស្តង់ដារ" : "Khmer Standard"}</button>
        <button type="button" class="stats-layout-pill ${curL === "nida" ? "active" : ""}" data-stats-layout="nida">${isKm ? "ក្តារចុចនីដា" : "Khmer NiDA"}</button>
        <button type="button" class="stats-layout-pill ${curL === "english" ? "active" : ""}" data-stats-layout="english">${isKm ? "អង់គ្លេស (US)" : "English (US)"}</button>
      </div>
    `;

    // Metric Explainer Banner
    const metricExplainerHtml = `
      <div class="stats-metric-note">
        <span class="smn-badge">${pkIcon("info", 12)} ${isEnglishLayout ? "WPM FORMULA" : "KHMER SPEED FORMULA"}</span>
        <span class="smn-desc">${isEnglishLayout
          ? (isKm ? "គណនាតាមស្តង់ដារអន្តរជាតិ: ៥ តួអក្សរ = ១ ពាក្យ (WPM)។" : "Calculated with the international typing standard: 5 characters = 1 word (WPM).")
          : (isKm ? "វាស់វែងជាតួអក្សរក្នុងមួយនាទី (CPM) និង WPM ស្តង់ដារ (៥ ឯកតាវាយខ្មែរ = ១ ពាក្យ)។" : "Measured in Characters Per Minute (CPM) and Standardized WPM (5 Khmer typing units = 1 word).")}</span>
      </div>
    `;

    // Render Navigation Controls into statsNavWrap
    let statsNavWrap = document.getElementById("statsNavWrap");
    if (!statsNavWrap && statsGrid) {
      statsNavWrap = document.createElement("div");
      statsNavWrap.id = "statsNavWrap";
      statsNavWrap.className = "stats-nav-bar-wrap";
      (statsGrid.parentNode as any).insertBefore(statsNavWrap, statsGrid);
    }
    if (statsNavWrap) {
      statsNavWrap.innerHTML = layoutTabsHtml + metricExplainerHtml;
    }

    const tiles = [
      [pkIcon("edit", 22), layoutKeys, isEnglishLayout ? "Total Keystrokes" : "Typing Units (CPM/WPM)", isEnglishLayout ? "គ្រាប់ចុចសរុប" : "តួអក្សរវាយសរុប"],
      [pkIcon("target", 22), layoutAcc + "%", "Avg Accuracy", "ភាពសុក្រឹតមធ្យម"],
      [pkIcon("zap", 22), layoutBestWpm + " WPM", "Best Speed", "ល្បឿនល្អបំផុត"],
      [pkIcon("timer", 22), mins + "m", "Practice Time", "រយៈពេលហាត់"],
      [pkIcon("scroll", 22), layoutCompletedLessons + "/" + layoutTotalLessons, "Lessons Mastered", "មេរៀនដែលស្ទាត់"],
      [pkIcon("flame", 22), streak, "Day Streak", "បន្តបន្ទាប់ (ថ្ងៃ)"],
      [pkIcon("castle", 22), trialBest, "Temple Trial Best", "ពិន្ទុសាកល្បងល្អបំផុត"],
      [pkIcon("flag", 22), raceBestWpmOverall, "Race Best WPM", "ប្រណាំង WPM ល្អបំផុត"],
      [pkIcon("calendar", 22), t.days.length, "Days Practiced", "ថ្ងៃដែលបានហាត់"],
    ];

    if (statsGrid) {
      statsGrid.innerHTML = tiles.map(([icon,val,en,km],i)=>
        `<div class="stat-tile" style="animation-delay:${i*45}ms">
          <div class="stat-tile-icon">${icon}</div>
          <div class="stat-tile-val">${val}</div>
          <div class="stat-tile-label i18n-t" data-en="${en}" data-km="${km}">${isKm ? km : en}</div>
        </div>`
      ).join("");
    }

    // Bind layout pill click handlers
    const pillEls = ((statsNavWrap || statsGrid) as any).querySelectorAll(".stats-layout-pill");
    pillEls.forEach((p: any) => {
      p.addEventListener("click", () => {
        const target = p.getAttribute("data-stats-layout");
        if(target) renderStats(target);
      });
    });

    const byLevel: Record<string, any> = {};
    layoutLessons.forEach((l: any)=>{ (byLevel[l.level] = byLevel[l.level]||[]).push(l); });
    if (statsLessonBars) {
      statsLessonBars.innerHTML = layoutLevels.map((lv: any,i: any)=>{
        const ls = byLevel[lv.id] || [];
        const done = ls.filter((l: any)=>{ const b = getLessonBest(l.id); return b && b.mastered; }).length;
        const pct = ls.length ? Math.round((done/ls.length)*100) : 0;
        const name = (lv.title.split('·')[1] || lv.title).trim();
        const complete = pct >= 100 ? ' is-complete' : '';
        const rawNum = lv.levelNumber != null ? Number(lv.levelNumber) : parseInt((String(lv.id).split('-').pop() as any).replace(/^L/i, ''), 10);
        const displayNum = !isNaN(rawNum) ? (rawNum < 10 ? '0' + rawNum : String(rawNum)) : String(lv.id);
        return `<div class="stats-bar-row${complete}" style="animation-delay:${i*55}ms">
          <span class="stats-bar-num">${complete ? pkIcon("check", 12) : displayNum}</span>
          <span class="stats-bar-name">${name}</span>
          <div class="stats-bar-track"><div class="stats-bar-fill" style="width:${pct}%"></div></div>
          <span class="stats-bar-pct">${pct}%</span></div>`;
      }).join('');
    }

    const statsRaceRecords = document.getElementById('statsRaceRecords');
    const lengthLabels: Record<string, any> = isKm
      ? {'15':'១៥វ','30':'៣០វ','60':'៦០វ','text':'អត្ថបទពេញ'}
      : {'15':'15s','30':'30s','60':'60s','text':'Full text'};
    const anyRaceRecord = RACE_DIFFICULTIES.some(d=> RACE_LENGTHS.some(len=> getRaceBest(d, len)));
    if(!anyRaceRecord){
      (statsRaceRecords as any).innerHTML = `<div class="race-record-empty">${isKm ? `មិនទាន់បានបញ្ចប់ការប្រណាំងណាមួយទេ — សាកល្បង ${pkIcon('flag', 14)} ប្រណាំងវាយអក្សរ!` : `No races completed yet — try ${pkIcon('flag', 14)} Typing Race!`}</div>`;
    } else {
      (statsRaceRecords as any).innerHTML = RACE_DIFFICULTIES.map((d,i)=>{
        const rows = RACE_LENGTHS.map(len=>{
          const rec = getRaceBest(d, len);
          const tag = lengthLabels[len];
          if(!rec) return `<div class="race-record-length-row"><span class="rr-tag">${tag}</span><span class="race-record-none">${isKm ? '— គ្មានកំណត់ត្រា —' : '— no record —'}</span></div>`;
          return `<div class="race-record-length-row"><span class="rr-tag">${tag}</span><span><b>${rec.wpm}</b> WPM · ${rec.accuracy}% · ${isKm ? 'ពិន្ទុ' : 'Score'} ${rec.score}</span></div>`;
        }).join('');
        const totalRaces = RACE_LENGTHS.reduce((sum,len)=>{ const r = getRaceBest(d,len); return sum + (r ? r.races : 0); }, 0);
        const diffKm = { easy: 'ងាយស្រួល', medium: 'មធ្យម', hard: 'ពិបាក' }[d] || d;
        const diffLabel = isKm ? diffKm : (d.charAt(0).toUpperCase() + d.slice(1));
        const racesLabel = isKm ? `${totalRaces} ការប្រណាំង` : `${totalRaces} race${totalRaces===1?'':'s'}`;
        return `<div class="race-record-card" style="animation-delay:${i*55}ms">
          <div class="race-record-card-head">
            <span class="race-record-diff">${diffLabel}</span>
            <span class="race-record-races">${racesLabel}</span>
          </div>
          <div class="race-record-lengths">${rows}</div>
        </div>`;
      }).join('');
    }

    // Render Achievements Showcase
    const achievementsContainer = document.getElementById('statsAchievementsGrid');
    const achievementsApi = (typeof window !== 'undefined' && window.PK_ACHIEVEMENTS) || (typeof global !== 'undefined' && global.PK_ACHIEVEMENTS);
    if(achievementsContainer && achievementsApi && typeof achievementsApi.getAll === 'function'){
      const allAch = achievementsApi.getAll();
      const countEl = document.getElementById('statsAchievementsCount');
      const unlockedCount = typeof achievementsApi.getUnlockedCount === 'function' ? achievementsApi.getUnlockedCount() : 0;
      if(countEl) countEl.textContent = `${unlockedCount} / ${allAch.length} ${isKm ? 'បានដោះសោ' : 'Unlocked'}`;

      achievementsContainer.innerHTML = allAch.map((a: any, i: any) => `
        <div class="ach-badge-card ${a.isUnlocked ? 'unlocked tier-' + a.tier : 'locked'}" style="animation-delay:${i*35}ms">
          <div class="ach-badge-icon">${pkIcon(a.icon || 'award', 18)}</div>
          <div class="ach-badge-info">
            <div class="ach-badge-title">${isKm ? a.titleKm : a.titleEn}</div>
            <div class="ach-badge-desc">${isKm ? a.descKm : a.descEn}</div>
            <div class="ach-badge-status">${a.isUnlocked ? (isKm ? 'បានសម្រេច' : 'Unlocked') : (isKm ? 'ជាប់សោ' : 'Locked')}</div>
          </div>
        </div>
      `).join('');
    }

    renderLessonsLeaderboard();
    const savedLbName = (function(){ try{ return localStorage.getItem(LESSONS_LB_NAME_KEY) || ''; }catch(e){ return ''; } })();
    const lessonsLbNameInput = document.getElementById('lessonsLbNameInput');
    if(lessonsLbNameInput && !(lessonsLbNameInput as any).value) (lessonsLbNameInput as any).value = savedLbName;
    if(savedLbName){
      upsertLessonsLeaderboard(savedLbName, lessonsMastered, LESSONS.length).then(renderLessonsLeaderboard);
    }
  }

  const lessonsLbSaveBtn = document.getElementById('lessonsLbSaveBtn');
  if(lessonsLbSaveBtn){
    lessonsLbSaveBtn.addEventListener('click', ()=>{
      const input = document.getElementById('lessonsLbNameInput');
      const name = (input && (input as any).value || '').trim();
      if(!name){ if(input) input.focus(); return; }
      try{ localStorage.setItem(LESSONS_LB_NAME_KEY, name); }catch(e){}
      const lessonsMastered = LESSONS.filter((l: any)=>{ const b = getLessonBest(l.id); return b && b.mastered; }).length;
      (lessonsLbSaveBtn as any).disabled = true;
      upsertLessonsLeaderboard(name, lessonsMastered, LESSONS.length)
        .then(renderLessonsLeaderboard)
        .finally(()=>{ (lessonsLbSaveBtn as any).disabled = false; bump(lessonsLbSaveBtn); });
    });
  }

  const statsOpenBtn = document.getElementById('statsOpenBtn');
  const statsCloseBtn = document.getElementById('statsCloseBtn');
  if(statsOpenBtn){
    statsOpenBtn.addEventListener('click', ()=>{
      try { renderStats(); } catch(err){ console.error('renderStats error:', err); }
      if(statsModal) statsModal.hidden = false;
      if(statsCloseBtn) statsCloseBtn.focus();
    });
  }
  function closeStatsModal(){
    if(typeof window.closeModalAnimated === 'function' && statsModal){
      window.closeModalAnimated(statsModal);
    } else if(statsModal){
      statsModal.hidden = true;
    }
  }
  if(statsCloseBtn) statsCloseBtn.addEventListener('click', closeStatsModal);
  if(statsModal) statsModal.addEventListener('click', e=>{ if(e.target === statsModal) closeStatsModal(); });


  /* =====================================================================
     LOCAL PROFILE (name + avatar, saved in this browser only)
     ===================================================================== */
  const PROFILE_KEY = 'khmerProfile';
  window.DEFAULT_AVATAR = (typeof window.generateAvatarDataUri === 'function') ? window.generateAvatarDataUri('phanna_kurosaki_default') : 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="%232563eb"/><circle cx="50" cy="38" r="18" fill="white"/><ellipse cx="50" cy="78" rx="28" ry="18" fill="white"/></svg>';
  function loadProfile(){
    try{ const p = JSON.parse(safeGet(PROFILE_KEY, 'null')) || { name:'Phanna Kurosaki', avatar:null };
      if(!p.avatar) p.avatar = window.DEFAULT_AVATAR;
      return p;
    }
    catch(e){ return { name:'Phanna Kurosaki', avatar: window.DEFAULT_AVATAR }; }
  }
  function saveProfile(p: any){ safeSet(PROFILE_KEY, JSON.stringify(p)); }
  let profile = loadProfile();

  function initials(name: any){
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if(!parts.length) return '?';
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }

  const profileAvatarImg = document.getElementById('profileAvatarImg');
  const profileAvatarFallback = document.getElementById('profileAvatarFallback');
  const profileAvatarInput = document.getElementById('profileAvatarInput');
  const profileNameDisplay = document.getElementById('profileNameDisplay');
  const profileSubstats = document.getElementById('profileSubstats');
  const profileStatsGrid = document.getElementById('profileStatsGrid');

  function refreshAvatarUI(){
    if(!profileAvatarImg) return;
    if(profile.avatar){
      (profileAvatarImg as any).src = profile.avatar;
      profileAvatarImg.hidden = false;
      if(profileAvatarFallback) profileAvatarFallback.style.display = 'none';
    } else {
      profileAvatarImg.hidden = true;
      if(profileAvatarFallback){
        profileAvatarFallback.style.display = 'inline';
        profileAvatarFallback.textContent = initials(profile.name);
      }
    }
  }


  function refreshProfileUI(){
    if(!profileNameDisplay && !profileStatsGrid) return;
    if(profileNameDisplay){
      profileNameDisplay.textContent = profile.name || 'Phanna Kurosaki';
      profileNameDisplay.setAttribute('data-text', profile.name || 'Phanna Kurosaki');
    }
    refreshAvatarUI();

    const isKm = document.documentElement.classList.contains('site-km-mode');
    const layoutCount = document.querySelectorAll('#layoutStrip .layout-pill').length || 3;
    const lessonTotal = typeof TOTAL_LESSONS_ALL_LAYOUTS !== "undefined" ? TOTAL_LESSONS_ALL_LAYOUTS : 86;
    if(profileSubstats){
      profileSubstats.textContent = isKm
        ? `• ${lessonTotal} មេរៀនបានបង្កើត · ${layoutCount} ប្លង់ក្តារចុច`
        : `• ${lessonTotal} lessons shipped · ${layoutCount} layouts live`;
    }

    const xpFill = document.getElementById('profileXpFill');
    const xpLabel = document.getElementById('profileXpLabel');
    const ROADMAP_PCT = 82;
    const ROADMAP_NEXT = 'race mode polish';
    const nextKm = 'សម្រួលការប្រណាំង';
    if(xpFill){
      xpFill.style.width = ROADMAP_PCT + '%';
    }
    if(xpLabel){
      xpLabel.innerHTML = isKm
        ? `<b>${ROADMAP_PCT}%</b> ឆ្ពោះទៅ v1.0 — បន្ទាប់គឺ ${nextKm}`
        : `<b>${ROADMAP_PCT}%</b> toward v1.0 — ${ROADMAP_NEXT} next`;
    }
    if(profileSidebar) profileSidebar.classList.add('tier-5');

    const cl = document.documentElement.classList;
    const isLightSurface = cl.contains('theme-light') || cl.contains('theme-sepia');
    let accentCol = isLightSurface ? '#0284c7' : '#ffd166';
    let successCol = isLightSurface ? '#047857' : '#5fd694';
    try {
      const cs = getComputedStyle(document.documentElement);
      accentCol = (cs.getPropertyValue('--gold-bright') || cs.getPropertyValue('--gold') || '').trim() || accentCol;
      successCol = (cs.getPropertyValue('--success-ink') || '').trim() || successCol;
    } catch (e) {}
    const tealCol = isLightSurface ? '#0f766e' : '#2dd4a7';
    const crimsonCol = isLightSurface ? '#be123c' : '#ff5a70';

    const tiles = [
      [lessonTotal, isKm ? 'មេរៀនបានបង្កើត' : 'Lessons Crafted', pkIcon('book', 20), accentCol],
      [layoutCount, isKm ? 'ប្លង់ក្តារចុច' : 'Layouts Designed', pkIcon('keyboard', 20), tealCol],
      ['100%', isKm ? 'បង្កើតដោយផ្ទាល់' : 'Solo-Built', pkIcon('tool', 20), crimsonCol],
      ['2026', isKm ? 'បង្កើតតាំងពី' : 'Founder Since', pkIcon('crown', 20), accentCol],
      ['0', isKm ? 'ពាណិជ្ជកម្ម' : 'Ads', pkIcon('ban', 20), successCol],
      ['24/7', isKm ? 'កំពុងអភិវឌ្ឍន៍' : 'Actively Building', pkIcon('zap', 20), successCol, true],
    ];
    (profileStatsGrid as any).innerHTML = tiles.map(([val,label,icon,accent,live],i)=>
      `<div class="stat-tile" style="--tile-accent:${accent};--tile-delay:${(i*0.06).toFixed(2)}s">${live ? '<span class="stat-tile-live" aria-hidden="true"></span>' : ''}<div class="stat-tile-icon">${icon}</div><div class="stat-tile-val">${val}</div><div class="stat-tile-label">${label}</div></div>`
    ).join('');
  }

  /* -- profile expand/collapse -- */
  const profileSidebar = document.getElementById('profileSidebar');
  function setProfileExpanded(on: any){
    if(!profileSidebar) return;
    profileSidebar.classList.toggle('collapsed', !on);
    profileSidebar.classList.toggle('expanded', on);
    profileSidebar.setAttribute('aria-expanded', String(on));
  }
  if(profileSidebar){
    profileSidebar.addEventListener('click', (e)=>{
      if((e.target as any).closest('button, input')) return;
      setProfileExpanded(profileSidebar.classList.contains('collapsed'));
    });
    profileSidebar.addEventListener('keydown', (e)=>{
      if(e.target !== profileSidebar) return;
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        setProfileExpanded(profileSidebar.classList.contains('collapsed'));
      }
    });

    /* -- subtle 3D tilt parallax on mouse move -- */
    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!prefersReducedMotion && window.matchMedia && window.matchMedia('(hover: hover)').matches){
      profileSidebar.addEventListener('mousemove', (e)=>{
        const r = profileSidebar.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        const tiltX = (px - 0.5) * 6;
        const tiltY = (0.5 - py) * 6;
        profileSidebar.style.setProperty('--tiltX', tiltX.toFixed(2) + 'deg');
        profileSidebar.style.setProperty('--tiltY', tiltY.toFixed(2) + 'deg');
      });
      profileSidebar.addEventListener('mouseleave', ()=>{
        profileSidebar.style.setProperty('--tiltX', '0deg');
        profileSidebar.style.setProperty('--tiltY', '0deg');
      });
    }
  }

  /* -- edit avatar (resized client-side, stored as a data URL) -- */
  if(profileAvatarInput){
    profileAvatarInput.addEventListener('change', ()=>{
      const file = (profileAvatarInput as any).files && (profileAvatarInput as any).files[0];
      if(!file) return;
      const img = new Image();
      const reader = new FileReader();
      reader.onload = ()=>{
        img.onload = ()=>{
          const size = 160;
          const canvas = document.createElement('canvas');
          canvas.width = size; canvas.height = size;
          const ctx = canvas.getContext('2d');
          const scale = Math.max(size / img.width, size / img.height);
          const w = img.width * scale, h = img.height * scale;
          (ctx as any).drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
          profile.avatar = canvas.toDataURL('image/jpeg', 0.85);
          saveProfile(profile);
          refreshProfileUI();
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  refreshProfileUI();
  document.addEventListener('pk-theme-changed', refreshProfileUI);
  window.addEventListener('storage', (ev) => {
    if (!ev || !ev.key || ev.key === 'khmerSettingTheme' || ev.key === 'khmerSettingAccent' || ev.key === 'khmerSettingAccentCustom') {
      refreshProfileUI();
    }
  });
}

if(document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", initStatisticsDashboard);
} else {
  initStatisticsDashboard();
}
