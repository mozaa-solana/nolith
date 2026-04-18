(function () {
  'use strict';

  if (new URLSearchParams(window.location.search).get('w') === '1') {
    const $ = (sel) => document.querySelector(sel);

    const dom = {
      overlay: $('#widget-overlay'),
      pill: $('#widget-pill'),
      time: $('#widget-time'),
      mission: $('#widget-mission'),
      dragHandle: $('#widget-drag-handle'),
    };

    const theme = localStorage.getItem('breathe-theme') || 'ocean';
    const config = (typeof THEME_CONFIGS !== 'undefined') ? THEME_CONFIGS[theme] : null;
    if (config) {
      Object.entries(config).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
    }

    dom.overlay.classList.remove('hidden');

    function renderWidget(d) {
      dom.time.textContent = d.time;
      dom.mission.textContent = d.mission;
    }

    const invoke = window.__TAURI__.core.invoke;

    async function refreshState() {
      try {
        const s = await invoke('get_widget_state');
        if (s) renderWidget(s);
      } catch (_) {}
    }

    setTimeout(refreshState, 100);
    setInterval(refreshState, 1000);

    let justDragged = false;

    dom.dragHandle.addEventListener('mousedown', () => {
      justDragged = true;
      const { getCurrentWindow } = window.__TAURI__.window;
      getCurrentWindow().startDragging();
    });

    dom.pill.addEventListener('click', () => {
      if (justDragged) { justDragged = false; return; }
      invoke('hide_widget');
    });
    dom.pill.style.cursor = 'pointer';

    const { listen } = window.__TAURI__.event;
    listen('focus-timer-complete', () => { invoke('hide_widget'); });
    listen('breathe-session-complete', () => { invoke('hide_widget'); });

    return;
  }

  const state = {
    currentPage: 'page-focus',
    currentTheme: localStorage.getItem('breathe-theme') || 'ocean',

    breatheTechnique: localStorage.getItem('breathe-technique') || '4-7-8',
    breatheDuration: parseInt(localStorage.getItem('breathe-duration') || '1', 10),
    breatheRunning: false,
    breathePhaseIndex: 0,
    breathePhaseTimer: null,
    breatheSessionTimer: null,
    breatheSessionRemaining: 0,
    breatheSessionEndTime: 0,
    breatheCountdown: 0,
    breathePhaseEndTime: 0,

    focusMinutes: parseInt(localStorage.getItem('focus-minutes') || '25', 10),
    focusRemaining: 0,
    focusTotal: 0,
    focusRunning: false,
    focusInterval: null,
    focusEndTime: 0,

    audioElements: {},
    masterVolume: 70,
    isMuted: false,

    sessions: JSON.parse(localStorage.getItem('breathe-sessions') || '[]'),

    missions: JSON.parse(localStorage.getItem('breathe-missions') || '[]'),
    activeMissionId: localStorage.getItem('breathe-active-mission') || null,
    missionFilter: 'all',
    missionTagFilter: null,
    checklistOpen: true,
    showTrash: false,
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    pages: $$('.page'),
    navTabs: $$('.nav-tab'),

    focusPhaseTimer: $('#focus-phase-timer'),
    focusPhaseBreathe: $('#focus-phase-breathe'),

    orbPhase: $('#orb-phase'),
    orbCountdown: $('#orb-countdown'),
    orbProgressFill: $('#orb-progress-fill'),
    orb: $('#breathe-orb'),
    orbParticles: $('#orb-particles'),
    btnEndBreathe: $('#btn-end-breathe'),
    sessionTimer: $('#session-timer'),
    techniqueBtns: $$('.technique-btn'),
    techniqueSelect: $('#technique-select'),
    durationSelect: $('#duration-select'),

    timerDigits: $('#timer-digits'),
    timerRingProgress: $('#timer-ring-progress'),
    btnFocusStart: $('#btn-focus-start'),
    btnFocusReset: $('#btn-focus-reset'),
    btnMuteFocus: $('#btn-mute-focus'),
    presetBtns: $$('.preset-btn:not(.preset-edit)'),
    btnCustomTime: $('#btn-custom-time'),
    customTimeInput: $('#custom-time-input'),

    soundCards: $$('.sound-card'),
    masterVolumeSlider: $('#master-volume'),

    statStreak: $('#stat-streak'),
    statToday: $('#stat-today'),
    statMinutes: $('#stat-minutes'),
    weeklyChart: $('#weekly-chart'),
    sessionList: $('#session-list'),
    emptyState: $('#empty-state'),
    btnClearHistory: $('#btn-clear-history'),
    btnGetStarted: $('#btn-get-started'),

    modalOverlay: $('#modal-overlay'),
    modalClose: $('#modal-close'),
    modalStreak: $('#modal-streak'),
    modalToday: $('#modal-today'),
    modalMinutes: $('#modal-minutes'),
    btnNewSession: $('#btn-new-session'),

    themeDots: $$('.theme-dot'),

    checklistToggle: $('#checklist-toggle'),
    checklistPanel: $('#checklist-panel'),
    checklistInput: $('#checklist-input'),
    checklistAddBtn: $('#checklist-add-btn'),
    checklistItems: $('#checklist-items'),
    checklistEmpty: $('#checklist-empty'),
    checklistSummary: $('#checklist-summary-text'),
    checklistBadge: $('#checklist-badge'),
    checklistStreak: $('#checklist-streak'),
    checklistToday: $('#checklist-today'),
    checklistMinutes: $('#checklist-minutes'),
    filterBtns: $$('.filter-btn'),
    filterTrashBtn: $('#filter-trash-btn'),
    activeMissionName: $('#active-mission-name'),
    lockOverlay: $('#breathe-lock-overlay'),
    lockOrb: $('#lock-breathe-orb'),
    lockOrbPhase: $('#lock-orb-phase'),
    lockOrbCountdown: $('#lock-orb-countdown'),
    lockOrbProgressFill: $('#lock-orb-progress-fill'),
    lockOrbParticles: $('#lock-orb-particles'),
    lockSessionTimer: $('#lock-session-timer'),
    lockBtnEndBreathe: $('#lock-btn-end-breathe'),
    lockTechniqueBtns: $$('.lock-content .technique-btn'),

    btnWidgetMinimize: $('#btn-widget-minimize'),
    widgetOverlay: $('#widget-overlay'),
    widgetPill: $('#widget-pill'),
    widgetTime: $('#widget-time'),
    widgetMission: $('#widget-mission'),
  };

  let widgetMode = false;
  let widgetUpdateInterval = null;

  let breatheTarget = 'page';

  function getOrb() {
    return breatheTarget === 'lock' ? {
      orb: dom.lockOrb,
      phase: dom.lockOrbPhase,
      countdown: dom.lockOrbCountdown,
      progressFill: dom.lockOrbProgressFill,
      particles: dom.lockOrbParticles,
      sessionTimer: dom.lockSessionTimer,
      btnEnd: dom.lockBtnEndBreathe,
    } : {
      orb: dom.orb,
      phase: dom.orbPhase,
      countdown: dom.orbCountdown,
      progressFill: dom.orbProgressFill,
      particles: dom.orbParticles,
      sessionTimer: dom.sessionTimer,
      btnEnd: dom.btnEndBreathe,
    };
  }

  async function enterLockMode() {
    breatheTarget = 'lock';
    dom.lockOverlay.classList.remove('hidden');
    createLockParticles();
    try {
      const appWindow = window.__TAURI__.window.getCurrentWindow();
      await appWindow.setFullscreen(true);
      await appWindow.setAlwaysOnTop(true);
      await appWindow.setFocus();
    } catch (e) {
      console.warn('Lock mode failed:', e);
    }
  }

  async function exitLockMode() {
    dom.lockOverlay.classList.add('hidden');
    breatheTarget = 'page';
    try {
      const appWindow = window.__TAURI__.window.getCurrentWindow();
      await appWindow.setAlwaysOnTop(false);
      await appWindow.setFullscreen(false);
    } catch (e) {
      console.warn('Exit lock mode failed:', e);
    }
  }

  function createLockParticles() {
    dom.lockOrbParticles.innerHTML = '';
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = document.createElement('span');
      p.className = 'particle';
      const angle = (360 / PARTICLE_COUNT) * i;
      const rad = (angle * Math.PI) / 180;
      const dist = 100 + Math.random() * 60;
      p.style.setProperty('--dx', `${Math.cos(rad) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(rad) * dist}px`);
      p.style.top = '50%';
      p.style.left = '50%';
      p.style.animationDelay = `${(i * 0.6).toFixed(1)}s`;
      p.style.animationDuration = `${4 + Math.random() * 4}s`;
      dom.lockOrbParticles.appendChild(p);
    }
  }

  function navigateTo(pageId) {
    if (state.currentPage === pageId) return;
    const outgoing = $(`#${state.currentPage}`);
    const incoming = $(`#${pageId}`);

    outgoing.classList.remove('active', 'fade-in');
    outgoing.classList.add('fade-out');

    setTimeout(() => {
      outgoing.classList.remove('fade-out');
      outgoing.style.display = 'none';
      incoming.style.display = 'flex';
      incoming.classList.add('active', 'fade-in');
      state.currentPage = pageId;

      if (pageId === 'page-history') renderHistory();
    }, 200);

    dom.navTabs.forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.page === pageId);
    });
  }

  dom.navTabs.forEach((tab) => {
    tab.addEventListener('click', () => navigateTo(tab.dataset.page));
  });

  function switchFocusPhase(show) {
    const showTimer = show === 'timer';
    dom.focusPhaseTimer.classList.toggle('hidden', !showTimer);
    dom.focusPhaseBreathe.classList.toggle('hidden', showTimer);
  }

  function applyTheme(name) {
    const config = THEME_CONFIGS[name];
    if (!config) return;
    const root = document.documentElement;
    Object.entries(config).forEach(([prop, val]) => root.style.setProperty(prop, val));
    state.currentTheme = name;
    localStorage.setItem('breathe-theme', name);
    dom.themeDots.forEach((d) => d.classList.toggle('active', d.dataset.theme === name));
  }

  dom.themeDots.forEach((dot) => {
    dot.addEventListener('click', () => applyTheme(dot.dataset.theme));
  });

  function createParticles() {
    dom.orbParticles.innerHTML = '';
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = document.createElement('span');
      p.className = 'particle';
      const angle = (360 / PARTICLE_COUNT) * i;
      const rad = (angle * Math.PI) / 180;
      const dist = 80 + Math.random() * 50;
      p.style.setProperty('--dx', `${Math.cos(rad) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(rad) * dist}px`);
      p.style.top = '50%';
      p.style.left = '50%';
      p.style.animationDelay = `${(i * 0.6).toFixed(1)}s`;
      p.style.animationDuration = `${4 + Math.random() * 4}s`;
      dom.orbParticles.appendChild(p);
    }
  }

  function getTechnique() {
    return BREATHING_TECHNIQUES[state.breatheTechnique];
  }

  function getCycleDuration() {
    return getTechnique().phases.reduce((s, p) => s + p.duration, 0);
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  function startForcedBreathe() {
    if (breatheTarget !== 'lock') {
      switchFocusPhase('breathe');
      createParticles();
    }

    state.breatheRunning = true;
    state.breathePhaseIndex = 0;
    state.breatheSessionRemaining = state.breatheDuration * 60;

    const t = getOrb();
    t.sessionTimer.textContent = `Break: ${formatTime(state.breatheSessionRemaining)} remaining`;
    t.btnEnd.classList.add('hidden');

    state.breatheSessionEndTime = Date.now() + state.breatheSessionRemaining * 1000;

    state.breatheSessionTimer = setInterval(() => {
      state.breatheSessionRemaining = Math.max(0, Math.ceil((state.breatheSessionEndTime - Date.now()) / 1000));
      const t = getOrb();
      t.sessionTimer.textContent = `Break: ${formatTime(state.breatheSessionRemaining)} remaining`;
      if (state.breatheSessionRemaining <= 0) endBreatheSession(true);
    }, 250);

    if (breatheTarget === 'lock') {
      runReadyCountdown();
    } else {
      runBreathePhase();
    }
  }

  function runReadyCountdown() {
    const t = getOrb();
    const readyEndTime = Date.now() + 5 * 1000;

    t.phase.textContent = 'Get Ready';
    t.countdown.textContent = 5;
    t.orb.className = 'orb';
    t.progressFill.style.transition = 'none';
    t.progressFill.style.width = '100%';

    requestAnimationFrame(() => {
      t.progressFill.style.transition = 'width 5s linear';
      t.progressFill.style.width = '0%';
    });

    clearInterval(state.breathePhaseTimer);
    state.breathePhaseTimer = setInterval(() => {
      const readyRemaining = Math.max(0, Math.ceil((readyEndTime - Date.now()) / 1000));
      const t = getOrb();
      if (readyRemaining > 0) {
        t.countdown.textContent = readyRemaining;
        t.countdown.classList.remove('tick');
        void t.countdown.offsetWidth;
        t.countdown.classList.add('tick');
      }
      if (readyRemaining <= 0) {
        clearInterval(state.breathePhaseTimer);
        t.btnEnd.classList.remove('hidden');
        runBreathePhase();
      }
    }, 250);
  }

  function runBreathePhase() {
    if (!state.breatheRunning) return;
    const phases = getTechnique().phases;
    const phase = phases[state.breathePhaseIndex % phases.length];
    const t = getOrb();

    t.phase.textContent = phase.name;
    t.orb.className = 'orb';

    if (phase.name.includes('In')) {
      t.orb.classList.add('inhale');
      t.orb.style.transition = `transform ${phase.duration}s ease-in-out`;
      t.orb.style.transform = 'scale(1.5)';
    } else if (phase.name.includes('Out')) {
      t.orb.classList.add('exhale');
      t.orb.style.transition = `transform ${phase.duration}s ease-in-out`;
      t.orb.style.transform = 'scale(1)';
    } else {
      t.orb.classList.add('hold');
    }

    state.breatheCountdown = phase.duration;
    state.breathePhaseEndTime = Date.now() + phase.duration * 1000;
    t.countdown.textContent = state.breatheCountdown;
    t.progressFill.style.transition = 'none';
    t.progressFill.style.width = '100%';

    requestAnimationFrame(() => {
      t.progressFill.style.transition = `width ${phase.duration}s linear`;
      t.progressFill.style.width = '0%';
    });

    clearInterval(state.breathePhaseTimer);
    state.breathePhaseTimer = setInterval(() => {
      state.breatheCountdown = Math.max(0, Math.ceil((state.breathePhaseEndTime - Date.now()) / 1000));
      const t = getOrb();
      if (state.breatheCountdown > 0) {
        t.countdown.textContent = state.breatheCountdown;
        t.countdown.classList.remove('tick');
        void t.countdown.offsetWidth;
        t.countdown.classList.add('tick');
      }
      if (state.breatheCountdown <= 0) {
        clearInterval(state.breathePhaseTimer);
        state.breathePhaseIndex++;
        if (state.breatheRunning) runBreathePhase();
      }
    }, 250);
  }

  async function endBreatheSession(completed) {
    state.breatheRunning = false;
    clearInterval(state.breathePhaseTimer);
    clearInterval(state.breatheSessionTimer);

    const t = getOrb();
    t.orb.className = 'orb';
    t.orb.style.transition = 'transform 0.5s ease';
    t.orb.style.transform = 'scale(1)';
    t.phase.textContent = 'Ready';
    t.countdown.textContent = '';
    t.progressFill.style.transition = 'none';
    t.progressFill.style.width = '100%';
    t.sessionTimer.textContent = '';
    t.btnEnd.classList.add('hidden');

    dom.orb.className = 'orb';
    dom.orb.style.transition = 'transform 0.5s ease';
    dom.orb.style.transform = 'scale(1)';
    dom.orbPhase.textContent = 'Ready';
    dom.orbCountdown.textContent = '';
    dom.orbProgressFill.style.transition = 'none';
    dom.orbProgressFill.style.width = '100%';
    dom.sessionTimer.textContent = '';
    dom.btnEndBreathe.classList.add('hidden');

    await exitLockMode();

    if (completed) {
      saveSession('breathe', state.breatheDuration, getTechnique().name);
      sendNotification('✨ Break complete!', 'You are refreshed and ready. Start a new focus session?');
    }

    switchFocusPhase('timer');
    resetFocus();
    showCompletionModal();
  }

  dom.techniqueSelect.addEventListener('change', () => {
    state.breatheTechnique = dom.techniqueSelect.value;
    localStorage.setItem('breathe-technique', state.breatheTechnique);
    dom.techniqueBtns.forEach((b) => {
      b.classList.toggle('active', b.dataset.technique === state.breatheTechnique);
    });
    dom.lockTechniqueBtns.forEach((b) => {
      b.classList.toggle('active', b.dataset.technique === state.breatheTechnique);
    });
  });

  dom.lockTechniqueBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tech = btn.dataset.technique;
      dom.techniqueBtns.forEach((b) => {
        b.classList.toggle('active', b.dataset.technique === tech);
      });
      dom.lockTechniqueBtns.forEach((b) => {
        b.classList.toggle('active', b.dataset.technique === tech);
      });
      state.breatheTechnique = tech;
      dom.techniqueSelect.value = tech;
      localStorage.setItem('breathe-technique', state.breatheTechnique);
    });
  });

  dom.durationSelect.addEventListener('change', () => {
    if (state.breatheRunning) return;
    state.breatheDuration = parseInt(dom.durationSelect.value, 10);
    localStorage.setItem('breathe-duration', state.breatheDuration);
  });

  dom.btnEndBreathe.addEventListener('click', () => endBreatheSession(false));
  dom.lockBtnEndBreathe.addEventListener('click', () => endBreatheSession(false));

  const RING_CIRCUMFERENCE = 2 * Math.PI * 140;

  function updateFocusDisplay() {
    dom.timerDigits.textContent = formatTime(state.focusRemaining);
    dom.timerDigits.classList.remove('tick');
    void dom.timerDigits.offsetWidth;
    dom.timerDigits.classList.add('tick');

    const progress = state.focusTotal > 0
      ? ((state.focusTotal - state.focusRemaining) / state.focusTotal) * RING_CIRCUMFERENCE
      : 0;
    dom.timerRingProgress.style.strokeDashoffset = progress;
  }

  function setFocusMinutes(min) {
    if (state.focusRunning) return;
    state.focusMinutes = min;
    state.focusRemaining = min * 60;
    state.focusTotal = min * 60;
    localStorage.setItem('focus-minutes', min);
    updateFocusDisplay();
  }

  function startFocus() {
    if (state.focusRunning) { pauseFocus(); return; }
    if (state.focusRemaining <= 0) {
      state.focusRemaining = state.focusMinutes * 60;
      state.focusTotal = state.focusMinutes * 60;
    }
    state.focusRunning = true;
    dom.btnFocusStart.textContent = '⏸ Pause';

    state.focusEndTime = Date.now() + state.focusRemaining * 1000;

    state.focusInterval = setInterval(() => {
      state.focusRemaining = Math.max(0, Math.ceil((state.focusEndTime - Date.now()) / 1000));
      updateFocusDisplay();
      if (state.focusRemaining <= 0) completeFocus();
    }, 250);
    renderMissions();
  }

  function pauseFocus() {
    state.focusRunning = false;
    clearInterval(state.focusInterval);
    state.focusRemaining = Math.max(0, Math.ceil((state.focusEndTime - Date.now()) / 1000));
    dom.btnFocusStart.textContent = '▶ Resume';
    renderMissions();
  }

  function resetFocus() {
    state.focusRunning = false;
    clearInterval(state.focusInterval);
    state.focusRemaining = state.focusMinutes * 60;
    state.focusTotal = state.focusMinutes * 60;
    dom.btnFocusStart.textContent = '▶ Start';
    dom.timerRingProgress.style.strokeDashoffset = 0;
    updateFocusDisplay();
  }

  async function completeFocus() {
    clearInterval(state.focusInterval);
    state.focusRunning = false;
    dom.btnFocusStart.textContent = '▶ Start';
    saveSession('focus', state.focusMinutes, `${state.focusMinutes} min focus`);
    sendNotification('⏰ Focus done! Time to recharge 🫁', 'A breathing break has started automatically.');
    await enterLockMode();
    startForcedBreathe();
  }

  dom.presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const min = parseInt(btn.dataset.minutes, 10);
      if (!min) return;
      dom.presetBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      setFocusMinutes(min);
    });
  });

  dom.btnCustomTime.addEventListener('click', () => {
    dom.customTimeInput.classList.toggle('hidden');
    if (!dom.customTimeInput.classList.contains('hidden')) {
      dom.customTimeInput.focus();
      dom.presetBtns.forEach((b) => b.classList.remove('active'));
    }
  });
  dom.customTimeInput.addEventListener('change', () => {
    const val = parseInt(dom.customTimeInput.value, 10);
    if (val > 0 && val <= 120) {
      dom.presetBtns.forEach((b) => b.classList.remove('active'));
      setFocusMinutes(val);
      dom.customTimeInput.classList.add('hidden');
    }
  });

  dom.btnFocusStart.addEventListener('click', startFocus);
  dom.btnFocusReset.addEventListener('click', resetFocus);

  dom.btnMuteFocus.addEventListener('click', () => {
    state.isMuted = !state.isMuted;
    const ctx = getAudioCtx();
    if (state.isMuted) {
      dom.btnMuteFocus.textContent = '🔇';
      if (ctx.state === 'running') ctx.suspend();
    } else {
      dom.btnMuteFocus.textContent = '🔊';
      if (ctx.state === 'suspended') ctx.resume();
    }
  });

  let audioCtx = null;

  function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended' && !state.isMuted) audioCtx.resume();
    return audioCtx;
  }

  const SYNTH = {

    rain() {
      const ctx = getAudioCtx();
      const bufSize = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;

      const hipass = ctx.createBiquadFilter();
      hipass.type = 'highpass'; hipass.frequency.value = 1800;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass'; lowpass.frequency.value = 8000;

      const gain = ctx.createGain(); gain.gain.value = 0.4;
      src.connect(hipass); hipass.connect(lowpass); lowpass.connect(gain); gain.connect(ctx.destination);
      src.start();
      return { gainNode: gain, stop: () => { try { src.stop(); } catch(e){} } };
    },

    ocean() {
      const ctx = getAudioCtx();
      const bufSize = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass'; lowpass.frequency.value = 600;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.12;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.25;
      lfo.connect(lfoGain);

      const ampGain = ctx.createGain(); ampGain.gain.value = 0.5;
      lfoGain.connect(ampGain.gain);

      src.connect(lowpass); lowpass.connect(ampGain); ampGain.connect(ctx.destination);
      src.start(); lfo.start();
      return { gainNode: ampGain, stop: () => { try { src.stop(); lfo.stop(); } catch(e){} } };
    },

    fireplace() {
      const ctx = getAudioCtx();
      const gain = ctx.createGain(); gain.gain.value = 0.35;
      gain.connect(ctx.destination);

      const bufSize = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
      src.connect(lp); lp.connect(gain); src.start();

      let running = true;
      const crackle = () => {
        if (!running) return;
        const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const s = ctx.createBufferSource(); s.buffer = b;
        const g = ctx.createGain(); g.gain.value = 0.3 + Math.random() * 0.5;
        s.connect(g); g.connect(gain); s.start();
        setTimeout(crackle, 150 + Math.random() * 700);
      };
      crackle();
      return { gainNode: gain, stop: () => { running = false; try { src.stop(); } catch(e){} } };
    },

    forest() {
      const ctx = getAudioCtx();
      const master = ctx.createGain(); master.gain.value = 0.4; master.connect(ctx.destination);

      const bufSize = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400;
      const windGain = ctx.createGain(); windGain.gain.value = 0.3;
      src.connect(lp); lp.connect(windGain); windGain.connect(master); src.start();

      let running = true;
      const chirp = () => {
        if (!running) return;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 2400 + Math.random() * 1200;
        const g = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.05);
        g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.2);
        osc.connect(g); g.connect(master); osc.start(); osc.stop(ctx.currentTime + 0.25);
        setTimeout(chirp, 1200 + Math.random() * 3000);
      };
      chirp();
      return { gainNode: master, stop: () => { running = false; try { src.stop(); } catch(e){} } };
    },

    noise() {
      const ctx = getAudioCtx();
      const master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);

      const bufSize = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(2, bufSize, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
        for (let i = 0; i < bufSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886*b0 + white*0.0555179; b1 = 0.99332*b1 + white*0.0750759;
          b2 = 0.96900*b2 + white*0.1538520; b3 = 0.86650*b3 + white*0.3104856;
          b4 = 0.55000*b4 + white*0.5329522; b5 = -0.7616*b5 - white*0.0168980;
          data[i] = (b0+b1+b2+b3+b4+b5+b6 + white*0.5362) * 0.11;
          b6 = white * 0.115926;
        }
      }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;

      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = 1200; bp.Q.value = 0.3;

      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.08;
      lfo.connect(lfoGain); lfoGain.connect(master.gain);

      src.connect(bp); bp.connect(master); src.start(); lfo.start();
      return { gainNode: master, stop: () => { try { src.stop(); lfo.stop(); } catch(e){} } };
    },

    piano() {
      const ctx = getAudioCtx();
      const master = ctx.createGain(); master.gain.value = 0.3; master.connect(ctx.destination);

      const freqs = [261.63, 329.63, 392.00, 523.25];
      let running = true;

      const playChord = () => {
        if (!running) return;
        freqs.forEach((freq, i) => {
          setTimeout(() => {
            if (!running) return;
            const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
            const env = ctx.createGain();
            env.gain.setValueAtTime(0, ctx.currentTime);
            env.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 0.08);
            env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 3.0);
            osc.connect(env); env.connect(master);
            osc.start(); osc.stop(ctx.currentTime + 3.2);
          }, i * 120);
        });
        setTimeout(playChord, 5000);
      };
      playChord();
      return { gainNode: master, stop: () => { running = false; } };
    },

    notify: () => {
      const ctx = getAudioCtx();
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.1);

      env.gain.setValueAtTime(0, ctx.currentTime);
      env.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.05);
      env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);

      osc.connect(env);
      env.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    }
  };

  function initAudio() {
    dom.soundCards.forEach((card) => {
      const key = card.dataset.sound;
      state.audioElements[key] = null;

      card.addEventListener('click', (e) => {
        if (e.target.closest('.volume-slider')) return;
        toggleSound(key, card);
      });

      const slider = card.querySelector('.volume-slider');
      slider.addEventListener('input', () => {
        const node = state.audioElements[key];
        if (node) node.gainNode.gain.value = (slider.value / 100) * (state.masterVolume / 100);
      });
    });

    dom.masterVolumeSlider.addEventListener('input', () => {
      state.masterVolume = parseInt(dom.masterVolumeSlider.value, 10);
      dom.soundCards.forEach((card) => {
        const key = card.dataset.sound;
        const slider = card.querySelector('.volume-slider');
        const node = state.audioElements[key];
        if (node) node.gainNode.gain.value = (slider.value / 100) * (state.masterVolume / 100);
      });
    });
  }

  function toggleSound(key, card) {
    if (card.classList.contains('playing')) {
      const node = state.audioElements[key];
      if (node) { node.stop(); state.audioElements[key] = null; }
      card.classList.remove('playing');
      card.querySelector('.equalizer').classList.add('hidden');
      card.querySelector('.volume-slider').classList.add('hidden');
    } else {
      dom.soundCards.forEach((otherCard) => {
        if (otherCard !== card && otherCard.classList.contains('playing')) {
          const otherKey = otherCard.dataset.sound;
          const otherNode = state.audioElements[otherKey];
          if (otherNode) { otherNode.stop(); state.audioElements[otherKey] = null; }
          otherCard.classList.remove('playing');
          otherCard.querySelector('.equalizer').classList.add('hidden');
          otherCard.querySelector('.volume-slider').classList.add('hidden');
        }
      });

      if (!SYNTH[key]) return;
      const node = SYNTH[key]();
      const slider = card.querySelector('.volume-slider');
      node.gainNode.gain.value = (slider.value / 100) * (state.masterVolume / 100);
      state.audioElements[key] = node;
      card.classList.add('playing');
      card.querySelector('.equalizer').classList.remove('hidden');
      card.querySelector('.volume-slider').classList.remove('hidden');
    }
  }

  function saveSession(type, duration, technique) {
    const session = {
      type,
      duration,
      technique,
      timestamp: Date.now(),
    };
    state.sessions.push(session);
    localStorage.setItem('breathe-sessions', JSON.stringify(state.sessions));

    if (state.activeMissionId) {
      const mission = state.missions.find((t) => t.id === state.activeMissionId);
      if (mission && !mission.done && !mission.deleted) {
        mission.sessions++;
        mission.totalMinutes += duration;
        saveMissions();
        renderMissions();
      }
    }
  }

  function getStreak() {
    if (state.sessions.length === 0) return 0;
    const uniqueDays = [...new Set(
      state.sessions.map((s) => new Date(s.timestamp).toDateString())
    )].sort((a, b) => new Date(b) - new Date(a));

    let streak = 0;
    const today = new Date();
    for (let i = 0; i < uniqueDays.length; i++) {
      const expected = new Date(today);
      expected.setDate(today.getDate() - i);
      if (uniqueDays[i] === expected.toDateString()) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  }

  function getTodaySessions() {
    const today = new Date().toDateString();
    return state.sessions.filter((s) => new Date(s.timestamp).toDateString() === today);
  }

  function renderHistory() {
    const todaySessions = getTodaySessions();
    const streak = getStreak();
    const totalMinutes = todaySessions.reduce((s, x) => s + x.duration, 0);

    dom.statStreak.textContent = streak;
    dom.statToday.textContent = todaySessions.length;
    dom.statMinutes.textContent = totalMinutes;

    renderWeeklyChart();
    renderSessionList();
  }

  function renderWeeklyChart() {
    const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const today = new Date();
    const todayDay = (today.getDay() + 6) % 7;

    const counts = Array(7).fill(0);
    state.sessions.forEach((s) => {
      const d = new Date(s.timestamp);
      const diff = Math.floor((today - d) / 86400000);
      const dayIdx = todayDay - diff;
      if (dayIdx >= 0 && dayIdx < 7) counts[dayIdx]++;
    });

    const maxCount = Math.max(...counts, 1);
    dom.weeklyChart.innerHTML = '';

    days.forEach((label, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'chart-bar-wrap';

      const bar = document.createElement('div');
      bar.className = `chart-bar ${i === todayDay ? 'today' : ''}`;
      const h = Math.max(4, (counts[i] / maxCount) * 80);
      bar.style.height = '4px';
      setTimeout(() => { bar.style.height = `${h}px`; }, 100 + i * 80);

      const tooltip = document.createElement('span');
      tooltip.className = 'chart-bar-tooltip';
      tooltip.textContent = `${counts[i]} session${counts[i] !== 1 ? 's' : ''}`;
      bar.appendChild(tooltip);

      const lbl = document.createElement('span');
      lbl.className = 'chart-bar-label';
      lbl.textContent = label;

      wrap.appendChild(bar);
      wrap.appendChild(lbl);
      dom.weeklyChart.appendChild(wrap);
    });
  }

  function renderSessionList() {
    dom.sessionList.innerHTML = '';
    if (state.sessions.length === 0) {
      dom.sessionList.appendChild(dom.emptyState);
      dom.emptyState.classList.remove('hidden');
      return;
    }

    const sorted = [...state.sessions].sort((a, b) => b.timestamp - a.timestamp).slice(0, 30);
    sorted.forEach((s) => {
      const entry = document.createElement('div');
      entry.className = 'session-entry';

      const icon = document.createElement('span');
      icon.className = 'session-entry-icon';
      icon.textContent = s.type === 'breathe' ? '🫁' : '⏱';

      const info = document.createElement('div');
      info.className = 'session-entry-info';

      const title = document.createElement('div');
      title.className = 'session-entry-title';
      title.textContent = `${s.technique} · ${s.duration} min`;

      const time = document.createElement('div');
      time.className = 'session-entry-time';
      time.textContent = timeAgo(s.timestamp);

      info.appendChild(title);
      info.appendChild(time);
      entry.appendChild(icon);
      entry.appendChild(info);
      dom.sessionList.appendChild(entry);
    });
  }

  function timeAgo(ts) {
    const diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 172800) return 'Yesterday';
    return `${Math.floor(diff / 86400)}d ago`;
  }

  dom.btnClearHistory.addEventListener('click', () => {
    if (confirm('Clear all session history? This cannot be undone.')) {
      state.sessions = [];
      localStorage.removeItem('breathe-sessions');
      renderHistory();
    }
  });

  dom.btnGetStarted.addEventListener('click', () => navigateTo('page-focus'));

  function showCompletionModal() {
    const todaySessions = getTodaySessions();
    dom.modalStreak.textContent = getStreak();
    dom.modalToday.textContent = todaySessions.length;
    dom.modalMinutes.textContent = todaySessions.reduce((s, x) => s + x.duration, 0);
    dom.modalOverlay.classList.remove('hidden');
  }

  function closeModal() {
    dom.modalOverlay.classList.add('hidden');
  }

  dom.modalClose.addEventListener('click', closeModal);
  dom.modalOverlay.addEventListener('click', (e) => {
    if (e.target === dom.modalOverlay) closeModal();
  });
  dom.btnNewSession.addEventListener('click', () => {
    closeModal();
    navigateTo('page-focus');
  });

  function saveMissions() {
    localStorage.setItem('breathe-missions', JSON.stringify(state.missions));
  }

  function addMission(text, tag) {
    if (!text.trim()) return;
    state.missions.push({
      id: Date.now().toString(),
      text: text.trim(),
      tag: tag && tag.trim() ? tag.trim() : null,
      done: false,
      createdAt: Date.now(),
      completedAt: null,
      sessions: 0,
      totalMinutes: 0,
    });
    saveMissions();
    renderMissions();
  }

  function toggleMissionDone(id) {
    const mission = state.missions.find((t) => t.id === id);
    if (!mission) return;
    mission.done = !mission.done;
    mission.completedAt = mission.done ? Date.now() : null;
    if (mission.done && state.activeMissionId === id) setActiveMission(null);
    saveMissions();
    renderMissions();
  }

  function deleteMission(id) {
    const mission = state.missions.find((t) => t.id === id);
    if (!mission) return;
    mission.deleted = true;
    mission.deletedAt = Date.now();
    if (state.activeMissionId === id) setActiveMission(null);
    saveMissions();
    renderMissions();
  }

  function restoreMission(id) {
    const mission = state.missions.find((t) => t.id === id);
    if (!mission) return;
    mission.deleted = false;
    mission.deletedAt = null;
    saveMissions();
    renderMissions();
  }

  function permanentDeleteMission(id) {
    state.missions = state.missions.filter((t) => t.id !== id);
    if (state.activeMissionId === id) setActiveMission(null);
    saveMissions();
    renderMissions();
  }

  function emptyTrash() {
    state.missions = state.missions.filter((t) => !t.deleted);
    saveMissions();
    renderMissions();
  }

  function setActiveMission(id) {
    state.activeMissionId = id;
    if (id) {
      localStorage.setItem('breathe-active-mission', id);
      startFocus();
    } else {
      localStorage.removeItem('breathe-active-mission');
      pauseFocus();
    }
    renderMissions();
  }

  function getFilteredMissions() {
    if (state.showTrash) {
      return state.missions.filter((t) => t.deleted);
    }
    var result = state.missions.filter((t) => !t.deleted);
    switch (state.missionFilter) {
      case 'active': result = result.filter((t) => !t.done); break;
      case 'done':   result = result.filter((t) => t.done); break;
    }
    if (state.missionTagFilter) {
      result = result.filter((t) => t.tag === state.missionTagFilter);
    }
    return result;
  }

  function getAllTags() {
    var tags = {};
    state.missions.forEach(function(t) {
      if (t.tag && !t.deleted) {
        tags[t.tag] = (tags[t.tag] || 0) + 1;
      }
    });
    return tags;
  }

  var TAG_COLORS = [
    '#1282A2', '#E8845C', '#7D98A1', '#8E6BBF', '#2ECC71',
    '#E74C3C', '#F39C12', '#1ABC9C', '#3498DB', '#E91E63'
  ];

  function getTagColor(tag) {
    var hash = 0;
    for (var i = 0; i < tag.length; i++) {
      hash = ((hash << 5) - hash) + tag.charCodeAt(i);
      hash |= 0;
    }
    return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length];
  }

  var dragState = null;

  function initItemDrag(el, missionId) {
    function startDrag(e) {
      e.preventDefault();
      var rect = el.getBoundingClientRect();

      var allItems = [];
      var midpoints = [];
      var srcIdx = -1;
      var nodes = dom.checklistItems.querySelectorAll('.mission-item');
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].style.transition = 'transform 0.12s cubic-bezier(0.2,0,0,1)';
        allItems.push(nodes[i]);
        var r = nodes[i].getBoundingClientRect();
        midpoints.push(r.top + r.height / 2);
        if (nodes[i] === el) srcIdx = i;
      }

      dragState = {
        id: missionId,
        el: el,
        allItems: allItems,
        midpoints: midpoints,
        srcIdx: srcIdx,
        offsetY: e.clientY - rect.top,
        shift: rect.height + 6,
        insertIdx: -1,
        rafId: null
      };

      var clone = el.cloneNode(true);
      clone.className = 'mission-item mission-drag-ghost';
      clone.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;opacity:0.85;box-shadow:0 8px 24px rgba(0,0,0,0.3);transition:none;top:' + (e.clientY - dragState.offsetY) + 'px;left:' + rect.left + 'px;width:' + rect.width + 'px';
      document.body.appendChild(clone);
      dragState.clone = clone;

      el.style.visibility = 'hidden';
    }

    var text = el.querySelector('.mission-text');
    if (text) {
      text.style.cursor = 'grab';
      text.addEventListener('mousedown', startDrag);
    }
  }

  document.addEventListener('mousemove', function(e) {
    if (!dragState) return;

    dragState.clone.style.top = (e.clientY - dragState.offsetY) + 'px';

    if (dragState.rafId) return;
    dragState.rafId = requestAnimationFrame(function() {
      if (!dragState) return;
      dragState.rafId = null;

      var y = parseFloat(dragState.clone.style.top) + dragState.offsetY;
      var insertIdx = dragState.midpoints.length;
      for (var i = 0; i < dragState.midpoints.length; i++) {
        if (y < dragState.midpoints[i]) { insertIdx = i; break; }
      }

      if (insertIdx === dragState.insertIdx) return;
      dragState.insertIdx = insertIdx;

      var items = dragState.allItems;
      var src = dragState.srcIdx;
      var s = dragState.shift;

      for (var k = 0; k < items.length; k++) {
        if (k === src) continue;
        if (src < insertIdx) {
          items[k].style.transform = (k > src && k < insertIdx) ? 'translateY(-' + s + 'px)' : (k >= insertIdx) ? 'translateY(-' + s + 'px)' : '';
        } else if (src > insertIdx) {
          items[k].style.transform = (k >= insertIdx && k < src) ? 'translateY(' + s + 'px)' : '';
        }
      }
    });
  });

  document.addEventListener('mouseup', function(e) {
    if (!dragState) return;

    var insertIdx = dragState.insertIdx >= 0 ? dragState.insertIdx : state.missions.length;
    var srcIdx = state.missions.findIndex(function(t) { return t.id === dragState.id; });

    if (srcIdx !== -1 && srcIdx !== insertIdx) {
      var moved = state.missions.splice(srcIdx, 1)[0];
      var realIdx = insertIdx > srcIdx ? insertIdx - 1 : insertIdx;
      state.missions.splice(realIdx, 0, moved);
      saveMissions();
    }

    dragState.allItems.forEach(function(item) {
      item.style.transform = '';
      item.style.transition = '';
    });
    dragState.el.style.visibility = '';
    if (dragState.clone.parentNode) dragState.clone.parentNode.removeChild(dragState.clone);
    if (dragState.rafId) cancelAnimationFrame(dragState.rafId);
    dragState = null;

    renderMissions();
  });

  function renderMissions() {
    const todaySessions = getTodaySessions();
    const streak = getStreak();
    const totalMinutes = todaySessions.reduce((s, x) => s + x.duration, 0);

    dom.checklistStreak.textContent = streak;
    dom.checklistToday.textContent = state.missions.filter((m) => m.done).length;
    dom.checklistMinutes.textContent = totalMinutes;

    dom.filterTrashBtn.classList.toggle('active', state.showTrash);

    const filtered = getFilteredMissions();
    dom.checklistItems.innerHTML = '';

    if (filtered.length === 0) {
      dom.checklistItems.appendChild(dom.checklistEmpty);
      if (state.showTrash) {
        dom.checklistEmpty.querySelector('span').textContent = '🗑️';
        dom.checklistEmpty.querySelector('p').textContent = 'Trash is empty.';
      } else {
        dom.checklistEmpty.querySelector('span').textContent = '✨';
        dom.checklistEmpty.querySelector('p').textContent =
          state.missions.filter((m) => !m.deleted).length === 0 ? 'No missions yet. Add one above!' : 'No missions match this filter.';
      }
      dom.checklistEmpty.style.display = 'flex';
    } else {
      dom.checklistEmpty.style.display = 'none';
    }

    filtered.forEach((mission, i) => {
      const el = document.createElement('div');
      el.className = 'mission-item';
      if (mission.deleted) el.classList.add('deleted');
      if (mission.done) el.classList.add('done');
      if (state.activeMissionId === mission.id && !mission.done && !mission.deleted) el.classList.add('tracking');
      el.style.animationDelay = `${i * 0.04}s`;
      el.dataset.id = mission.id;

      if (state.showTrash) {
        el.innerHTML = `
          <div class="mission-body">
            <span class="mission-text">${escapeHtml(mission.text)}</span>
            <div class="mission-meta">
              <span class="mission-meta-item">Deleted ${timeAgo(mission.deletedAt)}</span>
              <div class="mission-trash-actions">
                <button class="mission-action-btn restore-btn" title="Restore">↩ Restore</button>
                <button class="mission-action-btn permanent-delete-btn" title="Delete permanently">✕</button>
              </div>
            </div>
          </div>
        `;
        el.querySelector('.restore-btn').addEventListener('click', () => restoreMission(mission.id));
        el.querySelector('.permanent-delete-btn').addEventListener('click', () => permanentDeleteMission(mission.id));
      } else {
        var tagHtml = '';
        if (mission.tag) {
          var c = getTagColor(mission.tag);
          tagHtml = '<span class="mission-tag" style="background:' + c + '">' + escapeHtml(mission.tag) + '</span>';
        }

        var isTracking = state.activeMissionId === mission.id && state.focusRunning;
        var isPaused = state.activeMissionId === mission.id && !state.focusRunning;

        el.innerHTML = `
          <div class="mission-left">
            <button class="mission-action-btn track-btn ${state.activeMissionId === mission.id ? 'active' : ''}" title="${isTracking ? 'Stop tracking' : isPaused ? 'Resume tracking' : 'Track this mission'}" ${mission.done ? 'disabled' : ''}>
              ${isTracking ? '⏹' : '▶'}
            </button>
            <button class="mission-check" title="${mission.done ? 'Undo' : 'Complete'}">${mission.done ? '✓' : ''}</button>
          </div>
          <div class="mission-body">
            <span class="mission-text">${escapeHtml(mission.text)}</span>
            <div class="mission-meta">
              ${tagHtml}
              <span class="mission-meta-item"><svg class="meta-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> ${mission.totalMinutes} min</span>
              <span class="mission-meta-item"><svg class="meta-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg> ${mission.sessions} session${mission.sessions !== 1 ? 's' : ''}</span>
              <button class="mission-action-btn delete-btn" title="Delete">✕</button>
            </div>
          </div>
        `;

        el.querySelector('.mission-check').addEventListener('click', () => toggleMissionDone(mission.id));
        el.querySelector('.track-btn').addEventListener('click', () => {
          if (mission.done) return;
          if (state.activeMissionId === mission.id) {
            if (state.focusRunning) {
              setActiveMission(null);
            } else {
              startFocus();
            }
          } else {
            setActiveMission(mission.id);
          }
        });
        el.querySelector('.delete-btn').addEventListener('click', (e) => {
          deleteMission(mission.id);
        });
        initItemDrag(el, mission.id);
      }

      dom.checklistItems.appendChild(el);
    });

    if (state.showTrash && filtered.length > 0) {
      const emptyBtn = document.createElement('button');
      emptyBtn.className = 'empty-trash-btn';
      emptyBtn.textContent = `Empty Trash (${filtered.length})`;
      emptyBtn.addEventListener('click', () => emptyTrash());
      dom.checklistItems.appendChild(emptyBtn);
    }

    if (!state.showTrash) {
      renderTagFilters();
    } else {
      const tagContainer = document.getElementById('checklist-tag-filters');
      if (tagContainer) tagContainer.innerHTML = '';
    }

    const activeMissions = state.missions.filter((t) => !t.deleted);
    const doneCount = activeMissions.filter((t) => t.done).length;
    const totalMin = activeMissions.reduce((s, t) => s + t.totalMinutes, 0);
    dom.checklistSummary.textContent = `${activeMissions.length} missions · ${doneCount} done · ${totalMin} min tracked`;

    const pendingCount = state.missions.filter((t) => !t.deleted && !t.done).length;
    if (pendingCount > 0) {
      dom.checklistBadge.textContent = pendingCount;
      dom.checklistBadge.classList.remove('hidden');
    } else {
      dom.checklistBadge.classList.add('hidden');
    }
  }

  function renderTagFilters() {
    var container = document.getElementById('checklist-tag-filters');
    if (!container) return;
    container.innerHTML = '';
    var tags = getAllTags();
    var tagNames = Object.keys(tags);
    if (tagNames.length === 0) return;

    var allBtn = document.createElement('button');
    allBtn.className = 'tag-filter-btn' + (!state.missionTagFilter ? ' active' : '');
    allBtn.textContent = 'All tags';
    allBtn.addEventListener('click', function() {
      state.missionTagFilter = null;
      renderMissions();
    });
    container.appendChild(allBtn);

    tagNames.forEach(function(tag) {
      var btn = document.createElement('button');
      btn.className = 'tag-filter-btn' + (state.missionTagFilter === tag ? ' active' : '');
      var c = getTagColor(tag);
      btn.innerHTML = '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + c + ';margin-right:4px;vertical-align:middle"></span>' + escapeHtml(tag) + ' (' + tags[tag] + ')';
      btn.addEventListener('click', function() {
        state.missionTagFilter = state.missionTagFilter === tag ? null : tag;
        renderMissions();
      });
      container.appendChild(btn);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  var domTagInput = document.getElementById('checklist-tag-input');
  var domTagToggle = document.getElementById('checklist-tag-toggle');
  var domTagDropdown = document.getElementById('checklist-tag-dropdown');
  var domTagList = document.getElementById('tag-dropdown-list');
  var selectedTag = null;

  function renderTagDropdown() {
    if (!domTagList) return;
    domTagList.innerHTML = '';
    var tags = getAllTags();
    var names = Object.keys(tags);

    if (names.length === 0 && !domTagInput.value.trim()) {
      domTagList.innerHTML = '<div class="tag-dropdown-empty">Type a new tag above</div>';
      return;
    }

    var filter = domTagInput.value.trim().toLowerCase();
    var matched = filter ? names.filter(function(n) { return n.toLowerCase().indexOf(filter) >= 0; }) : names;

    matched.forEach(function(tag) {
      var c = getTagColor(tag);
      var btn = document.createElement('button');
      btn.className = 'tag-dropdown-item' + (selectedTag === tag ? ' selected' : '');
      btn.innerHTML = '<span class="tag-dropdown-dot" style="background:' + c + '"></span><span class="tag-dropdown-name">' + escapeHtml(tag) + '</span><span class="tag-dropdown-delete" title="Remove tag">&times;</span>';
      btn.addEventListener('click', function(e) {
        if (e.target.classList.contains('tag-dropdown-delete')) {
          state.missions.forEach(function(m) {
            if (m.tag === tag) m.tag = null;
          });
          if (selectedTag === tag) {
            selectedTag = null;
            if (domTagToggle) domTagToggle.classList.remove('has-tag');
          }
          saveMissions();
          renderTagDropdown();
          renderMissions();
          return;
        }
        if (selectedTag === tag) {
          selectedTag = null;
          if (domTagToggle) domTagToggle.classList.remove('has-tag');
        } else {
          selectedTag = tag;
          if (domTagToggle) domTagToggle.classList.add('has-tag');
        }
        domTagDropdown.classList.add('hidden');
      });
      domTagList.appendChild(btn);
    });

    if (matched.length === 0 && filter) {
      domTagList.innerHTML = '<div class="tag-dropdown-empty">Press Enter to create "' + escapeHtml(domTagInput.value.trim()) + '"</div>';
    }
  }

  if (domTagToggle) {
    domTagToggle.addEventListener('click', function(e) {
      e.stopPropagation();
      var isHidden = domTagDropdown.classList.contains('hidden');
      domTagDropdown.classList.toggle('hidden');
      if (isHidden) {
        renderTagDropdown();
        domTagInput.value = selectedTag || '';
        domTagInput.focus();
      }
    });
  }

  if (domTagInput) {
    domTagInput.addEventListener('input', renderTagDropdown);
    domTagInput.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var val = domTagInput.value.trim();
        if (val) {
          selectedTag = val;
          if (domTagToggle) domTagToggle.classList.add('has-tag');
          domTagDropdown.classList.add('hidden');
        }
      }
    });
  }

  document.addEventListener('click', function(e) {
    if (domTagDropdown && !domTagDropdown.contains(e.target) && e.target !== domTagToggle) {
      domTagDropdown.classList.add('hidden');
    }
  });

  dom.checklistAddBtn.addEventListener('click', () => {
    addMission(dom.checklistInput.value, selectedTag);
    dom.checklistInput.value = '';
    selectedTag = null;
    if (domTagToggle) domTagToggle.classList.remove('has-tag');
    dom.checklistInput.focus();
  });
  dom.checklistInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      addMission(dom.checklistInput.value, selectedTag);
      dom.checklistInput.value = '';
      selectedTag = null;
      if (domTagToggle) domTagToggle.classList.remove('has-tag');
    }
  });

  dom.filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      dom.filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.missionFilter = btn.dataset.filter;
      state.missionTagFilter = null;
      state.showTrash = false;
      renderMissions();
    });
  });

  dom.filterTrashBtn.addEventListener('click', () => {
    state.showTrash = !state.showTrash;
    if (state.showTrash) {
      dom.filterBtns.forEach((b) => b.classList.remove('active'));
      state.missionTagFilter = null;
    } else {
      dom.filterBtns.forEach((b) => {
        b.classList.toggle('active', b.dataset.filter === state.missionFilter);
      });
    }
    renderMissions();
  });


  async function sendNotification(title, body) {
    SYNTH.notify();

    try {
      if (window.__TAURI__) {
        const { send } = window.__TAURI__.notification;
        if (await send.isPermissionGranted()) {
          await send.notify({ title, body });
        } else {
          const permission = await send.requestPermission();
          if (permission === 'granted') {
            await send.notify({ title, body });
          }
        }
      }
    } catch (e) {
      console.warn('Tauri notification failed:', e);
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;

    if (e.code === 'Escape' && state.breatheRunning) {
      e.preventDefault();
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      if (state.currentPage === 'page-focus') {
        if (state.focusRunning) pauseFocus();
        else if (state.breatheRunning) endBreatheSession(false);
        else startFocus();
      }
    }
    if (e.code === 'KeyR') {
      if (state.currentPage === 'page-focus') resetFocus();
    }
    if (e.code === 'Digit1') applyTheme('ocean');
    if (e.code === 'Digit2') applyTheme('dawn');
    if (e.code === 'Digit3') applyTheme('forest');
  });

  function getWidgetState() {
    if (state.focusRunning) {
      return { icon: '⏸', running: true, time: formatTime(state.focusRemaining), mission: getActiveMissionName() };
    }
    if (state.breatheRunning) {
      return { icon: '🫁', running: true, time: state.breatheCountdown > 0 ? state.breatheCountdown.toString() : '', mission: getActiveMissionName() };
    }
    return { icon: '▶', running: false, time: formatTime(state.focusRemaining), mission: getActiveMissionName() };
  }

  function getActiveMissionName() {
    const mission = state.missions.find((t) => t.id === state.activeMissionId);
    if (!mission || mission.done || mission.deleted) return 'No mission selected';
    return mission.tag ? '[' + mission.tag + '] ' + mission.text : mission.text;
  }

  const invoke = window.__TAURI__ ? window.__TAURI__.core.invoke : null;

  async function enterWidgetMode() {
    if (widgetMode || !invoke) return;
    widgetMode = true;

    try {
      await invoke('set_mission_name', { name: getActiveMissionName() });

      if (state.focusRunning && state.focusEndTime) {
        await invoke('set_focus_timer', { endTimeMs: state.focusEndTime });
      }
      if (state.breatheRunning && state.breatheSessionEndTime) {
        await invoke('set_breathe_session_timer', { endTimeMs: state.breatheSessionEndTime });
      }

      await invoke('set_widget_state', { data: getWidgetState() });
      await invoke('show_widget');
    } catch (e) { console.error('enterWidgetMode error:', e); }

    widgetUpdateInterval = setInterval(async () => {
      try {
        await invoke('set_widget_state', { data: getWidgetState() });
        await invoke('sync_widget_position');
      } catch (e) {}
    }, 1000);
  }

  function exitWidgetMode() {
    if (!widgetMode) return;
    widgetMode = false;
    if (widgetUpdateInterval) {
      clearInterval(widgetUpdateInterval);
      widgetUpdateInterval = null;
    }
    if (invoke) {
      invoke('clear_focus_timer');
      invoke('clear_breathe_session_timer');
    }
  }

  dom.btnWidgetMinimize.addEventListener('click', () => {
    if (widgetMode) exitWidgetMode();
    else enterWidgetMode();
  });

  document.addEventListener('keydown', (e) => {
    if (widgetMode && e.code === 'Escape') {
      e.preventDefault();
      exitWidgetMode();
    }
  });

  function resyncTimers() {
    if (state.focusRunning && state.focusEndTime) {
      state.focusRemaining = Math.max(0, Math.ceil((state.focusEndTime - Date.now()) / 1000));
      updateFocusDisplay();
      if (state.focusRemaining <= 0) completeFocus();
    }
    if (state.breatheRunning) {
      if (state.breatheSessionEndTime) {
        state.breatheSessionRemaining = Math.max(0, Math.ceil((state.breatheSessionEndTime - Date.now()) / 1000));
        const t = getOrb();
        t.sessionTimer.textContent = `Break: ${formatTime(state.breatheSessionRemaining)} remaining`;
        if (state.breatheSessionRemaining <= 0) { endBreatheSession(true); return; }
      }
      if (state.breathePhaseEndTime) {
        state.breatheCountdown = Math.max(0, Math.ceil((state.breathePhaseEndTime - Date.now()) / 1000));
        const t = getOrb();
        if (state.breatheCountdown > 0) {
          t.countdown.textContent = state.breatheCountdown;
        } else {
          clearInterval(state.breathePhaseTimer);
          state.breathePhaseIndex++;
          if (state.breatheRunning) runBreathePhase();
        }
      }
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) resyncTimers();
  });
  window.addEventListener('focus', () => resyncTimers());

  if (window.__TAURI__) {
    window.__TAURI__.event.listen('focus-timer-complete', () => {
      if (state.focusRunning) completeFocus();
    });
    window.__TAURI__.event.listen('breathe-session-complete', () => {
      if (state.breatheRunning) endBreatheSession(true);
    });
    window.__TAURI__.event.listen('main-window-restored', () => {
      if (widgetMode) exitWidgetMode();
    });
  }

  function init() {
    applyTheme(state.currentTheme);
    createParticles();

    dom.techniqueBtns.forEach((b) =>
      b.classList.toggle('active', b.dataset.technique === state.breatheTechnique)
    );
    dom.lockTechniqueBtns.forEach((b) =>
      b.classList.toggle('active', b.dataset.technique === state.breatheTechnique)
    );

    dom.techniqueSelect.value = state.breatheTechnique;
    dom.durationSelect.value = state.breatheDuration;

    state.focusRemaining = state.focusMinutes * 60;
    state.focusTotal = state.focusMinutes * 60;
    dom.timerRingProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
    updateFocusDisplay();

    dom.presetBtns.forEach((b) => {
      if (parseInt(b.dataset.minutes, 10) === state.focusMinutes) b.classList.add('active');
      else b.classList.remove('active');
    });

    initAudio();
    renderHistory();
    renderMissions();
  }

  init();
})();
