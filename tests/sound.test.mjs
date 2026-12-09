import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { createBulbSound } from '../src/sound.ts';

function fixture(t, { state = 'suspended', resume = () => Promise.resolve() } = {}) {
  const contexts = [];
  let enabled = true;
  class AudioContext {
    state = state;
    sampleRate = 48000;
    currentTime = 1;
    destination = {};
    sources = [];
    resumes = 0;
    constructor() { contexts.push(this); }
    resume() {
      this.resumes++;
      return resume().then(() => { this.state = 'running'; });
    }
    createBuffer(channels, length) {
      return { length, getChannelData: () => new Float32Array(length) };
    }
    createBufferSource() {
      const source = { buffer: null, start: () => {}, connect: (node) => node, disconnect: () => {} };
      this.sources.push(source);
      return source;
    }
    createGain() { return { gain: { value: 0 }, connect: (node) => node, disconnect: () => {} }; }
  }
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { value: { AudioContext }, configurable: true });
  t.after(() => {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
  });
  return {
    sound: createBulbSound(() => enabled), contexts,
    mute: () => { enabled = false; },
    pops: () => contexts.flatMap((audio) => audio.sources.filter((source) => source.buffer.length > 1)),
  };
}

test('audio starts lazily and is primed silently during a gesture', async (t) => {
  const f = fixture(t);
  f.sound.pop(1);
  assert.equal(f.contexts.length, 0);
  f.sound.unlock();
  assert.equal(f.contexts.length, 1);
  assert.equal(f.contexts[0].sources[0].buffer.length, 1);
  assert.equal(f.pops().length, 0);
  await setImmediate();
  f.sound.pop(2);
  assert.equal(f.pops().length, 2);
  f.sound.unlock();
  assert.equal(f.contexts[0].sources.length, 3);
});

test('a blocked first gesture can be retried on touch release', async (t) => {
  let attempts = 0;
  const f = fixture(t, { resume: () => ++attempts === 1 ? Promise.reject(new Error('Not allowed')) : Promise.resolve() });
  f.sound.unlock();
  await setImmediate();
  assert.equal(f.contexts[0].state, 'suspended');
  f.sound.unlock();
  await setImmediate();
  f.sound.pop(1);
  assert.equal(f.contexts[0].state, 'running');
  assert.equal(f.contexts.length, 1);
  assert.equal(f.pops().length, 1);
});

test('the first bulb pop waits for audio activation to finish', async (t) => {
  const resumed = Promise.withResolvers();
  const f = fixture(t, { resume: () => resumed.promise });
  f.sound.unlock();
  f.sound.pop(1);
  assert.equal(f.pops().length, 0);
  resumed.resolve();
  await setImmediate();
  assert.equal(f.pops().length, 1);
});

test('an interrupted Safari context resumes before the next pop', async (t) => {
  const f = fixture(t, { state: 'running' });
  f.sound.unlock();
  f.contexts[0].state = 'interrupted';
  f.sound.pop(1);
  await setImmediate();
  assert.equal(f.contexts[0].resumes, 1);
  assert.equal(f.pops().length, 1);
});

test('muting also silences a pop waiting for activation', async (t) => {
  const resumed = Promise.withResolvers();
  const f = fixture(t, { resume: () => resumed.promise });
  f.sound.unlock();
  f.sound.pop(1);
  f.mute();
  resumed.resolve();
  await setImmediate();
  f.sound.pop(1);
  assert.equal(f.pops().length, 0);
});
