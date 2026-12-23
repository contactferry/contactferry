import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolveTheme, THEMES } from '../../src/popup/themes';

const css = readFileSync('src/popup/themes.css', 'utf8');
/** Text on its background. WCAG AA asks for 4.5:1. */
const PAIRS = [
  ['text', 'surface'], ['text', 'raised'], ['text', 'field'], ['text', 'hero'],
  ['quiet', 'surface'], ['quiet', 'raised'], ['quiet', 'field'],
  ['text', 'overlay'], ['quiet', 'overlay'],
  // Hover sits between these two, so testing both ends covers it.
  ['on-accent', 'accent'], ['on-accent', 'accent-pressed'],
  ['mark', 'surface'], ['mark', 'raised'], ['on-hero', 'hero'], ['hero-alt', 'hero'],
  ['text', 'good-soft'], ['text', 'warn-soft'], ['text', 'bad-soft'],
  ['good', 'good-soft'], ['warn', 'warn-soft'], ['bad', 'bad-soft'], ['bad', 'surface'],
] as const;

function readBlock(selector: string): Record<string, string> {
  const block = css.split(`\n${selector} {`)[1]?.split('}')[0] ?? '';
  return Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{6}|\d+px);/g)].map((match) => [match[1], match[2]]));
}

const tokensOf = (theme: string) => ({ ...readBlock('[data-theme]'), ...readBlock(`[data-theme='${theme}']`) });

function luminance(hex = ''): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe.each(THEMES)('theme %s', (theme) => {
  const tokens = tokensOf(theme);
  it.each(PAIRS)('keeps %s readable on %s', (front, back) => {
    const [light = 0, dark = 0] = [luminance(tokens[front]), luminance(tokens[back])].sort((a, b) => b - a);
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});

it('separates the layers of the night theme by colour', () => {
  const tokens = tokensOf('night');
  const layers = ['surface', 'raised', 'overlay', 'field', 'line'].map((name) => luminance(tokens[name]));
  expect(layers).toEqual([...new Set(layers)].sort((a, b) => a - b));
});

it('matches the values listed in DESIGN.md', () => {
  const rows = readFileSync('DESIGN.md', 'utf8').split('### Values')[1]?.split('### Rules')[0]?.trim().split('\n') ?? [];
  const [header = [], , ...body] = rows.map((row) => row.split('|').slice(1, -1).map((cell) => cell.trim().replaceAll('`', '')));
  expect(header.slice(1)).toEqual([...THEMES]);

  THEMES.forEach((theme, i) => {
    const listed = body.map((cells) => [cells[0], cells[i + 1]]).filter(([, value]) => value !== '–');
    expect(Object.fromEntries(listed), theme).toEqual(tokensOf(theme));
  });
});

it('follows the device only when set to automatic', () => {
  expect(resolveTheme('auto', false)).toBe('cards');
  expect(resolveTheme('auto', true)).toBe('night');
  expect(resolveTheme('ticket', true)).toBe('ticket');
});
