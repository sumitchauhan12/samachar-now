/**
 * Editorial guardrails for AI-written Hindi summaries.
 *
 * The model is never trusted on its own: every summary must pass these
 * deterministic checks against the source text before it is stored.
 * Anything that fails is dropped, never "fixed up" or shown as-is.
 */

/** Minimum characters of real article text needed before we summarise. */
export const MIN_SOURCE_CHARS = 250;

export const SUMMARY_MIN_WORDS = 40;
export const SUMMARY_MAX_WORDS = 80; // Inshorts-style ~60 words, with some slack

export const SUICIDE_HELPLINE_LINE =
  'मदद चाहिए? टेली-मानस हेल्पलाइन 14416 पर 24 घंटे मुफ़्त बात करें।';

// ── Pre-filter: items we never summarise ──────────────────────────────────────

const SKIP_TITLE_PATTERNS: Array<[RegExp, string]> = [
  [/sponsored|advertorial|प्रायोजित|विज्ञापन/i, 'sponsored'],
  [/^[^:]{0,30}अपडेट\s*:|\blive\b|लाइव|live updates|न्यूज अपडेट|मुख्य और ताजा समाचार|बड़ी खबरें|टॉप \d+ खबरें|पढ़ें \d+ /i, 'digest/live blog'],
  [/राशिफल|पंचांग|ज्योतिष|शुभ मुहूर्त|horoscope|अंक ज्योतिष|वास्तु/i, 'astrology'],
  [/\b(photos?|video|quiz|web ?story)\b|तस्वीरें|वीडियो देखें|फोटो गैलरी|देखिए वीडियो/i, 'media gallery'],
  [/सट्टा|लॉटरी रिजल्ट|lottery result|betting/i, 'gambling'],
  [/ऐसे करें कमाई|घर बैठे कमाएं|लोन ऑफर|offer|डिस्काउंट|सेल में/i, 'promotional'],
];

export function preFilter(title: string): string | null {
  for (const [re, reason] of SKIP_TITLE_PATTERNS) {
    if (re.test(title)) return reason;
  }
  return null;
}

// ── Sensitivity flags: change how we summarise ────────────────────────────────

export interface Sensitivity {
  suicide: boolean;
  sexualViolence: boolean;
  minor: boolean;
  communal: boolean;
}

export function detectSensitivity(text: string): Sensitivity {
  return {
    suicide: /आत्महत्या|खुदकुशी|सुसाइड|suicide|फांसी लगा|जान दे दी/i.test(text),
    sexualViolence: /दुष्कर्म|बलात्कार|रेप|यौन उत्पीड़न|यौन शोषण|छेड़छाड़|sexual assault|rape|molest|पॉक्सो|pocso/i.test(text),
    minor: /नाबालिग|बच्ची|बच्चे|बालिका|किशोर|किशोरी|minor|child|पॉक्सो|pocso/i.test(text),
    communal: /सांप्रदायिक|दंगा|दंगे|मॉब लिंचिंग|communal|riot/i.test(text),
  };
}

// ── Post-validation of the model output ───────────────────────────────────────

const DEVANAGARI_DIGITS = '०१२३४५६७८९';
const HINDI_NUMBER_WORDS: Record<string, string[]> = {
  '1': ['एक'], '2': ['दो'], '3': ['तीन'], '4': ['चार'], '5': ['पांच', 'पाँच'],
  '6': ['छह', 'छः'], '7': ['सात'], '8': ['आठ'], '9': ['नौ'], '10': ['दस'],
};

export function normaliseDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}

/** Numbers in the summary that cannot be found in the source text. */
export function ungroundedNumbers(summary: string, source: string): string[] {
  const src = normaliseDigits(source).replace(/,/g, '');
  const nums = normaliseDigits(summary).replace(/,/g, '').match(/\d+(?:\.\d+)?/g) ?? [];
  const missing: string[] = [];
  for (const n of new Set(nums)) {
    if (new RegExp(`(^|\\D)${n.replace('.', '\\.')}(\\D|$)`).test(src)) continue;
    const words = HINDI_NUMBER_WORDS[n];
    if (words && words.some((w) => source.includes(w))) continue;
    missing.push(n);
  }
  return missing;
}

export function countWords(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

export function devanagariRatio(s: string): number {
  const letters = s.match(/[\p{L}]/gu) ?? [];
  if (letters.length === 0) return 0;
  const dev = s.match(/[ऀ-ॿ]/g) ?? [];
  return dev.length / letters.length;
}

/** Share of the summary's 6-word sequences copied verbatim from the source. */
export function verbatimShare(summary: string, source: string): number {
  const words = summary.split(/\s+/).filter(Boolean);
  if (words.length < 6) return 0;
  const src = source.replace(/\s+/g, ' ');
  let copied = 0;
  let total = 0;
  for (let i = 0; i + 6 <= words.length; i++) {
    total++;
    if (src.includes(words.slice(i, i + 6).join(' '))) copied++;
  }
  return total ? copied / total : 0;
}

const SPECULATION_RE =
  /शायद|संभवतः|संभव है कि|हो सकता है कि|ऐसा लगता है|माना जा रहा है कि|मेरे विचार|मेरी राय|हमारा मानना|उम्मीद है कि यह|अनुमान लगाया जा सकता/;

const META_RE = /सारांश|इस लेख में|इस खबर में|प्रस्तुत है|AI|एआई|as an ai/i;

export interface Candidate {
  titleHindi: string;
  summaryHindi: string;
}

export function validateSummary(c: Candidate, sourceText: string): string | null {
  const title = c.titleHindi?.trim() ?? '';
  const sum = c.summaryHindi?.trim() ?? '';

  if (title.length < 10 || title.length > 140) return 'title length';
  if (devanagariRatio(title) < 0.6) return 'title not Hindi';
  const words = countWords(sum);
  if (words < SUMMARY_MIN_WORDS || words > SUMMARY_MAX_WORDS) return `summary words=${words}`;
  if (devanagariRatio(sum) < 0.7) return 'summary not Hindi';
  if (SPECULATION_RE.test(sum)) return 'speculation';
  if (META_RE.test(sum)) return 'meta text';
  const missing = ungroundedNumbers(`${title} ${sum}`, sourceText);
  if (missing.length) return `ungrounded numbers: ${missing.join(',')}`;
  if (verbatimShare(sum, sourceText) > 0.5) return 'copied verbatim';
  return null;
}

// ── In-depth explainers (multi-source, longer) ────────────────────────────────

export const DEEP_MIN_WORDS = 300;
export const DEEP_MAX_WORDS = 720;

export interface DeepCandidate {
  titleHindi: string;
  sections: { heading: string; text: string }[];
}

/** Same rules as briefs, scaled up: every number must appear in one of the source articles. */
export function validateDeep(c: DeepCandidate, combinedSources: string): string | null {
  const title = c.titleHindi?.trim() ?? '';
  if (title.length < 10 || title.length > 140) return 'title length';
  if (devanagariRatio(title) < 0.6) return 'title not Hindi';
  if (!Array.isArray(c.sections) || c.sections.length < 3 || c.sections.length > 7) return 'sections';
  const text = c.sections.map((s) => `${s.heading ?? ''} ${s.text ?? ''}`).join(' ');
  if (c.sections.some((s) => !s.text || countWords(s.text) < 40)) return 'thin section';
  const words = countWords(c.sections.map((s) => s.text).join(' '));
  if (words < DEEP_MIN_WORDS || words > DEEP_MAX_WORDS) return `deep words=${words}`;
  if (devanagariRatio(text) < 0.7) return 'not Hindi';
  if (SPECULATION_RE.test(text)) return 'speculation';
  if (META_RE.test(text)) return 'meta text';
  const missing = ungroundedNumbers(`${title} ${text}`, combinedSources);
  if (missing.length) return `ungrounded numbers: ${missing.join(',')}`;
  if (verbatimShare(text, combinedSources) > 0.35) return 'copied verbatim';
  return null;
}
