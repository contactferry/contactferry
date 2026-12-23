// Draws the four extension icons from assets/logo.svg.
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const SOURCE = 'assets/logo.svg';
/** Size of the icon, and the empty edge around it. The Chrome Web Store asks for one at 128. */
const ICONS = [[16, 0], [32, 0], [48, 0], [128, 16]];
const DENSITY = 1200; // drawn large, then reduced, for smooth edges

await mkdir('public/icons', { recursive: true });
for (const [size, edge] of ICONS) {
  await sharp(SOURCE, { density: DENSITY })
    .resize(size - 2 * edge)
    .extend({ top: edge, bottom: edge, left: edge, right: edge, background: '#0000' })
    .png()
    .toFile(`public/icons/icon${size}.png`);
}
console.log(`Wrote ${ICONS.length} icons`);
