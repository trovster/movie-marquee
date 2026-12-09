/** A short incandescent-bulb pop. Audio starts only after a user interaction. */
export function createBulbSound() {
  let context: AudioContext | undefined;
  return {
    unlock: () => {
      if (!window.AudioContext) return;
      try {
        context ??= new window.AudioContext();
        if (context.state === 'suspended') void context.resume().catch(() => {});
      } catch { /* Keep the visual effect when browser audio is unavailable. */ }
    },
    pop: (count: number) => {
      if (!context || context.state !== 'running') return;
      for (let index = 0; index < count; index++) {
        const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * .055), context.sampleRate);
        const data = buffer.getChannelData(0);
        for (let sample = 0; sample < data.length; sample++) data[sample] = (Math.random() * 2 - 1) * (1 - sample / data.length) ** 3;
        const source = context.createBufferSource();
        source.buffer = buffer;
        const gain = context.createGain();
        gain.gain.value = .1;
        source.connect(gain).connect(context.destination);
        source.start(context.currentTime + index * .055);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
      }
    },
  };
}
