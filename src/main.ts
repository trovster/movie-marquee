import { ALPHABET, COLUMNS, NUMBERS, SYMBOLS, blankSign, centerLine, cleanText, decodeSign, encodeSign, moveLetter, placeLetter, type BoardPosition, type SignState } from './model.ts';
import { createImage, renderMarquee, SCENE } from './marquee.ts';
import { startBulbEffects } from './bulbs.ts';
import { examples } from './examples.ts';
import { createBulbSound } from './sound.ts';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
};

let state: SignState = decodeSign(location.hash) || {
  ...blankSign(),
  // Preserve anything typed before the enhancement loaded.
  lines: Array.from(document.querySelectorAll<HTMLInputElement>('.board-input'), (input) => centerLine(input.value)),
};
let activeRow = 0;
const mobileViewport = window.matchMedia('(max-width: 760px)');
let panelOpen = !mobileViewport.matches;
let selectedLetter: string | null = null;
const history: SignState[] = [];
let toastTimer: ReturnType<typeof setTimeout>;
let imageUrl: string | null = null;
let exportBusy = false;
let soundEnabled = true;
let bulbEffects: ReturnType<typeof startBulbEffects> | undefined;
let cancelLetterDrag: (() => void) | null = null;

function notify(message: string) {
  if ($<HTMLDialogElement>('#share-dialog').open) {
    $('#share-status').textContent = message;
    return;
  }
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4500);
}

function saveHistory() {
  history.push(structuredClone(state));
  if (history.length > 60) history.shift();
}

function update(syncInputs = true) {
  const unlitBulbs = bulbEffects?.unlitBulbs() ?? state.offBulbs;
  if (unlitBulbs.length >= 10) state.lights = false;
  $('#artwork').innerHTML = renderMarquee(state, unlitBulbs, { background: false, interactive: true });
  bulbEffects?.refresh();
  $('#lights').setAttribute('aria-checked', String(state.lights));
  $('#backlit').setAttribute('aria-checked', String(state.backlit));
  state.lines.forEach((line, row) => {
    const text = line.trim();
    for (const selector of [`#line-${row}`, `#board-line-${row}`]) {
      const input = $<HTMLInputElement>(selector);
      if (syncInputs || document.activeElement !== input) input.value = text;
    }
    $(`#count-${row}`).textContent = `${text.length} / ${COLUMNS}`;
  });
}

function setPanel(open: boolean, restoreFocus = true) {
  panelOpen = open;
  $('#workspace').classList.toggle('panel-open', open);
  $('#workspace').classList.toggle('panel-closed', !open);
  $('#letter-panel').inert = !open;
  $('#letter-panel').setAttribute('aria-hidden', String(!open));
  $('#tray-toggle').setAttribute('aria-expanded', String(open));
  if (!open && restoreFocus) $('#tray-toggle').focus();
}

$('.brand-mark').addEventListener('click', (event) => event.preventDefault());
$('#tray-toggle').addEventListener('click', () => setPanel(!panelOpen));
mobileViewport.addEventListener('change', (event) => setPanel(!event.matches, false));

function breakBulb(index: number) {
  if (!state.lights || !Number.isInteger(index)) return;
  if (bulbEffects?.unlitBulbs().includes(index)) return;
  saveHistory();
  state.offBulbs = [...state.offBulbs, index];
  bulbEffects?.pop([index]);
  bulbEffects?.refresh();
}
$('#artwork').addEventListener('click', (event) => {
  const bulb = (event.target as Element).closest<SVGGElement>('[data-bulb]');
  if (bulb) breakBulb(Number(bulb.dataset.bulb));
});
$('#artwork').addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const bulb = (event.target as Element).closest<SVGGElement>('[data-bulb]');
  if (bulb) { event.preventDefault(); breakBulb(Number(bulb.dataset.bulb)); }
});

document.querySelectorAll<HTMLInputElement>('.line-field, .board-input').forEach((input) => {
  const row = Number(input.dataset.row);
  input.addEventListener('focus', () => { activeRow = row; });
  input.addEventListener('input', (event) => {
    if ((event as InputEvent).isComposing) return;
    const cleaned = cleanText(input.value);
    if (cleaned !== input.value) {
      const caret = input.selectionStart;
      input.value = cleaned;
      if (caret !== null) input.setSelectionRange(caret, caret);
    }
    const next = centerLine(cleaned);
    if (next === state.lines[row]) return;
    saveHistory();
    state.lines[row] = next;
    update(false);
  });
  input.addEventListener('compositionend', () => input.dispatchEvent(new Event('input')));
  input.addEventListener('keydown', (event) => {
    if (!selectedLetter && (event.key === 'Enter' || (event.key === 'ArrowDown' && input.classList.contains('board-input')))) {
      event.preventDefault();
      $<HTMLInputElement>(`#${input.classList.contains('board-input') ? 'board-line' : 'line'}-${(row + 1) % 3}`).focus();
    }
    if (event.key === 'Escape') input.blur();
  });
});

for (const [id, property] of [['lights', 'lights'], ['backlit', 'backlit']] as const) {
  $(`#${id}`).addEventListener('click', () => {
    saveHistory();
    if (property === 'lights' && !state.lights) {
      state.offBulbs = [];
      bulbEffects?.reset();
    }
    state[property] = !state[property];
    update();
  });
}

$('#sound').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  $('#sound').setAttribute('aria-checked', String(soundEnabled));
  $('#sound').title = soundEnabled ? 'Turn sound off' : 'Turn sound on';
  if (soundEnabled) bulbSound.unlock();
});

$('#clear-text').addEventListener('click', () => {
  selectLetter(null);
  if (!state.lines.some((line) => line.trim())) return;
  saveHistory();
  state.lines = blankSign().lines;
  update();
});

function undo() {
  const previous = history.pop();
  if (previous) { state = previous; update(); }
}
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && !(event.target instanceof HTMLInputElement)) { event.preventDefault(); undo(); }
  if (event.key === 'Escape' && selectedLetter) selectLetter(null);
  if (event.key === 'Escape') cancelLetterDrag?.();
});

function selectLetter(character: string | null) {
  selectedLetter = character;
  document.querySelectorAll<HTMLButtonElement>('.letter-tile').forEach((tile) => tile.setAttribute('aria-pressed', String(tile.dataset.character === character)));
  $('#scene').classList.toggle('placing-letter', character !== null);
  if (character === null) showDrop(null);
}

function boardPosition(clientX: number, clientY: number): BoardPosition | null {
  const box = $('#scene').getBoundingClientRect();
  const x = (clientX - box.left) / box.width * SCENE.width;
  const y = (clientY - box.top) / box.height * SCENE.height;
  if (x < SCENE.x || x >= SCENE.x + SCENE.widthBoard || y < SCENE.y || y >= SCENE.y + SCENE.rowHeight * 3) return null;
  return { column: Math.floor((x - SCENE.x) / (SCENE.widthBoard / COLUMNS)), row: Math.floor((y - SCENE.y) / SCENE.rowHeight) };
}

function showDrop(position: BoardPosition | null) {
  const target = $('#drop-target');
  target.hidden = !position;
  if (!position) return;
  target.style.left = `${(SCENE.x + position.column * SCENE.widthBoard / COLUMNS) / SCENE.width * 100}%`;
  target.style.top = `${(SCENE.y + position.row * SCENE.rowHeight) / SCENE.height * 100}%`;
  target.style.width = `${SCENE.widthBoard / COLUMNS / SCENE.width * 100}%`;
  target.style.height = `${SCENE.rowHeight / SCENE.height * 100}%`;
}

function dropLetter(position: BoardPosition, character: string) {
  saveHistory();
  state = placeLetter(state, position.row, position.column, character);
  activeRow = position.row;
  update();
}

$('#board-inputs').addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || event.isPrimary === false) return;
  const position = boardPosition(event.clientX, event.clientY);
  if (!position) return;
  if (selectedLetter !== null) {
    event.preventDefault(); dropLetter(position, selectedLetter); selectLetter(null);
  } else {
    const character = state.lines[position.row][position.column];
    if (character === ' ') return;
    event.preventDefault();
    startLetterDrag(event, $('#board-inputs'), character, position);
  }
});
$('#scene').addEventListener('pointermove', (event) => {
  const position = boardPosition(event.clientX, event.clientY);
  $('#board-inputs').classList.toggle('over-letter', selectedLetter === null && position !== null && state.lines[position.row][position.column] !== ' ');
  if (selectedLetter !== null) showDrop(position);
});
$('#scene').addEventListener('pointerleave', () => { showDrop(null); $('#board-inputs').classList.remove('over-letter'); });
$('#board-inputs').addEventListener('keydown', (event) => {
  if (selectedLetter && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    const line = state.lines[activeRow];
    const lastCharacter = line.trimEnd().length;
    dropLetter({ row: activeRow, column: lastCharacter < COLUMNS ? Math.max(lastCharacter, Math.floor(COLUMNS / 2)) : COLUMNS - 1 }, selectedLetter);
    selectLetter(null);
  }
});

let suppressTileClick = false;
function startLetterDrag(event: PointerEvent, owner: HTMLElement, character: string, source?: BoardPosition) {
  if (event.button !== 0 || event.isPrimary === false) return;
  cancelLetterDrag?.();
  const startX = event.clientX, startY = event.clientY;
  let ghost: HTMLElement | null = null;
  const sourceLetter = source ? document.querySelector<SVGGElement>(`[data-letter-row="${source.row}"][data-letter-column="${source.column}"]`) : null;
  suppressTileClick = false;
  owner.setPointerCapture(event.pointerId);

  const move = (moveEvent: PointerEvent) => {
    if (moveEvent.pointerId !== event.pointerId) return;
    if (!ghost && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > 7) {
      ghost = document.createElement('div');
      ghost.className = 'letter-tile drag-ghost'; ghost.textContent = character; ghost.setAttribute('aria-hidden', 'true'); document.body.append(ghost);
      sourceLetter?.classList.add('is-moving');
      document.body.classList.add('dragging'); suppressTileClick = true;
      if (source && document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    }
    if (ghost) {
      moveEvent.preventDefault();
      ghost.style.left = `${moveEvent.clientX}px`; ghost.style.top = `${moveEvent.clientY}px`;
      showDrop(boardPosition(moveEvent.clientX, moveEvent.clientY));
    }
  };
  const finish = (finishEvent?: PointerEvent) => {
    if (finishEvent && finishEvent.pointerId !== event.pointerId) return;
    owner.removeEventListener('pointermove', move); owner.removeEventListener('pointerup', finish); owner.removeEventListener('pointercancel', finish); owner.removeEventListener('lostpointercapture', finish);
    cancelLetterDrag = null;
    if (owner.hasPointerCapture(event.pointerId)) owner.releasePointerCapture(event.pointerId);
    const position = finishEvent?.type === 'pointerup' ? boardPosition(finishEvent.clientX, finishEvent.clientY) : null;
    if (ghost && position) {
      if (source) {
        const next = moveLetter(state, source, position);
        if (next !== state) { saveHistory(); state = next; activeRow = position.row; update(); }
      } else dropLetter(position, character);
      selectLetter(null);
    } else if (!ghost && source && finishEvent?.type === 'pointerup') {
      const input = $<HTMLInputElement>(`#board-line-${source.row}`);
      const line = state.lines[source.row];
      const caret = Math.max(0, Math.min(input.value.length, source.column - (line.length - line.trimStart().length)));
      input.focus(); input.setSelectionRange(caret, caret);
    }
    sourceLetter?.classList.remove('is-moving');
    ghost?.remove(); showDrop(null); document.body.classList.remove('dragging');
    setTimeout(() => { suppressTileClick = false; }, 0);
  };
  cancelLetterDrag = () => finish();
  owner.addEventListener('pointermove', move); owner.addEventListener('pointerup', finish); owner.addEventListener('pointercancel', finish); owner.addEventListener('lostpointercapture', finish);
}

function renderTiles(set = 'letters') {
  selectLetter(null);
  const characters = set === 'numbers' ? NUMBERS : set === 'symbols' ? SYMBOLS : ALPHABET;
  const grid = $('#letter-grid');
  grid.replaceChildren();
  grid.setAttribute('aria-labelledby', `tab-${set}`);
  for (const character of characters + ' ') {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'letter-tile';
    tile.textContent = character === ' ' ? '␣' : character;
    tile.dataset.character = character;
    tile.setAttribute('aria-label', character === ' ' ? 'Select blank tile to remove a letter' : `Select ${character}`);
    tile.setAttribute('aria-pressed', 'false');
    grid.append(tile);
  }
}

$('#letter-grid').addEventListener('click', (event) => {
  if (suppressTileClick) return;
  const tile = (event.target as Element).closest<HTMLButtonElement>('.letter-tile');
  const character = tile?.dataset.character;
  if (character !== undefined) selectLetter(selectedLetter === character ? null : character);
});
$('#letter-grid').addEventListener('pointerdown', (event) => {
  const tile = (event.target as Element).closest<HTMLButtonElement>('.letter-tile');
  if (tile?.dataset.character !== undefined) startLetterDrag(event, tile, tile.dataset.character);
});

const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.letter-tabs button'));
function activateTab(tab: HTMLButtonElement) {
  tabs.forEach((candidate) => { candidate.setAttribute('aria-selected', String(candidate === tab)); candidate.tabIndex = candidate === tab ? 0 : -1; });
  renderTiles(tab.dataset.set);
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activateTab(tab));
  tab.addEventListener('keydown', (event) => {
    let next: HTMLButtonElement | undefined;
    if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
    if (event.key === 'ArrowLeft') next = tabs[(index + tabs.length - 1) % tabs.length];
    if (event.key === 'Home') next = tabs[0];
    if (event.key === 'End') next = tabs[tabs.length - 1];
    if (next) { event.preventDefault(); activateTab(next); next.focus(); }
  });
});

let remainingExamples: number[] = [];
let lastExample = -1;
$('#example').addEventListener('click', () => {
  if (!examples.length) return;
  if (!remainingExamples.length) remainingExamples = examples.map((_, index) => index);
  const differentExamples = remainingExamples.filter((index) => index !== lastExample);
  const choices = differentExamples.length ? differentExamples : remainingExamples;
  const selected = choices[Math.floor(Math.random() * choices.length)];
  remainingExamples.splice(remainingExamples.indexOf(selected), 1);
  lastExample = selected;
  saveHistory();
  state.lines = examples[selected].map(centerLine);
  update();
});

function downloadBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'movie-marquee.png'; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
async function download() {
  if (exportBusy) return;
  exportBusy = true;
  $<HTMLButtonElement>('#download').disabled = true;
  try { downloadBlob(await createImage(state, bulbEffects?.unlitBulbs())); }
  catch (error) { notify(error instanceof Error ? error.message : 'Could not create the image. Please try again.'); }
  finally { exportBusy = false; $<HTMLButtonElement>('#download').disabled = false; }
}
$('#download').addEventListener('click', download);
$('#dialog-download').addEventListener('click', download);

let sharedImage: Blob | null = null;
async function openShare() {
  if (exportBusy) return;
  exportBusy = true;
  $<HTMLButtonElement>('#share').disabled = true;
  try {
    sharedImage = await createImage(state, bulbEffects?.unlitBulbs());
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = URL.createObjectURL(sharedImage);
    $<HTMLImageElement>('#share-preview').src = imageUrl;
    const url = new URL(location.href); url.hash = encodeSign(state);
    $<HTMLInputElement>('#share-url').value = url.href;
    $('#share-status').textContent = '';
    $('#copy-image').hidden = !navigator.clipboard?.write || typeof ClipboardItem === 'undefined';
    $('#share-image').hidden = !navigator.canShare?.({ files: [new File([sharedImage], 'movie-marquee.png', { type: 'image/png' })] });
    $<HTMLDialogElement>('#share-dialog').showModal();
    $<HTMLDialogElement>('#share-dialog').focus(); // the dialog, not its close button
  } catch { notify('Could not prepare your image. Please try again.'); }
  finally { exportBusy = false; $<HTMLButtonElement>('#share').disabled = false; }
}
$('#share').addEventListener('click', openShare);
$('#close-share').addEventListener('click', () => $<HTMLDialogElement>('#share-dialog').close());
$('#share-dialog').addEventListener('click', (event) => {
  const dialog = $<HTMLDialogElement>('#share-dialog');
  const box = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
});
$('#share-url').addEventListener('click', () => $<HTMLInputElement>('#share-url').select());
$('#copy-link').addEventListener('click', async () => {
  const input = $<HTMLInputElement>('#share-url');
  try { await navigator.clipboard.writeText(input.value); }
  catch { input.focus(); input.select(); notify('Select and copy the link below to share your sign.'); }
});
$('#copy-image').addEventListener('click', async () => {
  if (!sharedImage) return;
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': sharedImage })]);
    notify('Image copied to clipboard.');
  } catch { notify('Could not copy the image. Save the image instead.'); }
});
$('#share-image').addEventListener('click', async () => {
  if (!sharedImage) return;
  try { await navigator.share({ title: 'Movie Marquee', files: [new File([sharedImage], 'movie-marquee.png', { type: 'image/png' })] }); }
  catch (error) { if (!(error instanceof Error && error.name === 'AbortError')) notify('Image sharing is unavailable. Save the image or copy the sign link.'); }
});
window.addEventListener('hashchange', () => { const shared = decodeSign(location.hash); if (shared) { saveHistory(); state = shared; update(); } });

update();
setPanel(panelOpen, false);
const bulbSound = createBulbSound(() => soundEnabled);
// Touch activation happens on release; keep retrying after blocked gestures or interruptions.
for (const event of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  document.addEventListener(event, bulbSound.unlock, { capture: true, passive: true });
}
bulbEffects = startBulbEffects($('#artwork'), () => state.lights, () => state.offBulbs, (count) => {
  if (soundEnabled) bulbSound.pop(count);
  if ((bulbEffects?.unlitBulbs().length ?? 0) >= 10) {
    state.lights = false;
    update();
  }
});

// Switch from native text to SVG letters only after the enhancements are ready.
$('#board-inputs').classList.add('is-enhanced');
document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('#app button:disabled, #app input:disabled').forEach((control) => { control.disabled = false; });
$('#javascript-notice').hidden = true;
$('#example').hidden = !examples.length;
// The web-app loading screen (CSS, standalone only) lifts once the editor is ready.
document.documentElement.dataset.loaded = 'true';
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');
