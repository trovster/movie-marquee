/** A short incandescent-bulb pop. Audio starts only after a user interaction. */
export function createBulbSound(enabled = () => true) {
  let context: AudioContext | undefined;
  let primed = false;

  function play(audio: AudioContext, count: number) {
    if (!enabled() || audio.state !== 'running') return;
    for (let index = 0; index < count; index++) {
      const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * .055), audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let sample = 0; sample < data.length; sample++) data[sample] = (Math.random() * 2 - 1) * (1 - sample / data.length) ** 3;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      const gain = audio.createGain();
      gain.gain.value = .1;
      source.connect(gain).connect(audio.destination);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start(audio.currentTime + index * .055);
    }
  }

  return {
    unlock: () => {
      if (!enabled() || !window.AudioContext) return;
      try {
        if (!context || context.state === 'closed') {
          context = new window.AudioContext();
          primed = false;
        }
        if (!primed || context.state !== 'running') {
          // Start a silent sample inside the gesture to unlock audio output on iOS.
          const source = context.createBufferSource();
          source.buffer = context.createBuffer(1, 1, context.sampleRate);
          source.connect(context.destination);
          source.onended = () => source.disconnect();
          source.start();
          primed = true;
        }
        if (context.state !== 'running') void context.resume().catch(() => {});
      } catch { /* Keep the visual effect when browser audio is unavailable. */ }
    },
    pop: (count: number) => {
      if (!enabled() || !context || context.state === 'closed') return;
      const audio = context;
      if (audio.state === 'running') play(audio, count);
      else void audio.resume().then(() => play(audio, count)).catch(() => {});
    },
  };
}
