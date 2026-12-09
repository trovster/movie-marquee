import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseBulbs, startBulbEffects } from '../src/bulbs.ts';
import { blankSign } from '../src/model.ts';
import { renderMarquee } from '../src/marquee.ts';
import { BULBS } from '../src/layout.ts';

function fixture(t, random = .1, onPop = () => {}) {
  const tasks = new Map();
  let nextId = 0;
  const listeners = new Map();
  const motion = { matches: false, addEventListener: (event, callback) => listeners.set(event, callback), removeEventListener: (event) => listeners.delete(event) };
  const page = { hidden: false, addEventListener: (event, callback) => listeners.set(event, callback), removeEventListener: (event) => listeners.delete(event) };
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'window', { value: { matchMedia: () => motion }, configurable: true });
  Object.defineProperty(globalThis, 'document', { value: page, configurable: true });
  t.mock.method(Math, 'random', () => random);
  t.mock.method(globalThis, 'setTimeout', (callback, delay) => { const id = ++nextId; tasks.set(id, { callback, delay }); return id; });
  t.mock.method(globalThis, 'clearTimeout', (id) => tasks.delete(id));
  let lamps = makeLamps();
  let enabled = true;
  let manualOff = [];
  const pops = [];
  const effects = startBulbEffects({ querySelectorAll: () => lamps }, () => enabled, () => manualOff, (count) => { pops.push(count); onPop(count); });
  t.after(() => {
    effects.dispose();
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else delete globalThis.document;
  });
  function makeLamps() {
    return Array.from({ length: BULBS.length }, (_, index) => {
      const classes = new Set();
      const attributes = new Map();
      const light = { setAttribute: (name, value) => attributes.set('light-' + name, value) };
      return { dataset: { bulb: String(index) }, classes, attributes, classList: { toggle: (name, on) => on ? classes.add(name) : classes.delete(name) }, setAttribute: (name, value) => attributes.set(name, value), querySelector: () => light };
    });
  }
  return {
    effects, tasks, page, motion, listeners, pops,
    manualOff: (indices) => { manualOff = indices; effects.refresh(); },
    lamps: () => lamps,
    replaceArtwork: () => { lamps = makeLamps(); effects.refresh(); },
    lightsOff: () => { enabled = false; effects.refresh(); },
    next: () => { const [id, task] = tasks.entries().next().value; tasks.delete(id); task.callback(); return task.delay; },
  };
}

test('random selection produces one or two distinct valid lamps', () => {
  assert.deepEqual(chooseBulbs(0), []);
  assert.deepEqual(chooseBulbs(1, () => .9), [0]);
  for (let sample = 0; sample < 100; sample++) {
    const result = chooseBulbs(113);
    assert.ok(result.length === 1 || result.length === 2);
    assert.equal(new Set(result).size, result.length);
    assert.ok(result.every((index) => Number.isInteger(index) && index >= 0 && index < 113));
  }
});

test('an occasional outage lasts several seconds, survives typing, and then recovers', (t) => {
  const f = fixture(t);
  assert.equal(f.effects.unlitBulbs().length, 0);
  const delay = f.next();
  assert.ok(delay >= 7000 && delay <= 18000);
  const out = f.effects.unlitBulbs();
  assert.equal(out.length, 1);
  assert.ok(f.lamps()[out[0]].classes.has('is-out'));
  assert.ok(f.lamps()[out[0]].classes.has('is-popping'));
  assert.deepEqual(f.pops, [1]);
  f.replaceArtwork();
  assert.ok(f.lamps()[out[0]].classes.has('is-out'));
  assert.equal(f.next(), 420);
  const duration = f.next();
  assert.ok(duration >= 6000 && duration <= 18000);
  assert.deepEqual(f.effects.unlitBulbs(), []);
  assert.equal(f.lamps().filter((lamp) => lamp.classes.has('is-out')).length, 0);
  assert.equal(f.lamps()[out[0]].attributes.get('light-opacity'), '1');
});

test('flicker affects at most two bulbs and returns to steady light', (t) => {
  const f = fixture(t, .8);
  f.next();
  assert.equal(f.lamps().filter((lamp) => lamp.classes.has('is-flickering')).length, 2);
  assert.deepEqual(f.effects.unlitBulbs(), []);
  assert.equal(f.next(), 1400);
  assert.equal(f.lamps().filter((lamp) => lamp.classes.has('is-flickering')).length, 0);
});

test('switching off the lights cancels effects and pending timers', (t) => {
  const f = fixture(t);
  f.next();
  f.lightsOff();
  assert.equal(f.tasks.size, 0);
  assert.deepEqual(f.effects.unlitBulbs(), []);
});

test('hidden pages and reduced-motion preferences suspend bulb effects', (t) => {
  const f = fixture(t);
  f.page.hidden = true;
  f.listeners.get('visibilitychange')();
  assert.equal(f.tasks.size, 0);
  f.page.hidden = false;
  f.listeners.get('visibilitychange')();
  assert.equal(f.tasks.size, 1);
  f.motion.matches = true;
  f.listeners.get('change')();
  assert.equal(f.tasks.size, 0);
});

test('export preserves the currently failed bulbs and has no removed slogan', () => {
  const svg = renderMarquee(blankSign(), [3, 19]);
  assert.equal((svg.match(/class="bulb-light" opacity="0"/g) || []).length, 2);
  assert.equal((svg.match(/data-bulb="/g) || []).length, BULBS.length);
  assert.doesNotMatch(svg, /A LITTLE MOVIE MAGIC/);
  assert.doesNotMatch(renderMarquee({ ...blankSign(), lights: false }), /class="bulb-light"/);
});

test('clicked bulbs pop once and remain out after edits, hidden pages, and light switches', (t) => {
  const f = fixture(t);
  f.manualOff([7]);
  f.effects.pop([7]);
  assert.deepEqual(f.effects.unlitBulbs(), [7]);
  assert.ok(f.lamps()[7].classes.has('is-popping'));
  assert.deepEqual(f.pops, [1]);
  f.replaceArtwork();
  assert.equal(f.lamps()[7].attributes.get('light-opacity'), '0');
  f.page.hidden = true;
  f.listeners.get('visibilitychange')();
  f.lightsOff();
  assert.deepEqual(f.effects.unlitBulbs(), [7]);
  assert.equal(f.tasks.size, 0);
  assert.equal(f.lamps()[7].classes.has('is-popping'), false);
});

test('an extinguished bulb is disabled until its lighting cycle resets', (t) => {
  const f = fixture(t);
  f.next();
  const [index] = f.effects.unlitBulbs();
  assert.equal(f.lamps()[index].attributes.get('aria-disabled'), 'true');
  assert.equal(f.lamps()[index].attributes.get('tabindex'), '-1');
  assert.equal(f.lamps()[index].attributes.get('aria-label'), `Bulb ${index + 1} is out`);
  f.effects.reset();
  assert.deepEqual(f.effects.unlitBulbs(), []);
  assert.equal(f.lamps()[index].attributes.get('light-opacity'), '1');
  assert.equal(f.lamps()[index].attributes.get('aria-pressed'), 'false');
  assert.equal(f.lamps()[index].attributes.get('aria-disabled'), 'false');
  assert.deepEqual(f.pops, [1]);
});

test('a circuit trip during a random pop cancels the outage without scheduling recovery', (t) => {
  const f = fixture(t, .1, () => f.lightsOff());
  f.next();
  assert.deepEqual(f.pops, [1]);
  assert.equal(f.tasks.size, 0);
  assert.deepEqual(f.effects.unlitBulbs(), []);
});
