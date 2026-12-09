import { COLUMNS, type SignState } from './model.ts';

import { BULBS, FAN_ANGLES, SCENE } from './layout.ts';
export { SCENE } from './layout.ts';

const escapeXml = (value: string) => value.replace(/[<>&"']/g, (character) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[character]!));

export function renderMarquee(state: SignState, unlitBulbs: readonly number[] = state.offBulbs, options: { background?: boolean; interactive?: boolean } = {}): string {
  const bulbs: string[] = [];
  const bulb = (x: number, y: number, small = false) => {
    const radius = small ? 5.2 : 7.3;
    const index = bulbs.length;
    bulbs.push(`<g class="marquee-bulb" data-bulb="${index}" ${options.interactive ? `role="button" tabindex="${unlitBulbs.includes(index) || !state.lights ? -1 : 0}" aria-label="${unlitBulbs.includes(index) ? `Bulb ${index + 1} is out` : `Break bulb ${index + 1}`}" aria-pressed="${unlitBulbs.includes(index)}" aria-disabled="${unlitBulbs.includes(index) || !state.lights}"` : ''}><circle cx="${x}" cy="${y + 1}" r="${radius + 3}" fill="#3f2014" stroke="#bb9557" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="${radius}" fill="url(#unlitBulb)"/><circle cx="${x - 1.7}" cy="${y - 2}" r="${radius * .38}" fill="#c8b580" opacity=".85"/>${state.lights ? `<g class="bulb-light" opacity="${unlitBulbs.includes(index) ? 0 : 1}"><circle cx="${x}" cy="${y}" r="${radius + 4}" fill="#ffb63c" opacity=".55" filter="url(#bulbGlow)"/><circle cx="${x}" cy="${y}" r="${radius}" fill="url(#litBulb)"/><circle cx="${x - 1.7}" cy="${y - 2}" r="${radius * .38}" fill="#fff9d9" opacity=".85"/></g>` : ''}<g class="bulb-pop" opacity="0" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="${radius + 7}" fill="#fff4c1"/><path d="M${x - 24} ${y}h-9m66 0h-9M${x} ${y - 24}v-9m0 66v-9m-17-41-6-6m46 46-6-6m-34 0-6 6m46-46-6 6" stroke="#ffd383" stroke-width="2" stroke-linecap="round"/></g>${options.interactive ? `<circle class="bulb-hit" cx="${x}" cy="${y}" r="17" fill="transparent"/>` : ''}</g>`);
  };
  BULBS.forEach(({ x, y, small }) => bulb(x, y, small));
  const fan = FAN_ANGLES.map((angle) => `<g transform="translate(700 304) rotate(${angle})"><path d="M-10 0C-20-40-30-145-26-185C-23-223 23-223 26-185C30-145 20-40 10 0Z" fill="url(#enamel)" stroke="#422319" stroke-width="10"/><path d="M-10 0C-20-40-30-145-26-185C-23-223 23-223 26-185C30-145 20-40 10 0Z" fill="url(#enamel)" stroke="url(#brass)" stroke-width="3"/><path d="M-4-15C-10-60-19-152-17-181C-15-205 15-205 17-181C19-152 10-60 4-15" fill="none" stroke="#d79b52" stroke-width="1.5" opacity=".65"/></g>`).join('');

  const cellWidth = SCENE.widthBoard / COLUMNS;
  const letters = state.lines.flatMap((line, row) => Array.from(line).flatMap((character, column) => {
    if (character === ' ') return [];
    const x = SCENE.x + column * cellWidth;
    const y = SCENE.y + row * SCENE.rowHeight;
    const tilt = ((column * 7 + row * 3) % 5 - 2) * .24;
    return [`<g class="placed-letter" data-letter-row="${row}" data-letter-column="${column}" transform="rotate(${tilt} ${x + cellWidth / 2} ${y + 45})"><rect x="${x + 2}" y="${y + 5}" width="${cellWidth - 4}" height="80" rx="1.5" fill="#fffdf1" fill-opacity=".065" stroke="#4c442b" stroke-opacity=".065"/><text x="${x + cellWidth / 2}" y="${y + 68}" text-anchor="middle" font-family="Impact, Haettenschweiler, 'Arial Narrow', sans-serif" font-size="69" fill="#252823" stroke="#252823" stroke-width=".55">${escapeXml(character)}</text><path d="M${x + 8} ${y + 6}h${cellWidth - 16}" stroke="#fffef4" stroke-opacity=".35"/></g>`];
  })).join('');
  const grooves = Array.from({ length: COLUMNS - 1 }, (_, i) => `<path d="M${SCENE.x + (i + 1) * cellWidth} 354v270" stroke="#766e53" stroke-opacity=".075"/>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="850" viewBox="0 0 1400 850" role="${options.interactive ? 'group' : 'img'}" aria-label="Movie Marquee" aria-describedby="sign-desc">
  <desc id="sign-desc">${escapeXml(state.lines.map((line) => line.trim() || 'Blank line').join('. '))}. Bulbs ${state.lights ? 'on' : 'off'}, backlight ${state.backlit ? 'on' : 'off'}.</desc>
  <defs>
    <radialGradient id="room"><stop stop-color="#2c2920"/><stop offset=".56" stop-color="#1c1e19"/><stop offset="1" stop-color="#171916"/></radialGradient>
    <linearGradient id="enamel" x2=".15" y2="1"><stop stop-color="#b34235"/><stop offset=".2" stop-color="#8d3029"/><stop offset=".7" stop-color="#69201c"/><stop offset="1" stop-color="#99372b"/></linearGradient>
    <linearGradient id="brass" x2="0" y2="1"><stop stop-color="#f1d491"/><stop offset=".35" stop-color="#a57736"/><stop offset=".55" stop-color="#e3c37a"/><stop offset="1" stop-color="#795526"/></linearGradient>
    <radialGradient id="paper"><stop stop-color="${state.backlit ? '#fffce2' : '#c9c8b7'}"/><stop offset=".65" stop-color="${state.backlit ? '#f6efca' : '#bfbeac'}"/><stop offset="1" stop-color="${state.backlit ? '#dacf9f' : '#a5a592'}"/></radialGradient>
    <radialGradient id="litBulb" cx=".4" cy=".3"><stop stop-color="#fffef0"/><stop offset=".5" stop-color="#fff3b0"/><stop offset="1" stop-color="#f6ba45"/></radialGradient>
    <radialGradient id="unlitBulb" cx=".4" cy=".3"><stop stop-color="#bcad87"/><stop offset=".7" stop-color="#8e7d58"/><stop offset="1" stop-color="#695839"/></radialGradient>
    <radialGradient id="ambient"><stop stop-color="#e8ac42" stop-opacity="${state.lights ? '.1' : '0'}"/><stop offset="1" stop-color="#d78432" stop-opacity="0"/></radialGradient>
    <filter id="bulbGlow" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="7"/></filter>
    <filter id="shadow" x="-20%" y="-30%" width="140%" height="180%"><feDropShadow dx="0" dy="24" stdDeviation="20" flood-color="#000" flood-opacity=".6"/></filter>
    <filter id="paperNoise"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".035"/></feComponentTransfer><feBlend in="SourceGraphic" mode="multiply"/></filter>
    <clipPath id="paperClip"><path d="M142 354h1116v270H142z"/></clipPath>
    <pattern id="wall" width="140" height="54" patternUnits="userSpaceOnUse"><path d="M0 53.5h140M70 0v54" stroke="#aaa17c" stroke-opacity=".025"/></pattern>
  </defs>
  ${options.background === false ? '' : '<path fill="url(#room)" d="M0 0h1400v850H0z"/><path fill="url(#wall)" d="M0 0h1400v850H0z"/><ellipse cx="700" cy="430" rx="740" ry="390" fill="url(#ambient)"/>'}
  <g filter="url(#shadow)">
    <g class="peacock-fan">${fan}<path d="M674 304a26 26 0 0 1 52 0" fill="url(#enamel)" stroke="url(#brass)" stroke-width="3"/></g>
    <rect x="92" y="298" width="1216" height="384" rx="21" fill="#34231a" stroke="#1b1812" stroke-width="5"/>
    <rect x="96" y="298" width="1208" height="375" rx="18" fill="url(#enamel)" stroke="url(#brass)" stroke-width="3"/>
    <rect x="103" y="305" width="1194" height="361" rx="13" fill="none" stroke="#d19448" stroke-width="1"/>
    <rect x="135" y="344" width="1130" height="290" rx="3" fill="#3e311c" stroke="url(#brass)" stroke-width="5"/>
    <path d="M142 354h1116v270H142z" fill="url(#paper)"/>
    <g clip-path="url(#paperClip)"><path d="M142 354h1116v270H142z" fill="transparent" filter="url(#paperNoise)"/></g>
    ${grooves}
    ${state.backlit ? '<path d="M145 359h1110" stroke="#ffffe8" stroke-width="3" opacity=".5"/>' : ''}
    ${letters}
    <g stroke="#797357" stroke-opacity=".5"><path d="M142 444h1116M142 534h1116" stroke-width="2"/><path d="M142 624h1116" stroke-width="3"/></g>
    <path d="M142 447h1116M142 537h1116" stroke="#ffffe9" stroke-opacity=".65" stroke-width="2"/>
    <path d="M142 354h1116v270H142z" fill="none" stroke="#7e704a" stroke-width="3"/>
    ${bulbs.join('')}
    <g fill="#ad8b50" stroke="#402a17" stroke-width="1"><circle cx="105" cy="312" r="2.5"/><circle cx="1295" cy="312" r="2.5"/><circle cx="105" cy="660" r="2.5"/><circle cx="1295" cy="660" r="2.5"/></g>
  </g>
  </svg>`;
}

export async function createImage(state: SignState, unlitBulbs: readonly number[] = state.offBulbs): Promise<Blob> {
  const source = new Blob([renderMarquee(state, unlitBulbs)], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 2800;
    canvas.height = 1700;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not create the image.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Image export failed.')), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
