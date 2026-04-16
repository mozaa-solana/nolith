/* ==========================================================
   BREATHE APP — Application Logic
   ========================================================== */

(function () {
  'use strict';

  /* ----------------------------------------------------------
     STATE
     ---------------------------------------------------------- */
  const state = {
    currentPage: 'page-focus',
    currentTheme: localStorage.getItem('breathe-theme') || 'ocean',

    // Breathe
    breatheTechnique: localStorage.getItem('breathe-technique') || '4-7-8',
    breatheDuration: parseInt(localStorage.getItem('breathe-duration') || '3', 10),
    breatheRunning: false,
    breathePhaseIndex: 0,
    breathePhaseTimer: null,
    breatheSessionTimer: null,
    breatheSessionRemaining: 0,
    breatheCountdown: 0,

    // Focus
    focusMinutes: parseInt(localStorage.getItem('focus-minutes') || '25', 10),
    focusRemaining: 0,
    focusTotal: 0,
    focusRunning: false,
    focusInterval: null,

    // Sounds
    audioElements: {},
    masterVolume: 70,
    isMuted: false,

    // History
    sessions: JSON.parse(localStorage.getItem('breathe-sessions') || '[]'),

    // Tasks
    tasks: JSON.parse(localStorage.getItem('breathe-tasks') || '[]'),
    activeTaskId: localStorage.getItem('breathe-active-task') || null,
    taskFilter: 'all',
    taskTagFilter: null,
    checklistOpen: true,
  };

  /* ----------------------------------------------------------
     DOM REFERENCES
     ---------------------------------------------------------- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    // Pages
    pages: $$('.page'),
    navTabs: $$('.nav-tab'),

    // Focus sub-phases
    focusPhaseTimer: $('#focus-phase-timer'),
    focusPhaseBreathe: $('#focus-phase-breathe'),

    // Breathe (inside breathe phase)
    orbPhase: $('#orb-phase'),
    orbCountdown: $('#orb-countdown'),
    orbProgressFill: $('#orb-progress-fill'),
    orb: $('#breathe-orb'),
    orbParticles: $('#orb-particles'),
    btnEndBreathe: $('#btn-end-breathe'),
    sessionTimer: $('#session-timer'),
    techniqueBtns: $$('.technique-btn'),
    durationBtns: $$('.duration-btn'),
    durationSlider: $('.duration-slider'),

    // Focus
    timerDigits: $('#timer-digits'),
    timerRingProgress: $('#timer-ring-progress'),
    btnFocusStart: $('#btn-focus-start'),
    btnFocusReset: $('#btn-focus-reset'),
    btnMuteFocus: $('#btn-mute-focus'),
    presetBtns: $$('.preset-btn:not(.preset-edit)'),
    btnCustomTime: $('#btn-custom-time'),
    customTimeInput: $('#custom-time-input'),

    // Sounds
    soundCards: $$('.sound-card'),
    masterVolumeSlider: $('#master-volume'),

    // History
    statStreak: $('#stat-streak'),
    statToday: $('#stat-today'),
    statMinutes: $('#stat-minutes'),
    weeklyChart: $('#weekly-chart'),
    sessionList: $('#session-list'),
    emptyState: $('#empty-state'),
    btnClearHistory: $('#btn-clear-history'),
    btnGetStarted: $('#btn-get-started'),

    // Modal
    modalOverlay: $('#modal-overlay'),
    modalClose: $('#modal-close'),
    modalStreak: $('#modal-streak'),
    modalToday: $('#modal-today'),
    modalMinutes: $('#modal-minutes'),
    btnNewSession: $('#btn-new-session'),

    // Theme
    themeDots: $$('.theme-dot'),

    // Checklist
    checklistToggle: $('#checklist-toggle'),
    checklistPanel: $('#checklist-panel'),
    checklistClose: $('#checklist-close'),
    checklistInput: $('#checklist-input'),
    checklistAddBtn: $('#checklist-add-btn'),
    checklistItems: $('#checklist-items'),
    checklistEmpty: $('#checklist-empty'),
    checklistSummary: $('#checklist-summary-text'),
    checklistBadge: $('#checklist-badge'),
    filterBtns: $$('.filter-btn'),
    activeTaskBar: $('#active-task-bar'),
    activeTaskName: $('#active-task-name'),
    activeTaskStop: $('#active-task-stop'),
  };

  /* ----------------------------------------------------------
     NAVIGATION
     ---------------------------------------------------------- */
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

      // Refresh history if navigating there
      if (pageId === 'page-history') renderHistory();
    }, 200);

    dom.navTabs.forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.page === pageId);
    });
  }

  dom.navTabs.forEach((tab) => {
    tab.addEventListener('click', () => navigateTo(tab.dataset.page));
  });

  /* ----------------------------------------------------------
     FOCUS <-> BREATHE PHASE SWITCHING (within page-focus)
     ---------------------------------------------------------- */
  function switchFocusPhase(show) {
    const showTimer = show === 'timer';
    dom.focusPhaseTimer.classList.toggle('hidden', !showTimer);
    dom.focusPhaseBreathe.classList.toggle('hidden', showTimer);
  }

  /* ----------------------------------------------------------
     THEME ENGINE
     ---------------------------------------------------------- */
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

  /* ----------------------------------------------------------
     PARTICLES
     ---------------------------------------------------------- */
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

  /* ----------------------------------------------------------
     BREATHE ENGINE
     ---------------------------------------------------------- */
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

  // Auto-triggered after focus ends — no manual start
  function startForcedBreathe() {
    switchFocusPhase('breathe');
    createParticles();

    state.breatheRunning = true;
    state.breathePhaseIndex = 0;
    state.breatheSessionRemaining = state.breatheDuration * 60;

    dom.sessionTimer.textContent = `Break: ${formatTime(state.breatheSessionRemaining)} remaining`;
    dom.btnEndBreathe.classList.remove('hidden');

    state.breatheSessionTimer = setInterval(() => {
      state.breatheSessionRemaining--;
      dom.sessionTimer.textContent = `Break: ${formatTime(state.breatheSessionRemaining)} remaining`;
      if (state.breatheSessionRemaining <= 0) endBreatheSession(true);
    }, 1000);

    runBreathePhase();
  }

  function runBreathePhase() {
    if (!state.breatheRunning) return;
    const phases = getTechnique().phases;
    const phase = phases[state.breathePhaseIndex % phases.length];

    dom.orbPhase.textContent = phase.name;
    dom.orb.className = 'orb';

    if (phase.name.includes('In')) {
      dom.orb.classList.add('inhale');
      dom.orb.style.transition = `transform ${phase.duration}s ease-in-out`;
      dom.orb.style.transform = 'scale(1.5)';
    } else if (phase.name.includes('Out')) {
      dom.orb.classList.add('exhale');
      dom.orb.style.transition = `transform ${phase.duration}s ease-in-out`;
      dom.orb.style.transform = 'scale(1)';
    } else {
      dom.orb.classList.add('hold');
    }

    state.breatheCountdown = phase.duration;
    dom.orbCountdown.textContent = state.breatheCountdown;
    dom.orbProgressFill.style.transition = 'none';
    dom.orbProgressFill.style.width = '100%';

    requestAnimationFrame(() => {
      dom.orbProgressFill.style.transition = `width ${phase.duration}s linear`;
      dom.orbProgressFill.style.width = '0%';
    });

    clearInterval(state.breathePhaseTimer);
    state.breathePhaseTimer = setInterval(() => {
      state.breatheCountdown--;
      if (state.breatheCountdown > 0) {
        dom.orbCountdown.textContent = state.breatheCountdown;
        dom.orbCountdown.classList.remove('tick');
        void dom.orbCountdown.offsetWidth;
        dom.orbCountdown.classList.add('tick');
      }
      if (state.breatheCountdown <= 0) {
        clearInterval(state.breathePhaseTimer);
        state.breathePhaseIndex++;
        if (state.breatheRunning) runBreathePhase();
      }
    }, 1000);
  }

  function endBreatheSession(completed) {
    state.breatheRunning = false;
    clearInterval(state.breathePhaseTimer);
    clearInterval(state.breatheSessionTimer);

    // Reset orb
    dom.orb.className = 'orb';
    dom.orb.style.transition = 'transform 0.5s ease';
    dom.orb.style.transform = 'scale(1)';
    dom.orbPhase.textContent = 'Ready';
    dom.orbCountdown.textContent = '';
    dom.orbProgressFill.style.transition = 'none';
    dom.orbProgressFill.style.width = '100%';
    dom.sessionTimer.textContent = '';
    dom.btnEndBreathe.classList.add('hidden');

    if (completed) {
      saveSession('breathe', state.breatheDuration, getTechnique().name);
      sendNotification('✨ Break complete!', 'You are refreshed and ready. Start a new focus session?');
    }

    // Return to focus timer phase and show modal
    switchFocusPhase('timer');
    resetFocus();
    showCompletionModal();
  }

  // Technique buttons — keep all buttons in sync across both rows
  dom.techniqueBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      dom.techniqueBtns.forEach((b) => {
        b.classList.toggle('active', b.dataset.technique === btn.dataset.technique);
      });
      state.breatheTechnique = btn.dataset.technique;
      localStorage.setItem('breathe-technique', state.breatheTechnique);
    });
  });

  // Duration buttons
  dom.durationBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      if (state.breatheRunning) return;
      dom.durationBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.breatheDuration = parseInt(btn.dataset.duration, 10);
      localStorage.setItem('breathe-duration', state.breatheDuration);
      dom.durationSlider.style.transform = `translateX(${idx * 100}%)`;
    });
  });

  dom.btnEndBreathe.addEventListener('click', () => endBreatheSession(false));

  /* ----------------------------------------------------------
     FOCUS TIMER
     ---------------------------------------------------------- */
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
    requestNotificationPermission();

    state.focusInterval = setInterval(() => {
      state.focusRemaining--;
      updateFocusDisplay();
      if (state.focusRemaining <= 0) completeFocus();
    }, 1000);
  }

  function pauseFocus() {
    state.focusRunning = false;
    clearInterval(state.focusInterval);
    dom.btnFocusStart.textContent = '▶ Resume';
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

  function completeFocus() {
    clearInterval(state.focusInterval);
    state.focusRunning = false;
    dom.btnFocusStart.textContent = '▶ Start';
    // Save focus session
    saveSession('focus', state.focusMinutes, `${state.focusMinutes} min focus`);
    // Notify and force breathe
    sendNotification('⏰ Focus done! Time to breathe 🫁', 'A breathing break has started automatically.');
    startForcedBreathe();
  }

  // Presets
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
      // Deactivate preset buttons as soon as custom input opens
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
    const ctx = getAudioCtx(); // ensures context exists
    if (state.isMuted) {
      dom.btnMuteFocus.textContent = '🔇';
      if (ctx.state === 'running') ctx.suspend();
    } else {
      dom.btnMuteFocus.textContent = '🔊';
      if (ctx.state === 'suspended') ctx.resume();
    }
  });

  /* ----------------------------------------------------------
     SOUNDS — Web Audio API Synthesizer (no files needed)
     ---------------------------------------------------------- */

  let audioCtx = null;

  function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended' && !state.isMuted) audioCtx.resume();
    return audioCtx;
  }

  // Each synthesizer returns a { gainNode, stop() } object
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

      // LFO for wave-like swell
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

      // Deep rumble base
      const bufSize = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
      src.connect(lp); lp.connect(gain); src.start();

      // Crackle: random short noise bursts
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

      // Wind: low filtered noise
      const bufSize = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400;
      const windGain = ctx.createGain(); windGain.gain.value = 0.3;
      src.connect(lp); lp.connect(windGain); windGain.connect(master); src.start();

      // Bird chirps: short high sine blips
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

      // Pink-ish noise base (filtered white noise for warmth)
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

      // Mid-range bandpass to give it a "room" quality
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = 1200; bp.Q.value = 0.3;

      // Slow LFO to simulate conversation ebb-and-flow
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.08;
      lfo.connect(lfoGain); lfoGain.connect(master.gain);

      src.connect(bp); bp.connect(master); src.start(); lfo.start();
      return { gainNode: master, stop: () => { try { src.stop(); lfo.stop(); } catch(e){} } };
    },

    piano() {
      const ctx = getAudioCtx();
      const master = ctx.createGain(); master.gain.value = 0.3; master.connect(ctx.destination);

      // Soft repeating ambient chord (C major: C4, E4, G4, C5)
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
    // New: Notification Sound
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
      state.audioElements[key] = null; // will hold { gainNode, stop }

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
      // Stop this sound
      const node = state.audioElements[key];
      if (node) { node.stop(); state.audioElements[key] = null; }
      card.classList.remove('playing');
      card.querySelector('.equalizer').classList.add('hidden');
      card.querySelector('.volume-slider').classList.add('hidden');
    } else {
      // Stop ALL other currently playing sounds first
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

      // Start the clicked synthesizer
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

  /* ----------------------------------------------------------
     HISTORY & STATS
     ---------------------------------------------------------- */
  function saveSession(type, duration, technique) {
    const session = {
      type,
      duration,
      technique,
      timestamp: Date.now(),
    };
    state.sessions.push(session);
    localStorage.setItem('breathe-sessions', JSON.stringify(state.sessions));

    // Track active task
    if (state.activeTaskId) {
      const task = state.tasks.find((t) => t.id === state.activeTaskId);
      if (task && !task.done) {
        task.sessions++;
        task.totalMinutes += duration;
        saveTasks();
        renderTasks();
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
    const todayDay = (today.getDay() + 6) % 7; // Mon=0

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

  /* ----------------------------------------------------------
     COMPLETION MODAL
     ---------------------------------------------------------- */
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

  /* ----------------------------------------------------------
     TASK MANAGEMENT
     ---------------------------------------------------------- */
  function saveTasks() {
    localStorage.setItem('breathe-tasks', JSON.stringify(state.tasks));
  }

  function addTask(text, tag) {
    if (!text.trim()) return;
    state.tasks.push({
      id: Date.now().toString(),
      text: text.trim(),
      tag: tag && tag.trim() ? tag.trim() : null,
      done: false,
      createdAt: Date.now(),
      completedAt: null,
      sessions: 0,
      totalMinutes: 0,
    });
    saveTasks();
    renderTasks();
  }

  function toggleTaskDone(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    task.done = !task.done;
    task.completedAt = task.done ? Date.now() : null;
    if (task.done && state.activeTaskId === id) setActiveTask(null);
    saveTasks();
    renderTasks();
  }

  function deleteTask(id) {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    if (state.activeTaskId === id) setActiveTask(null);
    saveTasks();
    renderTasks();
  }

  function setActiveTask(id) {
    state.activeTaskId = id;
    if (id) {
      localStorage.setItem('breathe-active-task', id);
    } else {
      localStorage.removeItem('breathe-active-task');
    }
    updateActiveTaskBar();
    renderTasks();
  }

  function updateActiveTaskBar() {
    const task = state.tasks.find((t) => t.id === state.activeTaskId);
    if (task && !task.done) {
      dom.activeTaskBar.classList.remove('hidden');
      var label = '';
      if (task.tag) {
        var c = getTagColor(task.tag);
        label = '<span class="task-tag" style="background:' + c + ';font-size:0.6rem;padding:1px 6px;margin-right:4px">' + escapeHtml(task.tag) + '</span>';
      }
      dom.activeTaskName.innerHTML = label + escapeHtml(task.text);
      dom.pages.forEach((p) => p.classList.add('has-active-task'));
    } else {
      dom.activeTaskBar.classList.add('hidden');
      dom.pages.forEach((p) => p.classList.remove('has-active-task'));
    }
  }

  function getFilteredTasks() {
    var result = state.tasks;
    switch (state.taskFilter) {
      case 'active': result = result.filter((t) => !t.done); break;
      case 'done':   result = result.filter((t) => t.done); break;
    }
    if (state.taskTagFilter) {
      result = result.filter((t) => t.tag === state.taskTagFilter);
    }
    return result;
  }

  function getAllTags() {
    var tags = {};
    state.tasks.forEach(function(t) {
      if (t.tag) {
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

    function initItemDrag(el, taskId) {
      var handle = el.querySelector('.task-drag-handle');
      if (!handle) return;

      handle.addEventListener('mousedown', function(e) {
        e.preventDefault();
        var rect = el.getBoundingClientRect();

        var allItems = [];
        var midpoints = [];
        var srcIdx = -1;
        var nodes = dom.checklistItems.querySelectorAll('.task-item');
        for (var i = 0; i < nodes.length; i++) {
          nodes[i].style.transition = 'transform 0.12s cubic-bezier(0.2,0,0,1)';
          allItems.push(nodes[i]);
          var r = nodes[i].getBoundingClientRect();
          midpoints.push(r.top + r.height / 2);
          if (nodes[i] === el) srcIdx = i;
        }

        dragState = {
          id: taskId,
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
        clone.className = 'task-item task-drag-ghost';
        clone.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;opacity:0.85;box-shadow:0 8px 24px rgba(0,0,0,0.3);transition:none;top:' + (e.clientY - dragState.offsetY) + 'px;left:' + rect.left + 'px;width:' + rect.width + 'px';
        document.body.appendChild(clone);
        dragState.clone = clone;

        el.style.visibility = 'hidden';
      });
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

      var insertIdx = dragState.insertIdx >= 0 ? dragState.insertIdx : state.tasks.length;
      var srcIdx = state.tasks.findIndex(function(t) { return t.id === dragState.id; });

      if (srcIdx !== -1 && srcIdx !== insertIdx) {
        var moved = state.tasks.splice(srcIdx, 1)[0];
        var realIdx = insertIdx > srcIdx ? insertIdx - 1 : insertIdx;
        state.tasks.splice(realIdx, 0, moved);
        saveTasks();
      }

      dragState.allItems.forEach(function(item) {
        item.style.transform = '';
        item.style.transition = '';
      });
      dragState.el.style.visibility = '';
      if (dragState.clone.parentNode) dragState.clone.parentNode.removeChild(dragState.clone);
      if (dragState.rafId) cancelAnimationFrame(dragState.rafId);
      dragState = null;

      renderTasks();
    });

  function renderTasks() {
    var filtered = getFilteredTasks();
    dom.checklistItems.innerHTML = '';

    if (filtered.length === 0) {
      dom.checklistItems.appendChild(dom.checklistEmpty);
      dom.checklistEmpty.querySelector('p').textContent =
        state.tasks.length === 0 ? 'No tasks yet. Add one above!' : 'No tasks match this filter.';
      dom.checklistEmpty.style.display = 'flex';
    } else {
      dom.checklistEmpty.style.display = 'none';
    }

    var dragSrcId = null;

    filtered.forEach(function(task, i) {
      var el = document.createElement('div');
      el.className = 'task-item';
      if (task.done) el.classList.add('done');
      if (state.activeTaskId === task.id && !task.done) el.classList.add('tracking');
      el.style.animationDelay = (i * 0.04) + 's';
      el.dataset.id = task.id;

      var tagHtml = '';
      if (task.tag) {
        var c = getTagColor(task.tag);
        tagHtml = '<span class="task-tag" style="background:' + c + '">' + escapeHtml(task.tag) + '</span>';
      }

      el.innerHTML =
        '<button class="task-check" title="' + (task.done ? 'Undo' : 'Complete') + '">' + (task.done ? '✓' : '') + '</button>' +
        '<div class="task-body">' +
          '<span class="task-text">' + tagHtml + escapeHtml(task.text) + '</span>' +
          '<div class="task-meta">' +
            '<span class="task-meta-item">⏱ ' + task.totalMinutes + ' min</span>' +
            '<span class="task-meta-item">🔄 ' + task.sessions + ' session' + (task.sessions !== 1 ? 's' : '') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="task-actions">' +
          '<button class="task-action-btn track-btn ' + (state.activeTaskId === task.id ? 'active' : '') + '" title="' + (state.activeTaskId === task.id ? 'Stop tracking' : 'Track this task') + '" ' + (task.done ? 'disabled' : '') + '>' +
            (state.activeTaskId === task.id ? '⏹' : '▶') +
          '</button>' +
          '<button class="task-action-btn delete-btn" title="Delete">✕</button>' +
          '<button class="task-drag-handle" title="Drag to reorder">' +
            '<span class="drag-line"></span>' +
            '<span class="drag-line"></span>' +
            '<span class="drag-line"></span>' +
          '</button>' +
        '</div>';

      el.querySelector('.task-check').addEventListener('click', function() { toggleTaskDone(task.id); });
      el.querySelector('.track-btn').addEventListener('click', function() {
        if (task.done) return;
        setActiveTask(state.activeTaskId === task.id ? null : task.id);
      });
      el.querySelector('.delete-btn').addEventListener('click', function() {
        if (confirm('Delete "' + task.text + '"?')) deleteTask(task.id);
      });

      initItemDrag(el, task.id);

      dom.checklistItems.appendChild(el);
    });

    renderTagFilters();

    var doneCount = state.tasks.filter(function(t) { return t.done; }).length;
    var totalMin = state.tasks.reduce(function(s, t) { return s + t.totalMinutes; }, 0);
    dom.checklistSummary.textContent = state.tasks.length + ' tasks · ' + doneCount + ' done · ' + totalMin + ' min tracked';

    var pendingCount = state.tasks.filter(function(t) { return !t.done; }).length;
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
    allBtn.className = 'tag-filter-btn' + (!state.taskTagFilter ? ' active' : '');
    allBtn.textContent = 'All tags';
    allBtn.addEventListener('click', function() {
      state.taskTagFilter = null;
      renderTasks();
    });
    container.appendChild(allBtn);

    tagNames.forEach(function(tag) {
      var btn = document.createElement('button');
      btn.className = 'tag-filter-btn' + (state.taskTagFilter === tag ? ' active' : '');
      var c = getTagColor(tag);
      btn.innerHTML = '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + c + ';margin-right:4px;vertical-align:middle"></span>' + escapeHtml(tag) + ' (' + tags[tag] + ')';
      btn.addEventListener('click', function() {
        state.taskTagFilter = state.taskTagFilter === tag ? null : tag;
        renderTasks();
      });
      container.appendChild(btn);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // Panel toggle
  function openChecklist() {
    state.checklistOpen = true;
    dom.checklistPanel.classList.add('open');
  }

  function closeChecklist() {
    state.checklistOpen = false;
    dom.checklistPanel.classList.remove('open');
  }

  dom.checklistToggle.addEventListener('click', () => {
    state.checklistOpen ? closeChecklist() : openChecklist();
  });
  dom.checklistClose.addEventListener('click', closeChecklist);

  var domTagInput = document.getElementById('checklist-tag-input');

  dom.checklistAddBtn.addEventListener('click', () => {
    var tag = domTagInput ? domTagInput.value : '';
    addTask(dom.checklistInput.value, tag);
    dom.checklistInput.value = '';
    if (domTagInput) domTagInput.value = '';
    dom.checklistInput.focus();
  });
  dom.checklistInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      var tag = domTagInput ? domTagInput.value : '';
      addTask(dom.checklistInput.value, tag);
      dom.checklistInput.value = '';
      if (domTagInput) domTagInput.value = '';
    }
  });
  dom.checklistInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      var tag = domTagInput ? domTagInput.value : '';
      addTask(dom.checklistInput.value, tag);
      dom.checklistInput.value = '';
      if (domTagInput) domTagInput.value = '';
    }
  });

  dom.filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      dom.filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.taskFilter = btn.dataset.filter;
      state.taskTagFilter = null;
      renderTasks();
    });
  });

  // Active task bar stop
  dom.activeTaskStop.addEventListener('click', () => setActiveTask(null));

  /* ----------------------------------------------------------
     NOTIFICATIONS
     ---------------------------------------------------------- */
  function requestNotificationPermission() {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          console.log('Notification permission granted.');
        }
      });
    }
  }

  function sendNotification(title, body) {
    // Play sound first (more reliable than system notification sound)
    SYNTH.notify();

    if ('Notification' in window && Notification.permission === 'granted') {
      const options = {
        body,
        icon: 'assets/img/icon.png', // falls back if not found
        vibrate: [200, 100, 200],
        badge: '🫁',
        tag: 'breathe-notification',
        requireInteraction: false
      };
      new Notification(title, options);
    }
  }

  /* ----------------------------------------------------------
     KEYBOARD SHORTCUTS
     ---------------------------------------------------------- */
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;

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

  /* ----------------------------------------------------------
     INIT
     ---------------------------------------------------------- */
  function init() {
    // Theme
    applyTheme(state.currentTheme);

    // Particles
    createParticles();

    // Restore breathing technique
    dom.techniqueBtns.forEach((b) =>
      b.classList.toggle('active', b.dataset.technique === state.breatheTechnique)
    );

    // Restore duration
    dom.durationBtns.forEach((b, idx) => {
      const isActive = parseInt(b.dataset.duration, 10) === state.breatheDuration;
      b.classList.toggle('active', isActive);
      if (isActive) dom.durationSlider.style.transform = `translateX(${idx * 100}%)`;
    });

    // Focus timer init
    state.focusRemaining = state.focusMinutes * 60;
    state.focusTotal = state.focusMinutes * 60;
    dom.timerRingProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
    updateFocusDisplay();

    // Restore focus preset active state
    dom.presetBtns.forEach((b) => {
      if (parseInt(b.dataset.minutes, 10) === state.focusMinutes) b.classList.add('active');
      else b.classList.remove('active');
    });

    // Audio
    initAudio();

    // History
    renderHistory();

    // Tasks
    renderTasks();
    updateActiveTaskBar();
    
    // Default open state for checklist
    if (state.checklistOpen) openChecklist();
  }

  init();
})();
