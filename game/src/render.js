// render.js — everything the player sees: the room, overlays, inventory, hints,
// sounds and the keyboard. It owns the DOM; puzzles.js owns the rules;
// state.js owns the data; sound.js owns the audio; hints.js owns the hints.

import {
  ITEM_TEXTS, elapsedSeconds, formatTime, hintDue,
} from './state.js';
import { nextHint } from './hints.js';
import {
  findPocketWatch, installGear, keypadDigit, lookAt, lookAtPainting, pressSeasonBook,
  safeDialClick, searchRug, strikeChime, submitDrawerCode, tryDoor, windClock,
} from './puzzles.js';
import { makeSound } from './sound.js';
import { makeNarrator } from './narrate.js';
import { applyShotParam } from './shots.js';

const ITEM_LABELS = {
  'torn-note': 'Torn note',
  'journal-page': 'Journal page',
  'brass-gear': 'Brass gear',
  'safe-note': 'Safe-dial note',
  'winding-key': 'Winding key',
  'chime-note': 'Chime note',
  'brass-key': 'Brass key',
  'pocket-watch': 'Pocket watch',
};

// Notes the journal collects, in the order the story tells them.
const JOURNAL_ITEMS = ['torn-note', 'journal-page', 'safe-note', 'chime-note', 'pocket-watch'];

const DIAL_NUMBERS = 20; // the safe dial is numbered 0–19
const DIRECTION_ARROW = { left: '⟲', right: '⟳' };
const SEASON_GLYPHS = { spring: '❀', summer: '☀', autumn: '🍂', winter: '❄' };
const CHIME_LABELS = { low: 'Low', mid: 'Middle', high: 'High' };

/** Wire the whole game up. `state` comes from state.js's newState(). */
export function initGame(state) {
  const sound = makeSound(() => state.muted);
  const narrator = makeNarrator(() => state.narrated);
  // Lines the narrator reads at the story beats (Starfield edition).
  const INTRO_NARRATION = 'Elias Vane, master clockmaker, vanished on the night his great clock stopped at 4:20 — and time in this study stopped with it. Every clock reads the hour it died. The door is sealed by stopped time itself. Wake the master clock — gear, winding key, and its own chime — and time will flow again. Then, and only then, will the door open.';
  const RESTORE_NARRATION = 'The master clock wakes. Pendulum swinging, hands turning — time flows again, the frost melts from the door, and the master’s portrait warms, as if he is smiling.';
  const $ = (id) => document.getElementById(id);
  const toastEl = $('toast');
  let toastTimer = null;
  let keypadEntry = '';
  let safeSequence = [];
  let safeStep = 0;
  let hintTimer = null;

  // ---------- toast ----------
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 4600);
  }

  // ---------- inventory ----------
  function renderInventory() {
    const ul = $('inventory');
    ul.innerHTML = '';
    if (state.inventory.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Empty — search the room';
      ul.appendChild(li);
      return;
    }
    for (const id of state.inventory) {
      const li = document.createElement('li');
      li.textContent = ITEM_LABELS[id] ?? id;
      li.dataset.item = id;
      li.title = 'Click to inspect';
      if (state.selectedItem === id) li.classList.add('selected');
      li.addEventListener('click', () => {
        sound.click();
        state.selectedItem = state.selectedItem === id ? null : id;
        renderInventory();
        toast(ITEM_TEXTS[id] ?? id);
      });
      ul.appendChild(li);
    }
  }

  // ---------- top bar ----------
  function renderTopbar() {
    $('timer').textContent = formatTime(elapsedSeconds(state));
    $('moves').textContent = `${state.moves} move${state.moves === 1 ? '' : 's'}`;
  }

  // ---------- room visuals that mirror state ----------
  function renderRoom() {
    $('drawer').classList.toggle('open', state.drawerOpen);
    $('safe').classList.toggle('open', state.safeOpen);
    $('rug').classList.toggle('lifted', state.rugSearched);
    $('bookshelf').classList.toggle('open', state.bookshelfOpen);
    $('grandfather-clock').classList.toggle('restored', state.clockRestored);
    $('wall-clock').classList.toggle('ticking', state.clockRestored);
    $('room').classList.toggle('time-restored', state.clockRestored);
    $('door').classList.toggle('frost-gone', state.clockRestored);
    $('door').classList.toggle('unlocked', state.clockRestored && state.inventory.includes('brass-key'));
    // The second transformation: the portrait warms when time flows again.
    $('painting').classList.toggle('alive', state.clockRestored);
    // The secret: the pocket watch leaves the desk once taken.
    $('pocket-watch').classList.toggle('taken', state.pocketWatchFound);
    // The payoff: the door itself opens onto the street once you escape.
    const doorImg = $('door-img');
    const openSrc = 'art/door-open.jpg';
    if (state.escaped && !doorImg.src.endsWith(openSrc)) doorImg.src = openSrc;
    if (!state.escaped && doorImg.src.endsWith(openSrc)) doorImg.src = 'art/door.jpg';
    $('door').classList.toggle('open', state.escaped);
    if (state.clockRestored) sound.startTicking();
  }

  // ---------- journal / codex ----------
  function renderJournal() {
    const ul = $('journal-list');
    ul.innerHTML = '';
    const found = JOURNAL_ITEMS.filter((id) => state.inventory.includes(id));
    if (found.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Nothing yet — search the room. Notes you find are kept here.';
      ul.appendChild(li);
      return;
    }
    for (const id of found) {
      const li = document.createElement('li');
      const title = document.createElement('span');
      title.className = 'j-title';
      title.textContent = ITEM_LABELS[id] ?? id;
      li.appendChild(title);
      li.appendChild(document.createTextNode(ITEM_TEXTS[id] ?? id));
      ul.appendChild(li);
    }
  }
  $('journal-btn').addEventListener('click', () => {
    sound.click();
    renderJournal();
    openOverlay('journal-overlay');
  });

  // ---------- overlays ----------
  function openOverlay(id) {
    $(id).hidden = false;
  }
  function closeOverlay(id) {
    $(id).hidden = true;
  }
  function closeTopOverlay() {
    const open = [...document.querySelectorAll('.overlay')].filter((o) => !o.hidden).pop();
    if (open) { sound.click(); open.hidden = true; }
  }
  document.querySelectorAll('.close-overlay').forEach((btn) => {
    btn.addEventListener('click', () => { sound.click(); closeOverlay(btn.dataset.close); });
  });
  document.querySelectorAll('.overlay').forEach((ov) => {
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.hidden = true; });
  });
  $('intro-begin').addEventListener('click', () => { sound.click(); sound.startAmbient(); closeOverlay('intro-overlay'); narrator.speak(INTRO_NARRATION); });
  $('story-btn').addEventListener('click', () => { sound.click(); openOverlay('intro-overlay'); });

  // ---------- sound toggle ----------
  $('sound-btn').addEventListener('click', () => {
    state.muted = !state.muted;
    sound.setMuted(state.muted);
    $('sound-btn').textContent = state.muted ? '\uD83D\uDD07' : '\uD83D\uDD0A';
    $('sound-btn').setAttribute('aria-pressed', String(state.muted));
    if (!state.muted) sound.click();
  });

  // ---------- narration toggle (Starfield edition) ----------
  const narrateBtn = $('narrate-btn');
  if (!narrator.supported) {
    narrateBtn.hidden = true;
  } else {
    narrateBtn.addEventListener('click', () => {
      state.narrated = !state.narrated;
      narrateBtn.classList.toggle('on', state.narrated);
      narrateBtn.setAttribute('aria-pressed', String(state.narrated));
      if (state.narrated) narrator.speak('Narration on. I will read the story aloud as you play.');
      else narrator.stop();
    });
  }

  // ---------- keypad ----------
  function renderKeypad() {
    const shown = keypadEntry.padEnd(3, '_').split('').join(' ');
    $('keypad-display').textContent = shown;
    $('keypad-display').classList.remove('wrong');
    $('keypad-msg').textContent = '';
    $('keypad-msg').className = 'panel-msg';
  }
  const keypadGrid = $('keypad-grid');
  for (let d = 1; d <= 9; d++) {
    const b = document.createElement('button');
    b.textContent = String(d);
    b.addEventListener('click', () => { sound.click(); keypadEntry = keypadDigit(keypadEntry, String(d)); renderKeypad(); });
    keypadGrid.appendChild(b);
  }
  const zero = document.createElement('button');
  zero.textContent = '0';
  zero.addEventListener('click', () => { sound.click(); keypadEntry = keypadDigit(keypadEntry, '0'); renderKeypad(); });
  keypadGrid.appendChild(zero);
  $('keypad-clear').addEventListener('click', () => { sound.click(); keypadEntry = ''; renderKeypad(); });
  function submitKeypad() {
    const result = submitDrawerCode(state, keypadEntry);
    if (result.ok) {
      sound.open();
      $('keypad-msg').textContent = result.message;
      $('keypad-msg').className = 'panel-msg ok';
      renderInventory(); renderRoom();
      keypadEntry = '';
      setTimeout(() => { closeOverlay('keypad-overlay'); renderKeypad(); toast(result.message); }, 1700);
    } else {
      sound.error();
      $('keypad-msg').textContent = result.message;
      $('keypad-msg').className = 'panel-msg error';
      $('keypad-display').classList.add('wrong');
      keypadEntry = '';
      setTimeout(renderKeypad, 900);
    }
  }
  $('keypad-enter').addEventListener('click', submitKeypad);

  // ---------- safe dial ----------
  const numbersEl = $('safe-numbers');
  const pointerEl = $('safe-pointer');
  const centreEl = $('safe-centre');
  let dialValue = 0;
  for (let n = 0; n < DIAL_NUMBERS; n++) {
    const b = document.createElement('button');
    b.className = 'safe-num';
    b.textContent = String(n);
    // 0 at the top, numbers increasing clockwise
    const angle = (n / DIAL_NUMBERS) * 360;
    const rad = ((angle - 90) * Math.PI) / 180;
    b.style.left = `${50 + 44 * Math.cos(rad)}%`;
    b.style.top = `${50 + 44 * Math.sin(rad)}%`;
    b.addEventListener('click', () => clickDialNumber(n));
    numbersEl.appendChild(b);
  }
  function renderSafe() {
    pointerEl.style.transform = `rotate(${(dialValue / DIAL_NUMBERS) * 360}deg)`;
    centreEl.textContent = String(dialValue);
    const parts = safeSequence.map((s) => `${s.number} ${DIRECTION_ARROW[s.direction]}`);
    $('safe-sequence').textContent = `Sequence: ${parts.length ? parts.join('  ·  ') : '—'}`;
  }
  function clickDialNumber(n) {
    if (state.safeOpen) return;
    const result = safeDialClick(state, safeSequence, safeStep, n);
    dialValue = n;
    safeSequence = result.sequence;
    safeStep = result.step;
    renderSafe();
    const msg = $('safe-msg');
    if (result.wrong) {
      sound.error();
      msg.textContent = result.message;
      msg.className = 'panel-msg error';
      dialValue = 0;
      setTimeout(renderSafe, 500);
    } else if (result.done) {
      sound.open();
      msg.textContent = result.message;
      msg.className = 'panel-msg ok';
      renderInventory(); renderRoom();
      setTimeout(() => { closeOverlay('safe-overlay'); toast(result.message); }, 1700);
    } else {
      sound.click();
      msg.textContent = result.message;
      msg.className = 'panel-msg ok';
    }
  }
  $('safe-reset').addEventListener('click', () => {
    sound.click();
    safeSequence = []; safeStep = 0; dialValue = 0;
    $('safe-msg').textContent = '';
    renderSafe();
  });

  // ---------- bookshelf: the season books ----------
  function renderBookshelf() {
    const pressed = state.seasonProgress.map((s) => `${SEASON_GLYPHS[s]} ${s[0].toUpperCase()}${s.slice(1)}`);
    $('season-progress').textContent = `Pressed: ${pressed.length ? pressed.join('  →  ') : '—'}`;
    document.querySelectorAll('.season-book').forEach((b) => {
      b.classList.toggle('pressed', state.seasonProgress.includes(b.dataset.season));
    });
    $('bookshelf-compartment').hidden = !state.bookshelfOpen;
    if (state.bookshelfOpen) {
      $('bookshelf-sub').textContent = 'The journal was right. The compartment holds a winding key and another page.';
    } else if (state.inventory.includes('journal-page')) {
      $('bookshelf-sub').textContent = '“As the year turns, so turn the books.” — the journal page in your pocket.';
    }
  }
  document.querySelectorAll('.season-book').forEach((b) => {
    b.addEventListener('click', () => {
      const season = b.dataset.season;
      if (state.bookshelfOpen) return;
      const result = pressSeasonBook(state, season);
      const msg = $('bookshelf-msg');
      if (result.done) {
        sound.open();
        msg.textContent = result.message;
        msg.className = 'panel-msg ok';
        renderInventory(); renderRoom(); renderBookshelf();
        setTimeout(() => { closeOverlay('bookshelf-overlay'); toast(result.message); }, 2000);
      } else if (result.reset) {
        sound.error();
        msg.textContent = result.message;
        msg.className = 'panel-msg error';
        $('season-books').classList.add('shake');
        setTimeout(() => $('season-books').classList.remove('shake'), 350);
        renderBookshelf();
      } else {
        sound.click();
        msg.textContent = result.message;
        msg.className = 'panel-msg ok';
        renderBookshelf();
      }
    });
  });

  // ---------- master clock: gear, winding key, chimes ----------
  function renderClock() {
    $('gear-slot').classList.toggle('done', state.gearInstalled);
    $('gear-slot').querySelector('span:last-child').textContent = state.gearInstalled ? 'Gear fitted ✓' : 'Fit the gear';
    $('wind-btn').classList.toggle('done', state.clockWound);
    $('wind-btn').querySelector('span:last-child').textContent = state.clockWound ? 'Wound ✓' : 'Wind the key';
    const struck = state.chimeProgress.map((r) => CHIME_LABELS[r]);
    $('chime-progress').textContent = `Chime: ${struck.length ? struck.join('  →  ') : '—'}`;
    document.querySelectorAll('.chime-rod').forEach((b) => {
      b.classList.toggle('struck', state.chimeProgress.includes(b.dataset.rod));
    });
    $('clock-face-wrap').classList.toggle('awake', state.clockRestored);
    $('clock-sub').textContent = state.clockRestored
      ? 'It lives. The pendulum swings, the hands turn — time flows again.'
      : 'Stopped at 4:20. Its pendulum hangs still, and one gear is missing.';
  }
  function clockMessage(text, kind) {
    const msg = $('clock-msg');
    msg.textContent = text;
    msg.className = `panel-msg ${kind}`;
  }
  $('gear-slot').addEventListener('click', () => {
    const result = installGear(state);
    if (result.ok) { sound.thunk(); clockMessage(result.message, 'ok'); }
    else { sound.error(); clockMessage(result.message, 'error'); }
    renderInventory(); renderRoom(); renderClock();
  });
  $('wind-btn').addEventListener('click', () => {
    const result = windClock(state);
    if (result.ok) { sound.thunk(); clockMessage(result.message, 'ok'); }
    else { sound.error(); clockMessage(result.message, 'error'); }
    renderInventory(); renderRoom(); renderClock();
  });
  document.querySelectorAll('.chime-rod').forEach((b) => {
    b.addEventListener('click', () => {
      const rod = b.dataset.rod;
      const result = strikeChime(state, rod);
      if (result.already) {
        sound.chimeRod(rod);
        clockMessage(result.message, 'ok');
      } else if (result.reset) {
        sound.discord();
        clockMessage(result.message, 'error');
      } else if (result.restored) {
        sound.restore();
        clockMessage(result.message, 'ok');
        renderInventory(); renderRoom(); renderClock();
        setTimeout(() => {
          closeOverlay('clock-overlay');
          narrator.speak(RESTORE_NARRATION);
          toast('The master clock wakes. Pendulum swinging, hands turning — time flows again, the frost melts from the door, and the master\u2019s portrait warms, as if he is smiling.');
        }, 2100);
        return;
      } else if (result.done || result.progress.length > 0) {
        sound.chimeRod(rod);
        clockMessage(result.message, 'ok');
      } else {
        sound.error();
        clockMessage(result.message, 'error');
      }
      renderClock();
    });
  });

  // ---------- room hotspots ----------
  function onObject(object) {
    sound.click();
    sound.startAmbient();
    switch (object) {
      case 'rug': {
        const msg = searchRug(state);
        toast(msg);
        renderInventory(); renderRoom();
        break;
      }
      case 'painting': {
        lookAtPainting(state);
        $('painting-msg').innerHTML = state.clockRestored
          ? 'The painted clock still reads <strong>4:20</strong> \u2014 but the portrait has warmed, lamplight on the master\u2019s face, and he looks almost glad to see you.'
          : 'The painted clock reads <strong>4:20</strong> &mdash; the hour the master left, the night every clock in the house stopped.';
        narrator.speak(state.clockRestored
          ? 'The painted clock still reads 4:20 — but the portrait has warmed, lamplight on the master’s face, and he looks almost glad to see you.'
          : 'The painted clock reads 4:20 — the hour the master left, the night every clock in the house stopped.');
        openOverlay('painting-overlay');
        renderRoom();
        break;
      }
      case 'pocket-watch': {
        const msg = findPocketWatch(state);
        toast(msg);
        renderInventory(); renderRoom();
        break;
      }
      case 'drawer': {
        if (state.drawerOpen) { toast('The drawer stands open. The note, the gear and the journal page are yours.'); break; }
        keypadEntry = '';
        renderKeypad();
        openOverlay('keypad-overlay');
        break;
      }
      case 'bookshelf': {
        renderBookshelf();
        $('bookshelf-msg').textContent = '';
        $('bookshelf-msg').className = 'panel-msg';
        openOverlay('bookshelf-overlay');
        break;
      }
      case 'safe': {
        if (state.safeOpen) { toast('The safe stands open and empty.'); break; }
        safeSequence = []; safeStep = 0; dialValue = 0;
        $('safe-msg').textContent = '';
        renderSafe();
        openOverlay('safe-overlay');
        break;
      }
      case 'grandfather-clock': {
        renderClock();
        clockMessage(
          state.clockRestored
            ? 'It lives. The pendulum swings, the hands turn — time flows again.'
            : 'Three things will wake it: its gear, its winding key, and its own chime.',
          state.clockRestored ? 'ok' : '',
        );
        openOverlay('clock-overlay');
        break;
      }
      case 'door': {
        const result = tryDoor(state);
        toast(result.message);
        renderRoom();
        if (result.escaped) { sound.win(); showWin(); }
        break;
      }
      default:
        toast(lookAt(state, object));
    }
  }
  document.querySelectorAll('[data-object]').forEach((el) => {
    el.addEventListener('click', (e) => { e.stopPropagation(); onObject(el.dataset.object); });
  });
  $('desk').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onObject('desk'); }
  });

  // ---------- keyboard ----------
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeTopOverlay(); return; }
    if (!$('keypad-overlay').hidden && /^[0-9]$/.test(e.key)) {
      sound.click();
      keypadEntry = keypadDigit(keypadEntry, e.key);
      renderKeypad();
    } else if (!$('keypad-overlay').hidden && e.key === 'Enter') {
      submitKeypad();
    }
  });

  // ---------- hints ----------
  function checkHint() {
    $('hint-btn').hidden = !hintDue(state);
  }
  $('hint-btn').addEventListener('click', () => {
    sound.click();
    const hint = nextHint(state);
    state.hintsShown = Math.max(state.hintsShown, hint.index + 1);
    state.lastProgressAt = Date.now(); // asking for a hint resets the idle clock
    $('hint-btn').hidden = true;
    toast(`Hint: ${hint.text}`);
  });

  // ---------- win / restart ----------
  function showWin() {
    const trueEnding = state.pocketWatchFound;
    $('win-title').textContent = trueEnding ? 'The True Hour' : 'You escaped!';
    $('win-text').textContent = trueEnding
      ? 'The brass key turns. The door swings open onto a golden street — and behind you, the master clock ticks on, keeping time for a house that has waited years to hear it.'
      : 'The brass key turns. The door swings open onto the street — and behind you, the master clock ticks on, keeping time for a house that has waited years to hear it.';
    $('win-secret').hidden = !trueEnding;
    document.querySelector('.win-panel').classList.toggle('true-ending', trueEnding);
    $('win-stats').textContent =
      `Escaped in ${formatTime(elapsedSeconds(state))} · ${state.moves} moves · ${state.hintsShown} hint${state.hintsShown === 1 ? '' : 's'} used${trueEnding ? ' · true ending' : ''}.`;
    openOverlay('win-overlay');
    narrator.speak(trueEnding
      ? `${$('win-text').textContent} ${$('win-secret').textContent}`
      : $('win-text').textContent);
  }
  function restart() {
    window.location.href = window.location.pathname;
  }
  $('restart-btn').addEventListener('click', () => { sound.click(); restart(); });
  $('play-again-btn').addEventListener('click', () => { sound.click(); restart(); });

  // ---------- clocks ----------
  setInterval(renderTopbar, 1000);
  hintTimer = setInterval(checkHint, 5000);

  // ---------- boot ----------
  renderInventory();
  renderTopbar();
  renderRoom();
  renderBookshelf();
  renderClock();
  openOverlay('intro-overlay');
  applyShotParam({
    state, sound, openOverlay, closeOverlay, renderInventory, renderRoom,
    renderTopbar, renderBookshelf, renderClock, renderKeypad, renderSafe, showWin, toast,
  });
  return { state, toast, onObject, showWin };
}
