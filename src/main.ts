import './style.css';
import { ALPHABET, COLUMNS, NUMBERS, SYMBOLS, blankSign, centerLine, cleanText, decodeSign, encodeSign, moveLetter, placeLetter, type BoardPosition, type SignState } from './model.ts';
import { createImage, renderMarquee, SCENE } from './marquee.ts';
import { startBulbEffects } from './bulbs.ts';
import { examples } from './examples.ts';
import { createBulbSound } from './sound.ts';

const icons: Record<string, string> = {
  download: '<path d="M12 3v12m-5-5 5 5 5-5M5 16v4h14v-4"/>',
  share: '<path d="M12 16V3m-5 5 5-5 5 5M5 12v8h14v-8"/>',
  tray: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16M18 8h.01M18 12h.01M18 16h.01"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  bulb: '<path d="M9 18h6m-5 3h4M8 12a6 6 0 1 1 8 0c-1.5 1-1 3-1 3H9s.5-2-1-3Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/>',
  shuffle: '<path d="M3 6h3c4 0 8 12 12 12h3m-4-4 4 4-4 4M3 18h3c1.5 0 3-1.7 4.5-4M14 10c1.5-2.3 2.5-4 4-4h3m-4-4 4 4-4 4"/>',
  link: '<path d="m10 14 4-4m-5 7-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m0 9a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-2 2" transform="translate(1 0) scale(.9)"/>',
};
const icon = (name: string, className = '') => `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.spark}</svg>`;
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
};

let state: SignState = decodeSign(location.hash) || blankSign();
let activeRow = 0;
let panelOpen = !window.matchMedia('(max-width: 760px)').matches;
let selectedLetter: string | null = null;
const history: SignState[] = [];
let toastTimer: ReturnType<typeof setTimeout>;
let imageUrl: string | null = null;
let exportBusy = false;
let bulbEffects: ReturnType<typeof startBulbEffects> | undefined;
let cancelLetterDrag: (() => void) | null = null;

$('#app').innerHTML = `
  <header class="header">
    <div class="brand"><a class="brand-mark" href="/" aria-label="Movie Marquee home"><img src="/favicon.svg" width="43" height="43" alt="" /></a><div><h1>Movie Marquee</h1><a class="attribution" href="https://www.trovster.com" target="_blank" rel="noopener noreferrer">A little thing by <span>trovster</span></a></div></div>
    <div class="header-actions"><button class="button" id="share">${icon('share')}<span>Share</span></button><button class="button primary" id="download">${icon('download')}<span>Download<span class="desktop-word"> image</span></span></button><span class="header-divider"></span><button class="button tray-toggle" id="tray-toggle" aria-label="Toggle letter tray" title="Letter tray" aria-expanded="true" aria-controls="letter-panel">${icon('tray')}</button></div>
  </header>
  <main class="workspace" id="workspace">
    <aside class="letter-panel" id="letter-panel" aria-label="Letter tray">
      <div class="panel-content"><div class="panel-inner">
      <div class="line-fields">${[0,1,2].map((row) => `<label class="line-label" for="line-${row}"><span>Line ${row + 1}<span class="line-count" id="count-${row}">0 / ${COLUMNS}</span></span><input id="line-${row}" class="line-field" data-row="${row}" placeholder="Your words here…" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="${COLUMNS}" /></label>`).join('')}</div>
      <div class="letters-section"><div class="letter-tabs" role="tablist" aria-label="Letter collection"><button role="tab" id="tab-letters" aria-controls="letter-grid" aria-selected="true" data-set="letters">A–Z</button><button role="tab" id="tab-numbers" aria-controls="letter-grid" aria-selected="false" tabindex="-1" data-set="numbers">0–9</button><button role="tab" id="tab-symbols" aria-controls="letter-grid" aria-selected="false" tabindex="-1" data-set="symbols">& ! ?</button></div><div id="letter-grid" class="letter-grid" role="tabpanel" aria-labelledby="tab-letters"></div><p class="selected-hint" id="selected-hint" role="status" hidden></p></div>
      <button class="example-button" id="example" ${examples.length ? '' : 'hidden'}>${icon('shuffle')} Random message</button>
      </div></div>
    </aside>
    <section class="studio" aria-label="Marquee editor">
      <div class="scene-wrap">
        <div class="scene" id="scene"><div id="artwork"></div><div class="board-inputs" id="board-inputs">${[0,1,2].map((row) => `<input class="board-input" id="board-line-${row}" data-row="${row}" aria-label="Marquee line ${row + 1}" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="${COLUMNS}" />`).join('')}</div><div class="drop-target" id="drop-target" hidden></div></div>
      </div>
      <div class="stage-controls"><div class="lighting-controls"><button class="lighting-control" id="lights" role="switch" aria-checked="true">${icon('bulb')}<span>Bulbs</span><span class="switch" aria-hidden="true"></span></button><span class="control-divider"></span><button class="lighting-control" id="backlit" role="switch" aria-checked="true">${icon('sun')}<span>Backlight</span><span class="switch" aria-hidden="true"></span></button></div></div>
    </section>
  </main>
  <div class="toast" id="toast" role="status" hidden></div>
  <dialog id="share-dialog" class="share-dialog" aria-labelledby="share-title"><div class="dialog-heading"><h2 id="share-title">Share your marquee</h2><button class="icon-button" id="close-share" aria-label="Close sharing options">${icon('close')}</button></div><img id="share-preview" alt="Preview of your cinema marquee"/><div class="share-actions"><button class="button primary" id="copy-link">${icon('link')}Copy sign link</button><button class="button" id="share-image">${icon('share')}Share image</button><button class="button" id="dialog-download">${icon('download')}Save image</button></div><p id="share-status" class="share-status" role="status"></p><label class="share-link-label" for="share-url">Link to this exact sign</label><input id="share-url" class="share-url" readonly /></dialog>
`;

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
  $('#workspace').classList.toggle('panel-closed', !open);
  $('#letter-panel').inert = !open;
  $('#letter-panel').setAttribute('aria-hidden', String(!open));
  $('#tray-toggle').setAttribute('aria-expanded', String(open));
  if (!open && restoreFocus) $('#tray-toggle').focus();
}

$('.brand-mark').addEventListener('click', (event) => event.preventDefault());
$('#tray-toggle').addEventListener('click', () => setPanel(!panelOpen));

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
  $('#selected-hint').hidden = character === null;
  $('#selected-hint').textContent = character === null ? '' : `${character === ' ' ? 'Blank tile' : character} selected. Tap the board to place. Esc to cancel.`;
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
  notify(`${character === ' ' ? 'Blank tile' : character} placed on line ${position.row + 1}.`);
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
    tile.className = 'letter-tile';
    tile.textContent = character === ' ' ? '␣' : character;
    tile.dataset.character = character;
    tile.setAttribute('aria-label', character === ' ' ? 'Select blank tile to remove a letter' : `Select ${character}`);
    tile.setAttribute('aria-pressed', 'false');
    tile.addEventListener('click', () => {
      if (suppressTileClick) return;
      selectLetter(selectedLetter === character ? null : character);
    });
    tile.addEventListener('pointerdown', (event) => startLetterDrag(event, tile, character));
    grid.append(tile);
  }
}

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
    $('#share-image').hidden = !navigator.canShare?.({ files: [new File([sharedImage], 'movie-marquee.png', { type: 'image/png' })] });
    $<HTMLDialogElement>('#share-dialog').showModal();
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
$('#share-image').addEventListener('click', async () => {
  if (!sharedImage) return;
  try { await navigator.share({ title: 'Movie Marquee', files: [new File([sharedImage], 'movie-marquee.png', { type: 'image/png' })] }); }
  catch (error) { if (!(error instanceof Error && error.name === 'AbortError')) notify('Image sharing is unavailable. Save the image or copy the sign link.'); }
});
window.addEventListener('hashchange', () => { const shared = decodeSign(location.hash); if (shared) { saveHistory(); state = shared; update(); } });

renderTiles();
update();
setPanel(panelOpen, false);
const bulbSound = createBulbSound();
document.addEventListener('pointerdown', bulbSound.unlock, { once: true });
document.addEventListener('keydown', bulbSound.unlock, { once: true });
bulbEffects = startBulbEffects($('#artwork'), () => state.lights, () => state.offBulbs, (count) => {
  bulbSound.pop(count);
  if ((bulbEffects?.unlitBulbs().length ?? 0) >= 10) {
    state.lights = false;
    update();
  }
});
