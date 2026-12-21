// shots.js — the screenshot helper (?shot=room|keypad|safe|bookshelf|clock|win).
// Puts the game into the state a maker needs for each screenshot, without playing
// through by hand. Also used by the play-test driver to reach states quickly.
// It only runs when the page carries a ?shot= parameter; normal play is untouched.

/** The state a player would be in when the safe is reached. */
function midGameState(state) {
  state.rugSearched = true;
  state.noteRead = true;
  state.paintingSeen = true;
  state.drawerOpen = true;
  state.inventory = ['torn-note', 'journal-page', 'brass-gear', 'safe-note'];
}

/** The state a player would be in when the master clock is restored. */
function restoredState(state) {
  midGameState(state);
  state.bookshelfOpen = true;
  state.safeOpen = true;
  state.gearInstalled = true;
  state.clockWound = true;
  state.chimeDone = true;
  state.clockRestored = true;
  state.seasonProgress = ['spring', 'summer', 'autumn', 'winter'];
  state.chimeProgress = ['low', 'high', 'mid'];
  state.inventory = ['torn-note', 'journal-page', 'safe-note', 'winding-key', 'chime-note', 'brass-key'];
}

/** Apply the ?shot= parameter. `ctx` carries the renderer's helpers. */
export function applyShotParam(ctx) {
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (!shot) return;
  const { state } = ctx;
  // The intro is for players, not for screenshots.
  ctx.closeOverlay('intro-overlay');

  if (shot === 'keypad') {
    ctx.renderKeypad();
    ctx.openOverlay('keypad-overlay');
  } else if (shot === 'safe') {
    midGameState(state);
    ctx.renderInventory(); ctx.renderRoom();
    ctx.renderSafe();
    ctx.openOverlay('safe-overlay');
  } else if (shot === 'bookshelf') {
    midGameState(state);
    state.seasonProgress = ['spring']; // mid-puzzle: the first book is pressed
    ctx.renderInventory(); ctx.renderRoom(); ctx.renderBookshelf();
    ctx.openOverlay('bookshelf-overlay');
  } else if (shot === 'clock') {
    restoredState(state);
    ctx.renderInventory(); ctx.renderRoom(); ctx.renderBookshelf(); ctx.renderClock(); ctx.renderTopbar();
    ctx.openOverlay('clock-overlay');
  } else if (shot === 'win') {
    restoredState(state);
    state.keyTaken = true;
    state.escaped = true;
    state.startedAt = Date.now() - 287_000; // a believable 4:47 escape
    state.moves = 18;
    ctx.renderInventory(); ctx.renderRoom(); ctx.renderTopbar();
    ctx.showWin();
  }
  // 'room' (or anything else) is just the plain room.
}
