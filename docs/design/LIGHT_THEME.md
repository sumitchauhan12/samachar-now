# SamacharGram light theme

Light "paper" theme for older Hindi readers (50–75, mid/low-end Android, daylight,
presbyopia). Visual mock: [`light-theme-preview.html`](./light-theme-preview.html).
Contrast is checked by `node scripts/contrast-check.mjs` (58 pairs, all pass; `--md` prints a table).

## Palette (`constants/colors.ts`)

Ratios are WCAG 2.x contrast on background / card / surface. Targets: body text ≥ 7:1 (AAA),
everything else ≥ 4.5:1.

| Token | Hex | Contrast | Use |
|---|---|---|---|
| background | `#F7F2E8` | – | screens, headers (warm off-white, not #FFF glare) |
| card | `#FCF9F3` | – | news-card reading surface |
| surface | `#F1EADC` | – | "पूरी खबर पढ़ें" bar, action bar, tab bar |
| surfaceRaised | `#FFFDF8` | – | list rows, grid tiles, link buttons |
| pressed | `#E6DCC9` | – | pressed-state fill on every tappable |
| border / borderStrong | `#D6C9B3` / `#A8967A` | – | dividers / AI-tag outline |
| text | `#1C1814` | 15.8 / 16.8 / 14.7 | headline + summary |
| textSecondary | `#463D33` | 9.5 / 10.1 / 8.9 | secondary copy, icons |
| textMuted | `#5C5244` | 6.9 / 7.3 / 6.4 | meta, captions, inactive tabs |
| accent | `#FF6B00` | 2.6 (fill only) | brand bar decoration – never text |
| accentText | `#9C3D00` | 6.1 / 6.5 / 5.7 | saffron text/icons, active tab |
| accentStrong | `#A84300` | white on it 6.1 | filled buttons, link borders |
| accentTint | `#FDE9D6` | accentText on it 5.8 | active-tab / pressed-link fill |
| whatsapp | `#06704A` | 5.5 / 5.8 / 5.1 | WhatsApp icon (brand #25D366 is only 2:1) |
| newBadge | `#9A3412` | white on it 7.3 | "नया" / "N नए" badges |
| offlineBg / offlineText | `#FBEFC9` / `#5C3D00` | 8.6 | offline banner |
| error | `#B91C1C` | 5.8 | errors |

Category colours (`constants/categories.ts`) – darkened so white chip text and coloured text on
paper both pass (also checked on a 12 % tint of themselves, used in Bookmarks/Categories):

| Category | Hex | White on chip | On card | On surface |
|---|---|---|---|---|
| सभी / देश | `#A84300` | 6.06 | 5.76 | 5.06 |
| दुनिया | `#1D4ED8` | 6.70 | 6.38 | 5.60 |
| खेल | `#126B34` | 6.61 | 6.29 | 5.52 |
| मनोरंजन | `#7E22CE` | 6.98 | 6.65 | 5.83 |
| तकनीक | `#0B6680` | 6.51 | 6.19 | 5.44 |
| व्यापार | `#8A5000` | 6.51 | 6.19 | 5.43 |
| स्वास्थ्य | `#B91C1C` | 6.47 | 6.16 | 5.40 |
| उत्तराखंड | `#046B4E` | 6.53 | 6.21 | 5.45 |

## Type scale (`constants/theme.ts`)

News card (size / line-height in sp). Devanagari needs more leading than Latin because of
matras above and below the line: summary ≈ 1.6×, headline ≈ 1.45×. Headline 700, summary 400
(no 800/900 weights for Hindi).

| Step | Headline | Summary | was (dark theme) |
|---|---|---|---|
| normal (default) | 22 / 33 | **19 / 31** | 21/31, 17/28 |
| large | 23 / 34 | 20.5 / 33 | 23/34, 19/31 |
| xlarge | 24 / 35 | 22 / 35 | 25/37, 21/34 |

Card text caps Android's system font multiplier at 1.1× (`CARD_MAX_FONT_MULTIPLIER`) because
A−/A+ already controls it and a 60-word summary has to fit one screen.

Other text: screen titles 28/40 bold, body copy on About/Terms 17/28, list titles 17/27,
meta/captions 13–14, tab labels 13 bold, category pills 16.

**Fit on 360×740 dp** (measured with Noto Sans Devanagari, a 63-word summary + 12-word headline,
324 dp text width): card height = 740 − 24 status − 48 header − 56 categories − 64 tab bar = 548.
Fixed card chrome ≈ 170 dp. normal: 2 + 7 lines → photo keeps ≈ 85 dp. large: 2 + 8 → photo
≈ 36 dp. xlarge: 2 + 9 → photo collapses to 0 and the last ≈ 17 dp may clip (≈ 0 for a true
60-word summary). The photo is `flexBasis: 30%` with `flexShrink`, so it always gives way before text.

## Spacing / tap targets

- Every tappable ≥ 48 dp (`MIN_TAP`): action-bar buttons are full-width quarters × 60 dp; A−/A+ are
  52 × 52; "पूरी खबर पढ़ें" row 52 dp; category pills 44 dp + 4 dp hitSlop; bookmark remove 56 × 56
  with a "हटाएँ" label; About/Terms links ≥ 52 dp; retry button 52 dp.
- Hindi labels stay under every icon (13 sp, was 10). Bookmark label switches to "सहेजा गया" when saved.
- Pressed state: `Pressable` with `pressed` fill (`#E6DCC9`) everywhere (Android ripple too on card
  actions); active tab gets an `accentTint` pill.
- Card padding 18 dp horizontal; screen padding 18–22 dp.

## What changed per file

- `constants/colors.ts` – new light palette + tokens (`accentText`, `accentStrong`, `pressed`, …).
- `constants/categories.ts` – 9 category colours re-tuned for light backgrounds.
- `constants/theme.ts` (new) – card type scale, `MIN_TAP`, chrome heights shared by feed/tab bar/category bar.
- `components/NewsCard.tsx` – light colours; bigger type; photo shrinks before text clips; counter moved
  from the photo to the meta row; A−/A+ moved to the "पूरी खबर पढ़ें" row as 52 dp buttons;
  `Pressable` with pressed fills; 26 dp icons + 13 sp captions; darker WhatsApp green; chips get a
  white ring instead of a dark photo scrim (scrim now 6 %).
- `components/CategoryBar.tsx` – 44 dp pills, 16 sp text, fixed 56 dp bar, pressed state.
- `components/LoadingCard.tsx` – light skeleton.
- `app/_layout.tsx` – `StatusBar style="dark"`, light root/stack background.
- `app/(tabs)/_layout.tsx` – MaterialCommunityIcons (filled when active) instead of emoji, 13 sp bold
  labels, 64 dp bar, active-tab tint.
- `app/(tabs)/index.tsx` – shared heights from theme, light header/offline banner/error view.
- `app/(tabs)/categories.tsx`, `bookmarks.tsx`, `about.tsx`, `app/terms.tsx`, `app/+not-found.tsx` –
  all hardcoded dark hex removed; larger text; ≥ 48 dp targets; About gets safe-area top padding.
- `app.json` – `userInterfaceStyle: "light"`, splash background `#F7F2E8`.
- `assets/splash-icon.png` – baked-in navy background replaced with the paper colour
  (`scripts/gen-assets.mjs` updated to match).
- `scripts/contrast-check.mjs` (new) – contrast checker.

All `testID`s and Maestro-asserted Hindi strings are unchanged.
