#!/usr/bin/env node
// WCAG 2.x contrast check for the light theme.
// Reads constants/colors.ts + constants/categories.ts, prints a table and
// exits 1 if any pair is below its target (7:1 body text, 4.5:1 everything else).
// Usage: node scripts/contrast-check.mjs [--md]
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const colorsSrc = readFileSync(join(root, 'constants/colors.ts'), 'utf8');
const catsSrc = readFileSync(join(root, 'constants/categories.ts'), 'utf8');

const C = {};
for (const m of colorsSrc.matchAll(/^\s*(\w+):\s*'(#[0-9A-Fa-f]{6}|rgba\([^)]*\))'/gm)) C[m[1]] = m[2];
const cats = [...catsSrc.matchAll(/id: '(\w+)',\s*nameHindi: '([^']+)'.*?color: '(#[0-9A-Fa-f]{6})'/g)]
  .map((m) => ({ id: m[1], name: m[2], color: m[3] }));

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
const lum = (h) => {
  const [r, g, b] = hex(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
// alpha-composite a hex colour over an opaque base (for tinted chip backgrounds)
const over = (fg, alpha, base) => {
  const f = hex(fg), b = hex(base);
  return toHex(f.map((v, i) => v * alpha + b[i] * (1 - alpha)));
};

const rows = [];
const check = (label, fg, bg, min) => rows.push({ label, fg, bg, r: ratio(fg, bg), min });

const papers = { background: C.background, card: C.card, surface: C.surface };
for (const [pn, p] of Object.entries(papers)) {
  check(`text (body) on ${pn}`, C.text, p, 7);
  check(`textSecondary on ${pn}`, C.textSecondary, p, 7);
  check(`textMuted on ${pn}`, C.textMuted, p, 4.5);
  check(`accentText on ${pn}`, C.accentText, p, 4.5);
  check(`whatsapp icon on ${pn}`, C.whatsapp, p, 4.5);
}
check('text on surfaceRaised', C.text, C.surfaceRaised, 7);
check('textMuted on pressed', C.textMuted, C.pressed, 4.5);
check('accentText on accentTint', C.accentText, C.accentTint, 4.5);
check('white on accentStrong', C.white, C.accentStrong, 4.5);
check('white on newBadge', C.white, C.newBadge, 4.5);
check('offlineText on offlineBg', C.offlineText, C.offlineBg, 7);
check('error on background', C.error, C.background, 4.5);
for (const c of cats) {
  check(`[${c.id}] white on chip`, C.white, c.color, 4.5);
  check(`[${c.id}] text on card`, c.color, C.card, 4.5);
  check(`[${c.id}] text on surface`, c.color, C.surface, 4.5);
  check(`[${c.id}] text on 12% tint`, c.color, over(c.color, 0.12, C.card), 4.5);
}

const md = process.argv.includes('--md');
let fail = 0;
if (md) console.log('| Pair | FG | BG | Ratio | Target |\n|---|---|---|---|---|');
for (const x of rows) {
  const ok = x.r >= x.min;
  if (!ok) fail++;
  console.log(md
    ? `| ${x.label} | \`${x.fg}\` | \`${x.bg}\` | ${x.r.toFixed(2)}:1 | ${x.min}:1 ${ok ? 'OK' : 'FAIL'} |`
    : `${ok ? 'OK  ' : 'FAIL'} ${x.r.toFixed(2).padStart(5)}:1  (>= ${x.min})  ${x.label}  ${x.fg} on ${x.bg}`);
}
console.log(fail ? `\n${fail} pair(s) below target` : `\nAll ${rows.length} pairs pass.`);
process.exit(fail ? 1 : 0);
