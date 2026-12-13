// Light "paper" theme, tuned for older readers (see docs/design/LIGHT_THEME.md).
// Every text colour here passes WCAG AA (>= 4.5:1) on background, card and
// surface; body text passes AAA (>= 7:1). Run `node scripts/contrast-check.mjs`.
export const Colors = {
  // Surfaces (warm off-white, never pure #FFF, to cut daylight glare)
  background: '#F7F2E8',    // screens, headers
  card: '#FCF9F3',          // the news card reading surface
  surface: '#F1EADC',       // bars: "पूरी खबर पढ़ें", action bar, tab bar
  surfaceRaised: '#FFFDF8', // list rows, grid tiles, buttons on paper
  pressed: '#E6DCC9',       // pressed-state fill for every tappable
  border: '#D6C9B3',
  borderStrong: '#A8967A',

  // Brand saffron
  accent: '#FF6B00',        // brand fill / decoration only, never text on light
  accentText: '#9C3D00',    // saffron for text & icons on light surfaces
  accentStrong: '#A84300',  // filled buttons / chips with white text
  accentTint: '#FDE9D6',    // light saffron wash (selected states)
  accentLight: '#FDE9D6',   // legacy alias
  accentDark: '#9C3D00',    // legacy alias

  // Text
  text: '#1C1814',          // headlines + summary body (AAA)
  textSecondary: '#463D33', // secondary copy (AAA)
  textMuted: '#5C5244',     // captions, meta (AA+, ~6.4:1 on surface)
  onDark: '#FFFFFF',        // text on dark/saturated fills

  // Overlays on photos
  imageShade: 'rgba(20,17,14,0.06)', // very light scrim; chips are solid so need no dark wash
  chipRing: 'rgba(255,255,255,0.85)', // keeps dark chips visible on dark photos

  // Status
  success: '#126B34',
  error: '#B91C1C',
  warning: '#8A5000',
  newBadge: '#9A3412',
  offlineBg: '#FBEFC9',
  offlineText: '#5C3D00',
  whatsapp: '#06704A',      // darker WhatsApp green so the icon passes 4.5:1

  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',

  // Category colors (mirror constants/categories.ts)
  categoryAll: '#A84300',
  categoryIndia: '#A84300',
  categoryWorld: '#1D4ED8',
  categorySports: '#126B34',
  categoryEntertainment: '#7E22CE',
  categoryTech: '#0B6680',
  categoryBusiness: '#8A5000',
  categoryHealth: '#B91C1C',
  categoryUttarakhand: '#046B4E',
};
