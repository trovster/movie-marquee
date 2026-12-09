import test from 'node:test';
import assert from 'node:assert/strict';
import { blankSign, centerLine, cleanText, moveLetter, placeLetter, encodeSign, decodeSign, COLUMNS } from '../src/model.ts';
import { renderMarquee } from '../src/marquee.ts';

test('a new sign starts with exactly three blank rows', () => {
  const state = blankSign();
  assert.equal(state.lines.length, 3);
  assert.ok(state.lines.every((line) => line === ' '.repeat(COLUMNS)));
});

test('typing normalises accents and case and limits the board width', () => {
  assert.equal(cleanText('Café & crème!'), 'CAFE & CREME!');
  assert.equal(cleanText('a'.repeat(50)).length, COLUMNS);
  assert.equal(cleanText('<script>🎬'), 'SCRIPT');
});

test('typed text is centred and internal spaces survive', () => {
  const result = centerLine('SEE YOU  TONIGHT');
  assert.equal(result.length, COLUMNS);
  assert.equal(result.trim(), 'SEE YOU  TONIGHT');
  assert.equal(result.indexOf('S'), Math.floor((COLUMNS - 15) / 2));
});

test('a dragged tile goes to the exact cell without changing other cells', () => {
  const original = blankSign();
  const placed = placeLetter(original, 2, 21, 'B');
  assert.equal(placed.lines[2][21], 'B');
  assert.equal(placed.lines[0], original.lines[0]);
  assert.equal(original.lines[2][21], ' ');
  const erased = placeLetter(placed, 2, 21, ' ');
  assert.deepEqual(erased, original);
});

test('out-of-range tile placement cannot change the sign', () => {
  const state = blankSign();
  for (const [row, column] of [[-1, 0], [3, 0], [0, -1], [0, 24], [0.5, 1]]) {
    assert.equal(placeLetter(state, row, column, 'A'), state);
  }
});

test('a placed letter can move to another line without leaving a copy behind', () => {
  const original = placeLetter(blankSign(), 0, 6, 'A');
  const moved = moveLetter(original, { row: 0, column: 6 }, { row: 2, column: 19 });
  assert.equal(moved.lines[0][6], ' ');
  assert.equal(moved.lines[2][19], 'A');
  assert.equal(original.lines[0][6], 'A');
  assert.equal(original.lines[2][19], ' ');
});

test('moving onto an occupied cell swaps the letters without losing either one', () => {
  const original = placeLetter(placeLetter(blankSign(), 1, 2, 'A'), 1, 9, 'B');
  const moved = moveLetter(original, { row: 1, column: 2 }, { row: 1, column: 9 });
  assert.equal(moved.lines[1][2], 'B');
  assert.equal(moved.lines[1][9], 'A');
  assert.deepEqual(moved.lines.map((line) => line.replaceAll(' ', '').split('').sort().join('')), original.lines.map((line) => line.replaceAll(' ', '').split('').sort().join('')));
});

test('empty sources, the same cell, and invalid move destinations leave the sign unchanged', () => {
  const original = placeLetter(blankSign(), 0, 6, 'A');
  assert.equal(moveLetter(original, { row: 0, column: 7 }, { row: 1, column: 6 }), original);
  assert.equal(moveLetter(original, { row: 0, column: 6 }, { row: 0, column: 6 }), original);
  for (const position of [{ row: -1, column: 6 }, { row: 3, column: 6 }, { row: 0, column: 24 }, { row: 0, column: .5 }]) {
    assert.equal(moveLetter(original, { row: 0, column: 6 }, position), original);
    assert.equal(moveLetter(original, position, { row: 0, column: 6 }), original);
  }
});

test('moved letter positions survive sharing and appear in the exported artwork', () => {
  const moved = moveLetter(placeLetter(blankSign(), 0, 6, 'A'), { row: 0, column: 6 }, { row: 2, column: 19 });
  assert.deepEqual(decodeSign(encodeSign(moved)), moved);
  const svg = renderMarquee(moved);
  assert.match(svg, /data-letter-row="2" data-letter-column="19"/);
  assert.doesNotMatch(svg, /data-letter-row="0" data-letter-column="6"/);
});

test('share links preserve sparse placements and both independent light settings', () => {
  let state = placeLetter(blankSign(), 1, 2, '&');
  state = placeLetter(state, 1, 20, 'Z');
  for (const lights of [false, true]) for (const backlit of [false, true]) {
    const sign = { ...state, lights, backlit };
    assert.deepEqual(decodeSign(encodeSign(sign)), sign);
  }
});

test('malformed, unsupported and oversized share payloads are ignored', () => {
  for (const hash of ['', '#sign=oops', '#sign=' + 'x'.repeat(2000), '#sign=' + btoa(JSON.stringify({ v: 99 })), '#sign=' + btoa(JSON.stringify({ v: 1, l: ['<'.repeat(24), ' '.repeat(24), ' '.repeat(24)], b: true, g: true }))]) {
    assert.equal(decodeSign(hash), null);
  }
});

test('artwork contains escaped characters and independent light states', () => {
  const sign = blankSign();
  sign.lines[0] = centerLine('YOU & ME');
  const lit = renderMarquee(sign);
  assert.match(lit, /&amp;/);
  assert.match(lit, /Bulbs on, backlight on/);
  assert.match(renderMarquee({ ...sign, lights: false, backlit: true }), /Bulbs off, backlight on/);
  assert.match(renderMarquee({ ...sign, lights: true, backlit: false }), /Bulbs on, backlight off/);
});

test('clicked bulbs survive link sharing and original links still load', () => {
  const sign = { ...blankSign(), offBulbs: [0, 5, 118] };
  assert.deepEqual(decodeSign(encodeSign(sign)), sign);
  const original = '#sign=' + btoa(JSON.stringify({ v: 1, l: sign.lines, b: true, g: true }));
  assert.deepEqual(decodeSign(original), blankSign());
  const invalid = '#sign=' + btoa(JSON.stringify({ v: 1, l: sign.lines, b: true, g: true, o: [-1, '2'] }));
  assert.equal(decodeSign(invalid), null);
});

test('screen artwork has no rectangular backdrop or title tooltip and uses a peacock crest', () => {
  const svg = renderMarquee(blankSign(), [], { background: false, interactive: true });
  assert.doesNotMatch(svg, /<title|Your cinema marquee|CINEMA|<path fill="url\(#room\)"/);
  assert.match(svg, /class="peacock-fan"/);
  assert.match(svg, /data-bulb="0" role="button" tabindex="0"/);
  assert.match(renderMarquee(blankSign()), /<path fill="url\(#room\)"/);
});
