/** Select one or two different bulbs; injected randomness keeps the behaviour testable. */
export function chooseBulbs(total: number, random = Math.random): number[] {
  if (total < 1) return [];
  const first = Math.floor(random() * total);
  if (total < 2 || random() < .65) return [first];
  const second = Math.floor(random() * (total - 1));
  return [first, second >= first ? second + 1 : second];
}

/** Change only the individual lamps, preserving the board and current text selection. */
export function startBulbEffects(artwork: HTMLElement, enabled: () => boolean, manualOff: () => readonly number[] = () => [], onPop: (count: number) => void = () => {}) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer: ReturnType<typeof setTimeout> | undefined;
  let out: number[] = [];
  let flickering: number[] = [];
  let disposed = false;
  const popping = new Map<number, ReturnType<typeof setTimeout>>();
  const unlitBulbs = () => [...new Set([...manualOff(), ...out])];

  const canAnimate = () => !disposed && enabled() && !document.hidden && !motion.matches;
  const apply = () => {
    artwork.querySelectorAll<SVGGElement>('[data-bulb]').forEach((bulb) => {
      const index = Number(bulb.dataset.bulb);
      const isOut = unlitBulbs().includes(index);
      bulb.classList.toggle('is-out', isOut);
      bulb.classList.toggle('is-flickering', flickering.includes(index));
      bulb.classList.toggle('is-popping', popping.has(index));
      bulb.querySelector<SVGGElement>('.bulb-light')?.setAttribute('opacity', String(isOut ? 0 : 1));
      bulb.setAttribute('aria-pressed', String(isOut));
      bulb.setAttribute('aria-label', isOut ? `Bulb ${index + 1} is out` : `Break bulb ${index + 1}`);
      bulb.setAttribute('aria-disabled', String(isOut || !enabled()));
      bulb.setAttribute('tabindex', isOut || !enabled() ? '-1' : '0');
    });
  };
  const reset = () => {
    clearTimeout(timer);
    timer = undefined;
    out = [];
    flickering = [];
    popping.forEach(clearTimeout);
    popping.clear();
    apply();
  };
  const pop = (indices: readonly number[]) => {
    if (!enabled() || !indices.length) return;
    if (!motion.matches) {
      for (const index of indices) {
        clearTimeout(popping.get(index));
        popping.set(index, setTimeout(() => { popping.delete(index); apply(); }, 420));
      }
    }
    apply();
    onPop(indices.length);
  };
  const schedule = () => {
    timer = setTimeout(() => {
      if (!canAnimate()) { reset(); return; }
      const available = Array.from(artwork.querySelectorAll<SVGGElement>('[data-bulb]'))
        .map((bulb) => Number(bulb.dataset.bulb)).filter((index) => !manualOff().includes(index));
      const bulbs = chooseBulbs(available.length).map((index) => available[index]);
      const outage = Math.random() < .35;
      out = outage ? bulbs : [];
      flickering = outage ? [] : bulbs;
      apply();
      if (outage) pop(out);
      if (!canAnimate()) { reset(); return; }
      timer = setTimeout(() => {
        out = [];
        flickering = [];
        apply();
        timer = undefined;
        if (canAnimate()) schedule();
      }, outage ? 6000 + Math.random() * 12000 : 1400);
    }, 7000 + Math.random() * 11000);
  };
  const refresh = () => {
    if (!canAnimate()) { reset(); return; }
    apply();
    if (timer === undefined) schedule();
  };
  document.addEventListener('visibilitychange', refresh);
  motion.addEventListener('change', refresh);
  refresh();

  return {
    refresh,
    reset,
    unlitBulbs,
    pop,
    dispose: () => {
      disposed = true;
      reset();
      document.removeEventListener('visibilitychange', refresh);
      motion.removeEventListener('change', refresh);
    },
  };
}
