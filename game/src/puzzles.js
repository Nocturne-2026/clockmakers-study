// puzzles.js — the puzzle logic of The Clockmaker's Study, kept free of the DOM
// so it can be exercised from Node as well as from the browser.
//
// Chain:
//   rug -> torn note (the painting remembers the hour the master left)
//   painting -> its clock reads 4:20
//   drawer keypad -> 420 -> safe-dial note + brass gear + journal page (seasons)
//   bookshelf -> season books in order (spring, summer, autumn, winter)
//            -> hidden compartment: winding key + chime note (low, high, middle)
//   safe dial -> 12 left, 7 right, 3 left -> brass door key
//            (the safe note warns: no key turns while the master clock sleeps)
//   master clock -> fit the gear, wind the key, strike the chimes low/high/mid
//            -> THE RESTORATION: time flows again, the door's frost melts
//   door + brass key + restored clock -> escape

import {
  CHIME_ORDER, DRAWER_CODE, SAFE_COMBINATION, SEASON_ORDER,
  addItem, markProgress, removeItem,
} from './state.js';

/** Clicking the rug. Returns the message to show. */
export function searchRug(state) {
  if (state.rugSearched) return 'Under the rug: nothing more. The note is already in your pocket.';
  state.rugSearched = true;
  state.noteRead = true;
  addItem(state, 'torn-note');
  markProgress(state);
  return 'Beneath the rug, a torn note: \u201CThe painting remembers the hour the master left.\u201D';
}

/** Clicking the painting. */
export function lookAtPainting(state) {
  if (!state.paintingSeen) {
    state.paintingSeen = true;
    markProgress(state);
  }
  return 'The painted clock reads 4:20 \u2014 the hour the master left, the night every clock in the house stopped.';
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
  addItem(state, 'brass-gear');
  addItem(state, 'journal-page');
  markProgress(state);
  return {
    ok: true,
    message: 'Click! Inside: a safe-dial note, a brass gear \u2014 and a page torn from the master\u2019s journal.',
  };
}

/**
 * One season book pressed on the bookshelf. `season` is the book just pressed.
 * The books must be pressed in the order the year turns: spring, summer, autumn,
 * winter. A wrong press resets the sequence.
 * Returns { progress, done, reset, message }.
 */
export function pressSeasonBook(state, season) {
  if (state.bookshelfOpen) return { progress: state.seasonProgress, done: true, reset: false, message: 'The compartment already stands open.' };
  const wanted = SEASON_ORDER[state.seasonProgress.length];
  if (season !== wanted) {
    state.seasonProgress = [];
    return {
      progress: [], done: false, reset: true,
      message: `The ${season} book clicks back out. That is not where the year begins.`,
    };
  }
  state.seasonProgress = [...state.seasonProgress, season];
  if (state.seasonProgress.length === SEASON_ORDER.length) {
    state.bookshelfOpen = true;
    addItem(state, 'winding-key');
    addItem(state, 'chime-note');
    markProgress(state);
    return {
      progress: state.seasonProgress, done: true, reset: false,
      message: 'The shelf slides aside \u2014 a hidden compartment. Inside: a winding key and another journal page.',
    };
  }
  const following = SEASON_ORDER[state.seasonProgress.length];
  return {
    progress: state.seasonProgress, done: false, reset: false,
    message: `The ${season} book stays in. Next: ${following}.`,
  };
}

/**
 * The safe dial. `sequence` is the list of {number, direction} steps locked in so far,
 * `step` is the next step index. Clicking a number on the dial locks it in.
 * Returns { sequence, step, done, message, wrong }.
 */
export function safeDialClick(state, sequence, step, number) {
  const wanted = SAFE_COMBINATION[step];
  if (!wanted) return { sequence, step, done: false, message: '', wrong: false };
  if (number !== wanted.number) {
    return {
      sequence: [], step: 0, done: false,
      message: `The dial sticks at ${number}. The combination resets \u2014 start again.`,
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
      message: 'Thunk. The safe swings open \u2014 inside, a brass door key.',
      wrong: false,
    };
  }
  const following = SAFE_COMBINATION[next.length];
  return {
    sequence: next, step: next.length, done: false,
    message: `${number} ${wanted.direction} \u2014 correct. Now ${following.number} ${following.direction}.`,
    wrong: false,
  };
}

/** Fitting the brass gear into the master clock. Returns { ok, message }. */
export function installGear(state) {
  if (state.gearInstalled) return { ok: true, message: 'The gear is already fitted. It turns sweetly in its socket.' };
  if (!state.inventory.includes('brass-gear')) {
    return { ok: false, message: 'An empty socket, gear-shaped. Something brass belongs here \u2014 it is not in your pocket yet.' };
  }
  state.gearInstalled = true;
  removeItem(state, 'brass-gear');
  markProgress(state);
  return { ok: true, message: 'The gear slides home with a soft clunk. The clock\u2019s heart is whole again.' };
}

/** Winding the master clock with the winding key. Returns { ok, message }. */
export function windClock(state) {
  if (state.clockWound) return { ok: true, message: 'Already wound. The spring hums, waiting for its chime.' };
  if (!state.gearInstalled) {
    return { ok: false, message: 'The winding square turns, but nothing catches \u2014 the gear is missing. Fit it first.' };
  }
  if (!state.inventory.includes('winding-key')) {
    return { ok: false, message: 'The winding square is empty. The key is somewhere in this room \u2014 the journal knows where.' };
  }
  state.clockWound = true;
  markProgress(state);
  return { ok: true, message: 'Ratchet, ratchet, ratchet \u2014 the spring winds tight. The clock is holding its breath.' };
}

/**
 * Striking one chime rod on the master clock. `rod` is 'low' | 'mid' | 'high'.
 * The rods must be struck low, high, middle \u2014 the clock's own chime.
 * Returns { progress, done, reset, restored, message }.
 */
export function strikeChime(state, rod) {
  if (state.chimeDone) return { progress: state.chimeProgress, done: true, reset: false, restored: false, already: true, message: 'The chime has already been struck. The clock is awake.' };
  if (!state.gearInstalled || !state.clockWound) {
    return {
      progress: state.chimeProgress, done: false, reset: false, restored: false,
      message: 'The rod is dull and silent. The clock must be whole and wound before it can sing.',
    };
  }
  const wanted = CHIME_ORDER[state.chimeProgress.length];
  if (rod !== wanted) {
    state.chimeProgress = [];
    return {
      progress: [], done: false, reset: true, restored: false,
      message: 'A discordant clang \u2014 wrong note. The chime falls silent. Start the melody again.',
    };
  }
  state.chimeProgress = [...state.chimeProgress, rod];
  if (state.chimeProgress.length === CHIME_ORDER.length) {
    state.chimeDone = true;
    state.clockRestored = true;
    markProgress(state);
    return {
      progress: state.chimeProgress, done: true, reset: false, restored: true,
      message: 'The last note hangs in the air \u2014 and the master clock wakes.',
    };
  }
  return {
    progress: state.chimeProgress, done: false, reset: false, restored: false,
    message: `A clear ${rod} note rings out. ${CHIME_ORDER.length - state.chimeProgress.length} more to wake it.`,
  };
}

/** Clicking the exit door. Returns { escaped, trueEnding, message }. */
export function tryDoor(state) {
  if (state.escaped) return { escaped: true, trueEnding: state.pocketWatchFound, message: 'You already escaped.' };
  if (!state.clockRestored) {
    return {
      escaped: false, trueEnding: false,
      message: 'Sealed. The keyhole is cold as ice \u2014 no key turns while time stands still. Wake the master clock first.',
    };
  }
  if (!state.inventory.includes('brass-key')) {
    return { escaped: false, trueEnding: false, message: 'The frost is gone, but the lock still wants its brass key. The wall safe keeps it.' };
  }
  state.escaped = true;
  markProgress(state);
  return {
    escaped: true,
    trueEnding: state.pocketWatchFound,
    message: state.pocketWatchFound
      ? 'The brass key turns \u2014 and the pocket watch in your pocket ticks twice, as if saying goodbye.'
      : 'The brass key turns. The door swings open onto the street \u2014 and time moves again.',
  };
}

/** Finding the master's pocket watch, tucked on the desk. The secret ending. */
export function findPocketWatch(state) {
  if (state.pocketWatchFound) return 'The pocket watch is already in your pocket. It ticks, softly, against your palm.';
  state.pocketWatchFound = true;
  addItem(state, 'pocket-watch');
  markProgress(state);
  return 'Tucked behind the candle, the master\u2019s pocket watch \u2014 brass, warm, and ticking once, as if it had only been waiting for someone to pick it up.';
}

/** Flavour text for objects that are not part of the chain. */
export function lookAt(state, object) {
  switch (object) {
    case 'wall-clock':
      return state.clockRestored
        ? 'It ticks. Ten past ten \u2014 and moving, for the first time in years.'
        : 'The wall clock reads 10:10. It has read 10:10 for years \u2014 the master never wound it again.';
    case 'desk':
      return 'A clockmaker\u2019s desk: gears, tweezers, a half-finished movement. The drawer is locked.';
    case 'teacup':
      return 'A teacup, cold for years. The tea inside never got drunk \u2014 the master left in the middle of a sip.';
    case 'letters':
      return 'A stack of unsent letters, all addressed to the same person, all beginning \u201CMy dear\u2014\u201D and none of them finished.';
    case 'tiny-clocks':
      return 'Three little wall clocks, each stopped at 4:20. Whatever stopped time, it stopped all of it at once.';
    case 'pocket-watch':
      return 'The master\u2019s pocket watch. It ticks in your palm \u2014 the only thing in this room that kept time.';
    case 'candle':
      return 'The candle gutters. Its flame leans toward the grandfather clock, as if listening.';
    case 'window':
      return 'Moonlight, cold and blue. Outside, the town sleeps. Inside, time does not.';
    case 'safe':
      return state.safeOpen
        ? 'The safe stands open and empty.'
        : 'A steel wall safe with a numbered dial. It needs a combination.';
    case 'door':
      return 'The exit. Solid oak, one brass keyhole \u2014 and a rim of frost around it.';
    case 'grandfather-clock':
      return state.clockRestored
        ? 'The master clock lives. Its pendulum swings, its hands turn, and the whole room ticks with it.'
        : 'The master clock. Tall, silent, stopped at 4:20. Its pendulum hangs still, and one gear is missing.';
    default:
      return '';
  }
}
