// render.js — everything the player sees: the room, overlays, inventory, hints,
// sounds and the screenshot helper (?shot=room|keypad|safe|win).
// It owns the DOM; puzzles.js owns the rules; state.js owns the data.

import {
  elapsedSeconds, formatTime, hintDue, nextHint,
} from './state.js';
import {
  keypadDigit, lookAt, lookAtPainting, safeDialClick, searchRug, submitDrawerCode, tryDoor,
} from './puzzles.js';

const ITEM_LABELS = {
  'torn-note': 'Torn note',
  'safe-note': 'Safe-dial note',
  magnifier: 'Magnifying glass',
  'brass-key': 'Brass key',
};

const DIAL_NUMBERS = 20; // the safe dial is numbered 0–19
const DIRECTION_ARROW = { left: '⟲', right: '⟳' };

/** Tiny WebAudio blips — no audio files, no network. */
function makeSound() {
  let ctx = null;
  const ensure = () => {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  const tone = (freq, ms, type = 'sine', delay = 0) => {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + ms / 1000);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + ms / 1000 + 0.02);
  };
  return {
    click: () => tone(660, 70, 'sine'),
    open: () => { tone(523, 120); tone(784, 180, 'sine', 0.09); },
    error: () => tone(160, 220, 'square'),
    win: () => { tone(523, 150); tone(659, 150, 'sine', 0.12); tone(784, 320, 'sine', 0.24); },
  };
}

/** Wire the whole game up. `state` comes from state.js's newState(). */
export function initGame(state) {
  const sound = makeSound();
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
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 4200);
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
        if (id === 'torn-note') toast('“The painting remembers the hour the master left.”');
        else if (id === 'safe-note') toast('“12 left, 7 right, 3 left.”');
        else if (id === 'magnifier') toast('A fine brass magnifying glass. Handy for small print — like a painted clock.');
        else if (id === 'brass-key') toast('A heavy brass key. It looks like it fits the exit door.');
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
    $('door').classList.toggle('unlocked', state.inventory.includes('brass-key'));
  }

  // ---------- overlays ----------
  function openOverlay(id) {
    $(id).hidden = false;
  }
  function closeOverlay(id) {
    $(id).hidden = true;
  }
  document.querySelectorAll('.close-overlay').forEach((btn) => {
    btn.addEventListener('click', () => { sound.click(); closeOverlay(btn.dataset.close); });
  });
  document.querySelectorAll('.overlay').forEach((ov) => {
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.hidden = true; });
  });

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
  $('keypad-enter').addEventListener('click', () => {
    const result = submitDrawerCode(state, keypadEntry);
    if (result.ok) {
      sound.open();
      $('keypad-msg').textContent = result.message;
      $('keypad-msg').className = 'panel-msg ok';
      renderInventory(); renderRoom();
      keypadEntry = '';
      setTimeout(() => { closeOverlay('keypad-overlay'); renderKeypad(); toast(result.message); }, 1600);
    } else {
      sound.error();
      $('keypad-msg').textContent = result.message;
      $('keypad-msg').className = 'panel-msg error';
      $('keypad-display').classList.add('wrong');
      keypadEntry = '';
      setTimeout(renderKeypad, 900);
    }
  });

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
      setTimeout(() => { closeOverlay('safe-overlay'); toast(result.message); }, 1600);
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

  // ---------- room hotspots ----------
  function onObject(object) {
    sound.click();
    switch (object) {
      case 'rug': {
        const msg = searchRug(state);
        toast(msg);
        renderInventory(); renderRoom();
        break;
      }
      case 'painting': {
        lookAtPainting(state);
        openOverlay('painting-overlay');
        renderRoom();
        break;
      }
      case 'drawer': {
        if (state.drawerOpen) { toast('The drawer stands open. The note and the magnifying glass are yours.'); break; }
        keypadEntry = '';
        renderKeypad();
        openOverlay('keypad-overlay');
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
    $('win-stats').textContent =
      `Escaped in ${formatTime(elapsedSeconds(state))} · ${state.moves} moves · ${state.hintsShown} hint${state.hintsShown === 1 ? '' : 's'} used.`;
    openOverlay('win-overlay');
  }
  function restart() {
    window.location.href = window.location.pathname;
  }
  $('restart-btn').addEventListener('click', () => { sound.click(); restart(); });
  $('play-again-btn').addEventListener('click', () => { sound.click(); restart(); });

  // ---------- clocks ----------
  setInterval(renderTopbar, 1000);
  hintTimer = setInterval(checkHint, 5000);

  // ---------- screenshot helper: ?shot=room|keypad|safe|win ----------
  function applyShotParam() {
    const shot = new URLSearchParams(window.location.search).get('shot');
    if (!shot) return;
    if (shot === 'keypad') {
      keypadEntry = '';
      renderKeypad();
      openOverlay('keypad-overlay');
    } else if (shot === 'safe') {
      // put the game in the state it would be in when the safe is reached
      state.rugSearched = true; state.noteRead = true; state.paintingSeen = true;
      state.drawerOpen = true;
      state.inventory = ['torn-note', 'safe-note', 'magnifier'];
      renderInventory(); renderRoom();
      safeSequence = []; safeStep = 0; dialValue = 0;
      renderSafe();
      openOverlay('safe-overlay');
    } else if (shot === 'win') {
      state.rugSearched = true; state.noteRead = true; state.paintingSeen = true;
      state.drawerOpen = true; state.safeOpen = true; state.keyTaken = true;
      state.inventory = ['torn-note', 'safe-note', 'magnifier', 'brass-key'];
      state.escaped = true;
      state.startedAt = Date.now() - 214_000; // a believable 3:34 escape
      state.moves = 14;
      renderInventory(); renderRoom(); renderTopbar();
      showWin();
    }
    // 'room' (or anything else) is just the plain room.
  }

  renderInventory();
  renderTopbar();
  renderRoom();
  applyShotParam();
  return { state, toast, onObject, showWin };
}
