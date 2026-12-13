// Type scale + layout rules for the light theme (see docs/design/LIGHT_THEME.md).

import type { FontScale } from '../store/newsStore';

// News-card text. Devanagari needs extra line-height (body ~1.6x, headline
// ~1.45x, vs ~1.3x typical for Latin) so matras
// above (ि ी े ै ँ) and below (ु ू ृ ्) never touch the next line.
// hl = headline (bold 700), sm = summary (regular 400).
// Sized so a ~60-word summary fits a 360x740dp phone: at normal the photo keeps
// ~85dp; at large/xlarge the photo collapses first (see NewsCard imageBox).
export const CARD_FONT: Record<FontScale, { hl: number; hlLh: number; sm: number; smLh: number }> = {
  normal: { hl: 22, hlLh: 33, sm: 19, smLh: 31 },
  large:  { hl: 23, hlLh: 34, sm: 20.5, smLh: 33 },
  xlarge: { hl: 24, hlLh: 35, sm: 22, smLh: 35 },
};

// Card text already scales via A−/A+; cap Android's system font-size multiplier
// on the card so a 60-word summary still fits one screen.
export const CARD_MAX_FONT_MULTIPLIER = 1.1;

// Minimum tap target (Android/Material guideline: 48dp).
export const MIN_TAP = 48;

// Fixed chrome heights shared by app/(tabs)/_layout.tsx, index.tsx and CategoryBar.
export const TAB_BAR_HEIGHT = 64;
export const APP_HEADER_HEIGHT = 48;
export const CATEGORY_BAR_HEIGHT = 56;
