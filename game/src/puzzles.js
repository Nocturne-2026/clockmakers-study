// puzzles.js — the puzzle logic of The Clockmaker's Study, kept free of the DOM
// so it can be exercised from Node as well as from the browser.
//
// Chain:
//   rug -> torn note (painting remembers the hour the master left)
//   painting -> its clock reads 4:20
//   drawer keypad -> 420 -> safe-dial note (12 left, 7 right, 3 left) + magnifying glass
//   safe dial -> 12 left, 7 right, 3 left -> brass door key
//   door + brass key -> escape

import { DRAWER_CODE, SAFE_COMBINATION, addItem, markProgress } from './state.js';

/** Clicking the rug. Returns the message to show. */
export function searchRug(state) {
  if (state.rugSearched) return 'Under the rug: nothing more. The note is already in your pocket.';
  state.rugSearched = true;
  state.noteRead = true;
  addItem(state, 'torn-note');
  markProgress(state);
  return 'Beneath the rug, a torn note: “The painting remembers the hour the master left.”';
}

/** Clicking the painting. */
export function lookAtPainting(state) {
  if (!state.paintingSeen) {
    state.paintingSeen = true;
    markProgress(state);
  }
  return 'The painted clock reads 4:20 — the hour the master left.';
}

/** One keypad digit pressed. `entry` is the digits typed so far. */
export function keypadDigit(entry, digit) {
  if (entry.length >= 3) return entry;
  return entry + digit;
}

/** The Enter key on the drawer keypad. Returns { ok, message }. */
export function submitDrawerCode(state, entry) {
  if (entry.length !== 3) return { ok: false, message: 'Three digits, please.' };
  if (entry !== DRAWER_CODE) return { ok: false, message: 'The lock buzzes. Wrong code.' };
  if (state.drawerOpen) return { ok: true, message: 'The drawer is already open.' };
  state.drawerOpen = true;
  addItem(state, 'safe-note');
  addItem(state, 'magnifier');
  markProgress(state);
  return {
    ok: true,
    message: 'Click! Inside: a safe-dial note — “12 left, 7 right, 3 left” — and a magnifying glass.',
  };
}

/**
 * The safe dial. `sequence` is the list of {number, direction} steps locked in so far,
 * `step` is the next step index. Clicking a number on the dial sweeps the pointer to it
 * in the direction this step requires, and locks it in.
 * Returns { sequence, step, done, message, wrong }.
 */
export function safeDialClick(state, sequence, step, number) {
  const wanted = SAFE_COMBINATION[step];
  if (!wanted) return { sequence, step, done: false, message: '', wrong: false };
  if (number !== wanted.number) {
    return {
      sequence: [], step: 0, done: false,
      message: `The dial sticks at ${number}. The combination resets — start again.`,
      wrong: true,
    };
  }
  const next = [...sequence, { number, direction: wanted.direction }];
  if (next.length === SAFE_COMBINATION.length) {
    state.safeOpen = true;
    addItem(state, 'brass-key');
    markProgress(state);
    return {
      sequence: next, step: 3, done: true,
      message: 'Thunk. The safe swings open — inside, a brass door key.',
      wrong: false,
    };
  }
  const following = SAFE_COMBINATION[next.length];
  return {
    sequence: next, step: next.length, done: false,
    message: `${number} ${wanted.direction} — correct. Now ${following.number} ${following.direction}.`,
    wrong: false,
  };
}

/** Clicking the exit door. Returns { escaped, message }. */
export function tryDoor(state) {
  if (state.escaped) return { escaped: true, message: 'You already escaped.' };
  if (!state.safeOpen || !state.inventory.includes('brass-key')) {
    return { escaped: false, message: 'Locked. The door needs a key — a brass one, by the look of the keyhole.' };
  }
  state.escaped = true;
  markProgress(state);
  return { escaped: true, message: 'The brass key turns. The door swings open. You are out.' };
}

/** Flavour text for objects that are not part of the chain. */
export function lookAt(state, object) {
  switch (object) {
    case 'wall-clock':
      return 'The wall clock reads 10:10. It has read 10:10 for years — the master never wound it.';
    case 'bookshelf':
      return 'Horology manuals, star charts, a book on locks. Nothing moves, nothing hides here.';
    case 'desk':
      return 'A clockmaker’s desk: gears, tweezers, a half-finished movement. The drawer is locked.';
    case 'safe':
      return state.safeOpen
        ? 'The safe stands open and empty.'
        : 'A steel wall safe with a numbered dial. It needs a combination.';
    case 'door':
      return 'The exit. Solid oak, one brass keyhole.';
    default:
      return '';
  }
}
