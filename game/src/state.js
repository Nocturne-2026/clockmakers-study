// state.js — the single source of truth for a playthrough of The Clockmaker's Study.
// Plain data plus the small set of transitions the puzzles drive. No DOM here.
//
// The story: Elias Vane, master clockmaker, vanished the night his master clock
// stopped at 4:20. Time in the study has stood still ever since, and the exit door
// is sealed by stopped time. The player restores the master clock — gear, winding
// key, and its own chime — so time flows again and the door can open.

export const DRAWER_CODE = '420';
export const SAFE_COMBINATION = [
  { number: 12, direction: 'left' },
  { number: 7, direction: 'right' },
  { number: 3, direction: 'left' },
];
export const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];
export const CHIME_ORDER = ['low', 'high', 'mid'];
export const HINT_IDLE_MS = 45_000;

export const ITEM_TEXTS = {
  'torn-note': '\u201CThe painting remembers the hour the master left.\u201D',
  'journal-page':
    '\u201CThe seasons keep my winding key. Spring first, then Summer, then Autumn, then Winter \u2014 as the year turns, so turn the books.\u201D \u2014 E.V.',
  'brass-gear': 'A brass gear, warm to the touch. It belongs in the master clock \u2014 the empty socket is shaped exactly like it.',
  'safe-note':
    '\u201C12 left, 7 right, 3 left.\u201D And underneath, in smaller script: \u201CNo key turns while the master clock sleeps.\u201D',
  'winding-key': 'A long brass winding key, its bow worked into a tiny sun. It fits the master clock\u2019s winding square.',
  'chime-note':
    '\u201CThe master clock wakes only to its own chime. Three rods, three notes: first the lowest bell that calls the hour, then the highest that wakes the birds, last the middle that holds the day.\u201D \u2014 E.V.',
  'brass-key': 'A heavy brass key. It looks like it fits the exit door \u2014 once time is moving again.',
  'pocket-watch': 'The master\u2019s pocket watch, warm in your palm. It stopped at 4:20 \u2014 and just now, it ticked. Once.',
};

/** A fresh game state. */
export function newState() {
  return {
    startedAt: Date.now(),
    moves: 0,
    // progress flags, in puzzle order
    rugSearched: false,
    noteRead: false,
    paintingSeen: false,
    drawerOpen: false,
    bookshelfOpen: false,
    safeOpen: false,
    keyTaken: false,
    gearInstalled: false,
    clockWound: false,
    chimeDone: false,
    clockRestored: false,
    escaped: false,
    pocketWatchFound: false, // the secret ending: found before escaping
    // the two sequence puzzles keep their partial progress here
    seasonProgress: [],
    chimeProgress: [],
    // inventory holds item ids in the order found
    inventory: [],
    // hint bookkeeping
    lastProgressAt: Date.now(),
    hintsShown: 0,
    selectedItem: null,
    muted: false,
    narrated: false, // Starfield edition: spoken narration via speechSynthesis
  };
}

/** Record that the player made progress: resets the idle clock for hints. */
export function markProgress(state) {
  state.lastProgressAt = Date.now();
  state.moves += 1;
}

/** Add an item to the inventory if it is not already there. */
export function addItem(state, id) {
  if (!state.inventory.includes(id)) state.inventory.push(id);
}

/** Remove an item from the inventory (the gear leaves your pocket when fitted). */
export function removeItem(state, id) {
  state.inventory = state.inventory.filter((item) => item !== id);
}

/** Elapsed whole seconds since the game started. */
export function elapsedSeconds(state) {
  return Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000));
}

/** "mm:ss" for the top bar. */
export function formatTime(totalSeconds) {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** Whether the hint button should be visible right now. */
export function hintDue(state) {
  return !state.escaped && Date.now() - state.lastProgressAt >= HINT_IDLE_MS;
}
