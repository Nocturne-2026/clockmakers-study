// hints.js — progressive hints for The Clockmaker's Study.
// One hint per stage of the chain; the button only appears once the room has
// stalled (see HINT_IDLE_MS in state.js), and each hint names the next concrete
// thing to try rather than giving the answer away outright.

export const HINTS = [
  'Something on the floor looks wrong. The rug\u2019s corner is turned up \u2014 lift it.',
  'The torn note says the painting remembers. Look at the painting closely \u2014 what time does its clock show?',
  'The painted clock reads 4:20. The desk drawer has a brass keypad that wants three digits.',
  'The drawer gave you a gear, a safe note and a journal page. Read the journal \u2014 it says where the winding key hides.',
  'The journal: Spring, Summer, Autumn, Winter. Press the season books on the shelf in that order.',
  'The safe note reads 12 left, 7 right, 3 left. Turn the dial one number at a time, in that order.',
  'The master clock needs three things: its brass gear fitted, its winding key turned, and its chime struck low, high, middle. The chime note says the order.',
  'Time flows again \u2014 the frost is gone from the door. The brass key will turn now.',
];

/** Which hint stage the player is on, from the flags. */
export function hintStage(state) {
  if (!state.rugSearched) return 0;
  if (!state.paintingSeen) return 1;
  if (!state.drawerOpen) return 2;
  if (!state.bookshelfOpen) return 3;
  if (!state.safeOpen) return 5;
  if (!state.clockRestored) return 6;
  return 7;
}

/** The next hint the player has not seen yet for their current stage. */
export function nextHint(state) {
  const stage = hintStage(state);
  const index = Math.max(stage, state.hintsShown);
  return { index, text: HINTS[Math.min(index, HINTS.length - 1)] };
}
