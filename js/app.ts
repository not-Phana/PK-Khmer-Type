/* ============================================================
   PK Khmer Type — Application Bootstrapper & Lifecycle
   ============================================================ */

/* Anti-clickjacking / UI Redressing Frame-Busting Defense */
(function preventClickjacking() {
  if (typeof window !== "undefined" && window.top && window.self && window.top !== window.self) {
    try {
      if (window.top.location.hostname !== window.self.location.hostname) {
        window.top.location.href = window.self.location.href;
      }
    } catch (_e: unknown) {
      try {
        window.top.location.href = window.self.location.href;
      } catch (_err) {
        if (typeof document !== "undefined" && document.documentElement) {
          document.documentElement.style.display = "none";
        }
      }
    }
  }
})();

async function loadExternalData(){
  try {
    const basePrefix = (typeof window !== "undefined" && window.__IS_REI_SUBDIR__) ? "../" : "";
    const [kbRes, lsRes, tcRes] = await Promise.all([
      fetch(basePrefix + "data/keyboard.json").catch(()=>null),
      fetch(basePrefix + "data/lessons.json").catch(()=>null),
      fetch(basePrefix + "data/typing-content.json").catch(()=>null)
    ]);
    if(kbRes && kbRes.ok){
      const kbData = await kbRes.json();
      if(typeof applyKeyboardData === "function") applyKeyboardData(kbData);
    }
    if(lsRes && lsRes.ok){
      const lsData = await lsRes.json();
      if(typeof applyLessonsData === "function") applyLessonsData(lsData);
    }
    if(tcRes && tcRes.ok){
      const tcData = await tcRes.json();
      if(typeof applyTypingContentData === "function") applyTypingContentData(tcData);
    }
    if(typeof loadAllCurricula === "function"){
      await loadAllCurricula();
    }
  } catch(e) {
    // Silent fallback: in-memory data already active
  }
}

function initApp(){
  // Synchronize performance / reduced motion mode immediately on startup
  try {
    const savedPerf = localStorage.getItem("khmerSettingPerformanceMode");
    const savedAnim = localStorage.getItem("khmerSettingAnimationMode");
    const savedReduced = localStorage.getItem("khmerSettingReducedMotion");
    const isPerf = (savedPerf === "1") || (savedAnim === "off") || (savedReduced === "1");
    if (isPerf) {
      document.documentElement.classList.add("performance-mode", "anim-mode-off", "reduce-motion", "reduced-motion", "hide-key-fx", "hide-motes", "hide-cursor-shockwave");
      document.documentElement.classList.remove("anim-mode-full", "anim-mode-minimal");
    } else if (savedAnim === "full") {
      document.documentElement.classList.add("anim-mode-full");
      document.documentElement.classList.remove("performance-mode", "anim-mode-off", "anim-mode-minimal", "reduce-motion", "reduced-motion");
    } else {
      // Default for new visitors: Minimal mode (snappy, zero-lag, no continuous animations)
      document.documentElement.classList.add("anim-mode-minimal", "hide-key-fx", "hide-motes", "hide-cursor-shockwave");
      document.documentElement.classList.remove("performance-mode", "anim-mode-off", "anim-mode-full", "reduce-motion", "reduced-motion");
      const motesEl = document.getElementById("motes");
      if (motesEl) motesEl.innerHTML = "";
    }
  } catch(e){}

  // Restore hardware gate bypass if previously dismissed in this session
  try {
    if (sessionStorage.getItem("pk_mobile_gate_bypass") === "1") {
      document.documentElement.classList.add("pk-mobile-gate-dismissed");
    }
  } catch(e){}

  // Synchronous initial render for zero-delay offline startup (skip rebuild if keyboard.js already rendered current layout)
  try {
    const kbEl = document.getElementById("keyboard");
    if (typeof buildBoard === "function" && (!kbEl || kbEl.children.length === 0 || window.__pkBuiltLayoutId !== window.currentLayoutId)) {
      buildBoard();
    }
  } catch(e){ console.error("buildBoard error:", e); }
  try { if(typeof syncLayoutUI === "function") syncLayoutUI(window.currentLayoutId); } catch(e){}
  try { if(typeof render === "function") render(); } catch(e){ console.error("render error:", e); }
  try { if(typeof renderLessonStrip === "function") renderLessonStrip(); } catch(e){ console.error("renderLessonStrip error:", e); }
  try { if(typeof syncHandsToggleUI === "function") syncHandsToggleUI(); } catch(e){}
  try { if(typeof updateHandsOverlay === "function") updateHandsOverlay(); } catch(e){ console.error("updateHandsOverlay error:", e); }
  try { if(typeof updateMasteryStat === "function") updateMasteryStat(); } catch(e){ console.error("updateMasteryStat error:", e); }
  try { if(typeof restoreSavedLessonSession === "function") restoreSavedLessonSession(); } catch(e){ console.error("restoreSavedLessonSession error:", e); }
  window.__pkBootComplete = true;

  // Re-measure hand kinematics and enrich external JSONs after any active desktop transition settles
  const runDeferredPostReveal = () => {
    if(typeof requestAnimationFrame === "function"){
      requestAnimationFrame(()=>{
        try { if(typeof updateHandsOverlay === "function") updateHandsOverlay(); } catch(e){}
      });
    }
    if(document.fonts && document.fonts.ready){
      document.fonts.ready.then(()=>{
        try { if(typeof updateHandsOverlay === "function") updateHandsOverlay(); } catch(e){}
      }).catch(()=>{});
    }

    // Async data enrichment when hosted on server
    loadExternalData();
  };

  if(typeof window.pkWhenTransitionSettled === "function"){
    window.pkWhenTransitionSettled(runDeferredPostReveal);
  } else {
    runDeferredPostReveal();
  }

  window.addEventListener("resize", ()=>{
    if(document.documentElement && document.documentElement.classList.contains("pk-vt-active") && typeof window.pkWhenTransitionSettled === "function"){
      window.pkWhenTransitionSettled(()=>{
        try { if(typeof updateHandsOverlay === "function") updateHandsOverlay(); } catch(e){}
      });
      return;
    }
    try { if(typeof updateHandsOverlay === "function") updateHandsOverlay(); } catch(e){}
  });
}

if(document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}

// App install (PWA) & Service Worker registration
(function(){
  const installBtn = document.getElementById("installAppBtn");
  let deferredPrompt: any = null;

  function isStandalone(){
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }
  function isIOS(){
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  if(!isStandalone() && installBtn){
    window.addEventListener("beforeinstallprompt", (e)=>{
      e.preventDefault();
      deferredPrompt = e;
      installBtn.hidden = false;
    });
    window.addEventListener("appinstalled", ()=>{
      installBtn.hidden = true;
      deferredPrompt = null;
      if(typeof showToast === "function") showToast(pkIcon("smartphone", 18), "Installed", "PK Khmer Type is on your home screen now.");
    });

    if(isIOS() && !deferredPrompt){
      installBtn.hidden = false;
    }

    installBtn.addEventListener("click", async ()=>{
      if(deferredPrompt){
        installBtn.hidden = true;
        deferredPrompt.prompt();
        try{ await deferredPrompt.userChoice; }catch(e){}
        deferredPrompt = null;
        return;
      }
      if(isIOS()){
        if(typeof templeConfirm === "function"){
          await templeConfirm(
            "Tap the Share icon in Safari, then choose \"Add to Home Screen\" to install PK Khmer Type as an app.",
            { title:"Install on iPhone / iPad", icon: pkIcon("smartphone", 24), confirmLabel:"Got it", cancelLabel:"Got it" }
          );
        }
        return;
      }
      if(typeof showToast === "function"){
        showToast(pkIcon("smartphone", 18), "Already installable", "Look for an install icon in your browser address bar.");
      }
    });
  }

})();
