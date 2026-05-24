// Web Audio API sound manager — admin dashboard notifications.
// Uses synthesized tones so no audio files are needed.

const STORAGE_KEY = 'shisha_sounds_enabled';

let enabled = localStorage.getItem(STORAGE_KEY) !== 'false';

let ctx = null;
function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  return ctx;
}

function beep({ freq = 440, duration = 0.15, type = 'sine', gain = 0.3 } = {}) {
  if (!enabled) return;
  try {
    const ac  = getCtx();
    const osc = ac.createOscillator();
    const gn  = ac.createGain();
    osc.connect(gn);
    gn.connect(ac.destination);
    osc.type      = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    gn.gain.setValueAtTime(gain, ac.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.start(ac.currentTime);
    osc.stop(ac.currentTime + duration);
  } catch { /* ignore — AudioContext might be unavailable */ }
}

export function playNewOrder()       { beep({ freq: 880, duration: 0.12 }); setTimeout(() => beep({ freq: 1100, duration: 0.12 }), 130); }
export function playTableUpdate()    { beep({ freq: 660, duration: 0.10, type: 'triangle' }); }
export function playWaiterCall()     { beep({ freq: 520, duration: 0.15 }); setTimeout(() => beep({ freq: 520, duration: 0.15 }), 200); setTimeout(() => beep({ freq: 520, duration: 0.15 }), 400); }
export function playCleaningOverdue(){ beep({ freq: 330, duration: 0.2, type: 'sawtooth', gain: 0.2 }); }

export function isSoundEnabled()   { return enabled; }
export function setSoundEnabled(v) {
  enabled = v;
  localStorage.setItem(STORAGE_KEY, String(v));
}
export function toggleSound() { setSoundEnabled(!enabled); return enabled; }
