// state.js — the single source of truth for a playthrough of The Clockmaker's Study.
// Plain data plus the small set of transitions the puzzles drive. No DOM here.

export const DRAWER_CODE = '420';
export const SAFE_COMBINATION = [
  { number: 12, direction: 'left' },
  { number: 7, direction: 'right' },
  { number: 3, direction: 'left' },
];
export const HINT_IDLE_MS = 60_000;

export const HINTS = [
  'Something on the floor looks out of place. Try the rug.',
  'The torn note mentions the painting. Look at it closely — what time does its clock show?',
  'The desk drawer has a keypad. The painting remembers the hour the master left: 4:20.',
  'Inside the drawer is a note about the safe dial: 12 left, 7 right, 3 left.',
  'The safe holds a brass key. Use it on the exit door.',
];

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
    safeOpen: false,
    keyTaken: false,
    escaped: false,
    // inventory holds item ids in the order found
    inventory: [],
    // hint bookkeeping
    lastProgressAt: Date.now(),
    hintsShown: 0,
    selectedItem: null,
  };
}

/** Which hint stage the player is on, from the flags (0 = rug, 4 = door). */
export function hintStage(state) {
  if (!state.rugSearched) return 0;
  if (!state.drawerOpen) return 2;
  if (!state.safeOpen) return 3;
  return 4;
}

/** The next hint the player has not seen yet for their current stage. */
export function nextHint(state) {
  const stage = hintStage(state);
  const index = Math.max(stage, state.hintsShown);
  return { index, text: HINTS[Math.min(index, HINTS.length - 1)] };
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
