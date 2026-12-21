// sound.js — every sound in The Clockmaker's Study, synthesized live with Web Audio.
// No audio files, no network. The context is created lazily on the first user
// gesture (browsers block audio before that), and a master gain lets the player
// mute everything from the top bar.

export const CHIME_FREQUENCIES = { low: 196.0, mid: 261.63, high: 329.63 }; // G3, C4, E4

/** Build the sound board. `isMuted` reads the game's mute flag. */
export function makeSound(isMuted) {
  let ctx = null;
  let master = null;
  let drone = null;
  let tickTimer = null;
  let tickHigh = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = isMuted() ? 0 : 1;
        master.connect(ctx.destination);
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  /** A single tone with a natural decay. */
  function tone(freq, ms, type = 'sine', volume = 0.12, delay = 0, bendTo = null) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (bendTo) osc.frequency.exponentialRampToValueAtTime(bendTo, t0 + ms / 1000);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + ms / 1000);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + ms / 1000 + 0.05);
  }

  /** A bell-like chime: a fundamental plus a soft octave shimmer. */
  function chime(freq, ms = 1400, volume = 0.16) {
    tone(freq, ms, 'sine', volume);
    tone(freq * 2, ms * 0.55, 'sine', volume * 0.25);
    tone(freq * 2.76, ms * 0.3, 'sine', volume * 0.1);
  }

  return {
    /** Mute or unmute the master gain. */
    setMuted(muted) {
      const c = ensure();
      if (c && master) master.gain.value = muted ? 0 : 1;
    },
    /** A UI click: short, bright, with weight. */
    click() { tone(660, 70, 'sine', 0.1); tone(990, 50, 'sine', 0.05); },
    /** A soft mechanical thunk, for drawers and compartments. */
    thunk() { tone(140, 160, 'triangle', 0.16); tone(90, 200, 'sine', 0.14, 0.02); },
    /** A wrong move: a low, dull buzz. */
    error() { tone(160, 220, 'square', 0.07); tone(120, 260, 'square', 0.06, 0.05); },
    /** A lock opening: a two-note brass lift. */
    open() { tone(523, 120, 'sine', 0.12); tone(784, 200, 'sine', 0.12, 0.09); },
    /** One chime rod, by name. */
    chimeRod(rod) { chime(CHIME_FREQUENCIES[rod] ?? 261.63); },
    /** A discordant clang when the chime order is wrong. */
    discord() { tone(196, 500, 'sawtooth', 0.05); tone(207, 500, 'sawtooth', 0.05); },
    /** The restoration fanfare: the clock's own chime, low-high-middle, then a warm lift. */
    restore() {
      chime(CHIME_FREQUENCIES.low, 1600, 0.18);
      tone(CHIME_FREQUENCIES.high, 1600, 'sine', 0.18, 0.55);
      tone(CHIME_FREQUENCIES.high * 2, 900, 'sine', 0.05, 0.55);
      tone(CHIME_FREQUENCIES.mid, 1800, 'sine', 0.18, 1.1);
      tone(523.25, 900, 'sine', 0.1, 1.65);
      tone(659.25, 1400, 'sine', 0.1, 1.8);
    },
    /** The escape: a short rising arpeggio, then a soft music-box echo. */
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 320, 'sine', 0.12, i * 0.14));
      [1318.5, 1567.98, 2093, 2637].forEach((f, i) => tone(f, 700, 'sine', 0.05, 0.7 + i * 0.28));
    },
    /** Start the room's ambient bed: a low drone plus a faint tick-tock once time flows. */
    startAmbient() {
      const c = ensure();
      if (!c || drone) return;
      drone = c.createOscillator();
      const droneGain = c.createGain();
      drone.type = 'sine';
      drone.frequency.value = 55;
      droneGain.gain.value = 0.018;
      drone.connect(droneGain).connect(master);
      drone.start();
    },
    /** Begin the tick-tock that runs once the master clock is restored. */
    startTicking() {
      if (tickTimer) return;
      tickTimer = setInterval(() => {
        tickHigh = !tickHigh;
        tone(tickHigh ? 1250 : 950, 35, 'sine', 0.045);
      }, 1000);
    },
    stopTicking() {
      if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    },
  };
}
