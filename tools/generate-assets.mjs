// Optional asset regeneration. Requires librsvg (rsvg-convert) and ImageMagick (magick).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blankSign, centerLine } from '../src/model.ts';
import { renderMarquee } from '../src/marquee.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = mkdtempSync(join(tmpdir(), 'movie-marquee-assets-'));
const rasterise = (source, destination, width, height = width) =>
  execFileSync('rsvg-convert', ['-w', String(width), '-h', String(height), '-o', destination, source]);

try {
  writeFileSync(join(root, 'public/marquee.svg'), renderMarquee(blankSign(), [], { background: false }) + '\n');
  const state = blankSign();
  state.lines[0] = centerLine('MAKE YOUR OWN');
  state.lines[1] = centerLine('MOVIE MARQUEE');
  state.lines[2] = centerLine('NOW SHOWING');
  const image = renderMarquee(state)
    .replace('width="1400" height="850" viewBox="0 0 1400 850"', 'width="1200" height="630" viewBox="0 45 1400 735"');
  const svg = join(temporary, 'social.svg');
  writeFileSync(svg, image);
  rasterise(svg, join(root, 'public/og-image.png'), 1200, 630);
  const favicon = join(root, 'public/favicon.svg');
  rasterise(favicon, join(root, 'public/apple-touch-icon.png'), 180);
  rasterise(favicon, join(root, 'public/icon-192.png'), 192);
  rasterise(favicon, join(root, 'public/icon-512.png'), 512);
  rasterise(favicon, join(root, 'public/favicon-32x32.png'), 32);
  rasterise(favicon, join(temporary, 'favicon-16.png'), 16);
  execFileSync('magick', [join(temporary, 'favicon-16.png'), join(root, 'public/favicon-32x32.png'), '-strip', join(root, 'public/favicon.ico')]);
  console.log('Generated static marquee, Open Graph image, favicon sizes, Apple touch icon, and web app icons.');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
