/**
 * Generates all store assets for SamacharGram using gradient A (Saffron: #FF6B00 → #E53E3E).
 * Run: node scripts/gen-assets.mjs
 */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT   = join(__dir, '..');
const ASSETS = join(ROOT, 'assets');
const STORE  = join(ROOT, 'store-assets');
mkdirSync(STORE, { recursive: true });

// Load system fonts so Kohinoor Devanagari (the macOS Devanagari font used
// by browsers) is available — this makes canvas render "स" identically to
// what Safari/Chrome show on macOS.
GlobalFonts.loadSystemFonts();
const DEVA_FONT = '"Kohinoor Devanagari", "Devanagari Sangam MN", sans-serif';

// ── Gradient A ─────────────────────────────────────────────────────────────
const G0 = '#FF6B00';   // saffron
const G1 = '#E53E3E';   // red
const LETTER = 'स';     // Devanagari "sa" — first letter of समाचार
const TEXT_COLOR = '#FFFFFF';

// ── helpers ────────────────────────────────────────────────────────────────
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(a, b, t) {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ── draw square icon ───────────────────────────────────────────────────────
function drawSquareIcon(ctx, s, { rounded = true } = {}) {
  const r = rounded ? s * 0.22 : 0;

  if (rounded) {
    roundRect(ctx, 0, 0, s, s, r);
    ctx.save();
    ctx.clip();
  }

  // Diagonal gradient (bottom-left → top-right)
  const grd = ctx.createLinearGradient(0, s, s, 0);
  grd.addColorStop(0, G0);
  grd.addColorStop(1, G1);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, s, s);

  // Vignette
  const vig = ctx.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s * 0.8);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, s, s);

  // Glow behind letter
  const glow = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.4);
  glow.addColorStop(0, 'rgba(255,160,80,0.35)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, s, s);

  // Devanagari "स"
  const fontSize = Math.round(s * 0.62);
  ctx.font = `400 ${fontSize}px ${DEVA_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = s * 0.06;
  ctx.shadowOffsetY = s * 0.025;
  ctx.fillStyle = TEXT_COLOR;
  ctx.fillText(LETTER, s / 2, s * 0.52);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  if (rounded) ctx.restore();
}

// ── draw adaptive icon foreground (transparent bg, centered icon) ──────────
function drawAdaptiveIcon(ctx, s) {
  // Android crops to a circle of ~72% of the canvas; safe zone is ~66%.
  // We draw the full gradient square inside the safe zone.
  const pad = Math.round(s * 0.17); // ~17% padding keeps content in safe zone
  const inner = s - pad * 2;
  const r = inner * 0.22;

  ctx.save();
  roundRect(ctx, pad, pad, inner, inner, r);
  ctx.clip();

  const grd = ctx.createLinearGradient(pad, pad + inner, pad + inner, pad);
  grd.addColorStop(0, G0);
  grd.addColorStop(1, G1);
  ctx.fillStyle = grd;
  ctx.fillRect(pad, pad, inner, inner);

  const vig = ctx.createRadialGradient(s / 2, s / 2, inner * 0.3, s / 2, s / 2, inner * 0.8);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = vig;
  ctx.fillRect(pad, pad, inner, inner);

  const glow = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, inner * 0.4);
  glow.addColorStop(0, 'rgba(255,160,80,0.35)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(pad, pad, inner, inner);
  ctx.restore();

  const fontSize = Math.round(inner * 0.62);
  ctx.font = `400 ${fontSize}px ${DEVA_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = inner * 0.06;
  ctx.shadowOffsetY = inner * 0.025;
  ctx.fillStyle = TEXT_COLOR;
  ctx.fillText(LETTER, s / 2, s * 0.52);
  ctx.shadowBlur = 0;
}

// ── draw splash icon (light paper bg + small centered icon) ──────────────────────
function drawSplashIcon(ctx, s) {
  ctx.fillStyle = '#F7F2E8'; // matches app.json splash backgroundColor (light theme)
  ctx.fillRect(0, 0, s, s);

  const inner = Math.round(s * 0.55);
  const pad = (s - inner) / 2;
  const r = inner * 0.22;

  ctx.save();
  roundRect(ctx, pad, pad, inner, inner, r);
  ctx.clip();

  const grd = ctx.createLinearGradient(pad, pad + inner, pad + inner, pad);
  grd.addColorStop(0, G0);
  grd.addColorStop(1, G1);
  ctx.fillStyle = grd;
  ctx.fillRect(pad, pad, inner, inner);

  const vig = ctx.createRadialGradient(s / 2, s / 2, inner * 0.3, s / 2, s / 2, inner * 0.7);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = vig;
  ctx.fillRect(pad, pad, inner, inner);
  ctx.restore();

  const fontSize = Math.round(inner * 0.62);
  ctx.font = `400 ${fontSize}px ${DEVA_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = inner * 0.06;
  ctx.shadowOffsetY = inner * 0.02;
  ctx.fillStyle = TEXT_COLOR;
  ctx.fillText(LETTER, s / 2, s * 0.52);
  ctx.shadowBlur = 0;
}

// ── draw feature graphic 1024×500 ─────────────────────────────────────────
function drawFeatureGraphic(ctx, W, H) {
  // Background gradient
  const grd = ctx.createLinearGradient(0, H, W, 0);
  grd.addColorStop(0, G0);
  grd.addColorStop(1, G1);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, W, H);

  // Dark vignette bottom-left
  const vig = ctx.createRadialGradient(0, H, 0, 0, H, W * 0.8);
  vig.addColorStop(0, 'rgba(0,0,0,0.38)');
  vig.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Top-right highlight blob
  const blob = ctx.createRadialGradient(W * 0.78, H * 0.28, 0, W * 0.78, H * 0.28, 280);
  blob.addColorStop(0, 'rgba(255,255,255,0.1)');
  blob.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = blob;
  ctx.fillRect(0, 0, W, H);

  // Right side: large ghost "स"
  const ghostSize = 340;
  const ghostX = W - ghostSize / 2 - 55;
  const ghostY = H / 2;
  const ghostGlow = ctx.createRadialGradient(ghostX, ghostY, 0, ghostX, ghostY, ghostSize * 0.65);
  ghostGlow.addColorStop(0, 'rgba(255,160,80,0.2)');
  ghostGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ghostGlow;
  ctx.fillRect(0, 0, W, H);

  ctx.font = `400 ${ghostSize}px ${DEVA_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillText(LETTER, ghostX, ghostY + 16);

  // Left column: mini app icon
  const iconSize = 88;
  const iconX = 64;
  const iconY = 70;
  ctx.save();
  roundRect(ctx, iconX, iconY, iconSize, iconSize, iconSize * 0.22);
  ctx.clip();
  const ig = ctx.createLinearGradient(iconX, iconY + iconSize, iconX + iconSize, iconY);
  ig.addColorStop(0, G0);
  ig.addColorStop(1, G1);
  ctx.fillStyle = ig;
  ctx.fillRect(iconX, iconY, iconSize, iconSize);
  ctx.restore();
  ctx.font = `400 ${Math.round(iconSize * 0.62)}px ${DEVA_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(LETTER, iconX + iconSize / 2, iconY + iconSize * 0.52);

  const tx = 64;

  // App name in Devanagari
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffffff';
  ctx.font = `400 66px ${DEVA_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('समाचारग्राम', tx, 242);

  // English subtitle
  ctx.font = `600 28px sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('SamacharGram', tx, 281);

  // Tagline
  ctx.shadowBlur = 8;
  ctx.font = `400 22px ${DEVA_FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('देश की ताज़ा खबरें · AI हिंदी सारांश', tx, 334);
  ctx.shadowBlur = 0;

  // Pill tags
  const tags = ['AI सारांश', 'हिंदी', 'निःशुल्क'];
  let px = tx;
  tags.forEach(tag => {
    ctx.font = `400 17px ${DEVA_FONT}`;
    const tw = ctx.measureText(tag).width;
    const pw = tw + 26, ph = 31;
    const py = 390;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    roundRect(ctx, px, py, pw, ph, ph / 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, px + pw / 2, py + ph / 2);
    px += pw + 10;
    ctx.textAlign = 'left';
  });

  // Bottom rule
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(tx, H - 30, 280, 1.5);
}

// ── write helper ───────────────────────────────────────────────────────────
function save(canvas, path) {
  writeFileSync(path, canvas.toBuffer('image/png'));
  console.log(`  ✓  ${path.replace(ROOT + '/', '')}`);
}

// ── generate all assets ────────────────────────────────────────────────────
console.log('\nGenerating SamacharGram store assets…\n');

// 1. icon.png — 1024×1024 (iOS App Store + Expo source)
{
  const s = 1024;
  const canvas = createCanvas(s, s);
  drawSquareIcon(canvas.getContext('2d'), s, { rounded: false }); // App Store: no rounding
  save(canvas, join(ASSETS, 'icon.png'));
}

// 2. adaptive-icon.png — 1024×1024 foreground (Android; transparent bg)
{
  const s = 1024;
  const canvas = createCanvas(s, s);
  drawAdaptiveIcon(canvas.getContext('2d'), s);
  save(canvas, join(ASSETS, 'adaptive-icon.png'));
}

// 3. splash-icon.png — 1024×1024 centered on light paper bg
{
  const s = 1024;
  const canvas = createCanvas(s, s);
  drawSplashIcon(canvas.getContext('2d'), s);
  save(canvas, join(ASSETS, 'splash-icon.png'));
}

// 4. play-icon-512.png — 512×512 for Play Console upload
{
  const s = 512;
  const canvas = createCanvas(s, s);
  drawSquareIcon(canvas.getContext('2d'), s, { rounded: false });
  save(canvas, join(STORE, 'play-icon-512.png'));
}

// 5. feature-graphic.png — 1024×500 for Play Store listing
{
  const W = 1024, H = 500;
  const canvas = createCanvas(W, H);
  drawFeatureGraphic(canvas.getContext('2d'), W, H);
  save(canvas, join(STORE, 'feature-graphic.png'));
}

console.log('\nDone. Files written:\n');
console.log('  assets/icon.png               1024×1024  iOS App Store');
console.log('  assets/adaptive-icon.png      1024×1024  Android foreground layer');
console.log('  assets/splash-icon.png        1024×1024  Splash screen');
console.log('  store-assets/play-icon-512.png  512×512  Play Console upload');
console.log('  store-assets/feature-graphic.png 1024×500 Play Store banner\n');
