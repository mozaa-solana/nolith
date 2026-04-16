/* ==========================================================
   BREATHE APP — Mock Data & Configuration
   Separated from source code as per project conventions.
   ========================================================== */

const BREATHING_TECHNIQUES = {
  '4-7-8': { name: '4-7-8 Relaxing', phases: [
    { name: 'Breathe In', duration: 4 },
    { name: 'Hold',       duration: 7 },
    { name: 'Breathe Out',duration: 8 }
  ]},
  '4-4-4-4': { name: 'Box Breathing', phases: [
    { name: 'Breathe In', duration: 4 },
    { name: 'Hold',       duration: 4 },
    { name: 'Breathe Out',duration: 4 },
    { name: 'Hold',       duration: 4 }
  ]},
  '5-5': { name: '5-5 Calm', phases: [
    { name: 'Breathe In', duration: 5 },
    { name: 'Breathe Out',duration: 5 }
  ]}
};

const THEME_CONFIGS = {
  ocean: {
    '--bg-primary':     '#0A1128',
    '--bg-secondary':   '#1B2838',
    '--text-primary':   'rgba(255,255,255,0.9)',
    '--text-secondary': 'rgba(255,255,255,0.5)',
    '--accent':         '#1282A2',
    '--accent-rgb':     '18,130,162',
    '--accent-glow':    'rgba(18,130,162,0.4)',
    '--orb-grad-start': '#1282A2',
    '--orb-grad-end':   '#034078',
    '--nav-bg':         'rgba(11,17,40,0.85)',
    '--card-bg':        'rgba(27,40,56,0.6)',
    '--card-border':    'rgba(255,255,255,0.08)',
    '--bg-grad-1':      '#0A1128',
    '--bg-grad-2':      '#0F1B3D',
    '--bg-grad-3':      '#0A1128'
  },
  dawn: {
    '--bg-primary':     '#FDFBF7',
    '--bg-secondary':   '#FFF5EB',
    '--text-primary':   'rgba(30,30,30,0.9)',
    '--text-secondary': 'rgba(30,30,30,0.5)',
    '--accent':         '#E8845C',
    '--accent-rgb':     '232,132,92',
    '--accent-glow':    'rgba(232,132,92,0.35)',
    '--orb-grad-start': '#FF9E79',
    '--orb-grad-end':   '#FFE19C',
    '--nav-bg':         'rgba(253,251,247,0.88)',
    '--card-bg':        'rgba(255,245,235,0.7)',
    '--card-border':    'rgba(0,0,0,0.06)',
    '--bg-grad-1':      '#FDFBF7',
    '--bg-grad-2':      '#FFF0E0',
    '--bg-grad-3':      '#FDFBF7'
  },
  forest: {
    '--bg-primary':     '#1C2321',
    '--bg-secondary':   '#2D3A35',
    '--text-primary':   'rgba(255,255,255,0.85)',
    '--text-secondary': 'rgba(255,255,255,0.45)',
    '--accent':         '#7D98A1',
    '--accent-rgb':     '125,152,161',
    '--accent-glow':    'rgba(125,152,161,0.35)',
    '--orb-grad-start': '#7D98A1',
    '--orb-grad-end':   '#5E7E6E',
    '--nav-bg':         'rgba(28,35,33,0.88)',
    '--card-bg':        'rgba(45,58,53,0.6)',
    '--card-border':    'rgba(255,255,255,0.06)',
    '--bg-grad-1':      '#1C2321',
    '--bg-grad-2':      '#243530',
    '--bg-grad-3':      '#1C2321'
  }
};

// Audio is synthesized via Web Audio API in js/app.js — no files needed.

const FOCUS_PRESETS = [15, 25, 45];

const SESSION_DURATIONS = [3, 5, 10];

const PARTICLE_COUNT = 10;
