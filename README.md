# Movie Marquee

A vintage cinema sign maker. Start with three blank lines, type directly on the board or in the right panel, and place individual letters from the collapsible tray. Bulbs and backlighting switch independently. Download a 2800 × 1700 PNG, copy a link that recreates the exact sign, or share the image through the native share sheet on supported browsers.

Uses the same static Vite + TypeScript setup. No backend, external fonts, image services, or runtime dependencies. The marquee is original SVG artwork; the screen and PNG export use the same renderer.

The HTML and CSS display the interface and a static blank marquee before JavaScript loads. You can type directly into all three sign rows without JavaScript; the letter tray starts closed on mobile through CSS. Other controls stay disabled and a JavaScript notice appears in place of **Random message** until the editor is ready. JavaScript enhances the existing markup with SVG letters, tray editing, lighting, sharing, and downloads, preserving any text already typed on the sign.

## Development

Requires Node.js 24 or newer, pinned in `.nvmrc`.

```sh
npm ci
```

This checkout is served by Flock at **https://movie-marquee.trovster.test/**. Flock starts and manages Vite; do not start another dev server alongside it. To configure a new checkout:

```sh
flock link --domain movie-marquee.trovster.test
flock type node
flock secure
cp .env.example .env.local
```

Development overrides are local and ignored by Git. Without Flock, leave `.env.local` absent, run `npm run dev`, and open http://127.0.0.1:5196/. `npm run preview` serves a production build at http://127.0.0.1:5197/.

## Using the board

- Click any of the three board rows and type, or use the three message fields. Text is uppercase, centred, and limited to 24 characters per line. Enter moves to the next line.
- Drag a letter from the tray onto an exact board position. On touch devices, selecting a tile then tapping the board also works. The blank tile removes an individual letter. Escape cancels a selected tile.
- Drag letters already on the board to reposition them, including between lines. Dropping onto another letter swaps them. Dropping outside the board, pressing Escape, or cancelling the gesture leaves the board unchanged. A tap without dragging still lets you type on the line.
- The tray includes letters, numbers, and punctuation. Its tabs support arrow keys. For keyboard placement, select a letter, focus a board line, and press Enter to append it.
- Toggle **Bulb lights** and **Backlight** separately. One or two bulbs occasionally flicker or go out for a few seconds before recovering. Effects pause when the page is hidden, the lights are off, or reduced motion is preferred. Downloads preserve bulbs that are currently out.
- Click a lit bulb to pop it off. Keyboard users can focus a lit bulb and press Enter or Space. Broken bulbs cannot be repaired by clicking them; switching **Bulbs** off and back on repairs them. Manually switched-off bulbs persist through edits and shared links. Outages have a brief spark animation and a quiet pop sound after the first user interaction.
- When ten bulbs are out at once, including random outages, the bulb lights switch off. Switching **Bulbs** back on repairs all broken bulbs and starts a fresh lighting cycle. Backlighting is independent.
- On mobile, the tray starts closed and slides open directly beneath the navigation, pushing the marquee down.
- Use Cmd/Ctrl+Z outside a text field to undo the last board change.
- **Download image** saves the artwork as a PNG. **Share** previews the image and offers an exact-sign link, **Copy as image** to copy the PNG to the clipboard, image download, and native image sharing where supported. Shared links store the sign in their URL fragment, with no upload or server storage.

## Checks

```sh
npm run check
npm test
npm run build
npm run audit -- --dist
```

Tests cover text handling, exact tile placement, share-state validation, lighting, bulb effects, and the deployment audit. Public assets must be listed in `tools/public-assets.json`. The build excludes private directories and environment files; only `dist/` is deployed.

## Examples and site images

Edit the example messages in `src/examples.ts`, with exactly three strings per entry. The board starts blank. **Random message** cycles through all eight examples in a random order before repeating, and avoids consecutive repeats between cycles.

`public/marquee.svg` is the static blank marquee shown before JavaScript enhances the editor. `public/og-image.png` is the 1200 × 630 social preview. Favicons are supplied as SVG, PNG, and a multi-size ICO; `public/apple-touch-icon.png` is 180 × 180. Open Graph, Twitter, canonical, and icon metadata are in `index.html`.

To regenerate these images from the marquee renderer and SVG icon, install librsvg and ImageMagick, then run `npm run assets`. Normal builds use the committed images and do not require those tools.

## Deployment

Prepared for GitHub Pages at **movie-marquee.trovster.com**. Root `CNAME`, `public/CNAME`, package metadata, and the canonical URL use this domain. The `Check` workflow validates pushes and pull requests; `Deploy Movie Marquee` builds and deploys pushes to `main` or a manual dispatch.

To publish, connect the repository to `trovster/movie-marquee`, select **GitHub Actions** as its Pages source, set **movie-marquee.trovster.com** as the Pages custom domain, and point the DNS CNAME `movie-marquee` to `trovster.github.io`. Enable HTTPS after GitHub provisions the certificate. These external repository and DNS settings are not changed by local project setup.

Project code and artwork are unlicensed. Personal, non-commercial project by Trevor Morris.
