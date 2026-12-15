/**
 * Run with: npx tsx src/lib/guardrails.test.ts
 */
import assert from 'node:assert/strict';
import {
  preFilter, detectSensitivity, validateSummary, ungroundedNumbers,
  devanagariRatio, verbatimShare, countWords,
} from './guardrails';
import { extractFromHtml } from './extract';
import { parseRetryAfterMs } from './groq';

let passed = 0;
let failed = 0;
function test(name: string, fn: () => void) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (err) { console.error(`  ✗ ${name}\n    ${(err as Error).message}`); failed++; }
}

const SOURCE =
  'नई दिल्ली में मंगलवार को हुई बैठक में प्रधानमंत्री नरेंद्र मोदी और कनाडा के प्रधानमंत्री मार्क कार्नी ने ' +
  'व्यापार, ऊर्जा और शिक्षा पर बातचीत की। दोनों देशों ने 2030 तक द्विपक्षीय व्यापार को 50 अरब डॉलर तक ' +
  'ले जाने का लक्ष्य रखा। विदेश मंत्रालय के अनुसार तीन समझौतों पर हस्ताक्षर किए गए। बैठक करीब दो घंटे चली ' +
  'और इसमें छात्रों के वीज़ा से जुड़े मुद्दों पर भी चर्चा हुई।';

const GOOD = {
  titleHindi: 'मोदी और कार्नी की बैठक, 2030 तक 50 अरब डॉलर व्यापार का लक्ष्य',
  summaryHindi:
    'भारत और कनाडा के प्रधानमंत्रियों ने नई दिल्ली में मुलाकात कर व्यापार, ऊर्जा और शिक्षा पर चर्चा की। ' +
    'दोनों देशों ने वर्ष 2030 तक आपसी कारोबार को 50 अरब डॉलर पहुंचाने का लक्ष्य तय किया है। ' +
    'विदेश मंत्रालय ने बताया कि इस दौरान तीन करारों पर दस्तखत हुए। ' +
    'करीब दो घंटे चली वार्ता में भारतीय विद्यार्थियों के वीज़ा से जुड़े सवालों पर भी बात हुई।',
};

console.log('\npreFilter');
test('drops horoscope', () => assert.equal(preFilter('आज का राशिफल 13 दिसंबर: मेष राशि'), 'astrology'));
test('drops live blogs / digests', () => assert.ok(preFilter('न्यूज अपडेट: 13 दिसंबर की बड़ी खबरें')));
test('drops "<state> अपडेट:" round-ups', () => assert.ok(preFilter('महाराष्ट्र अपडेट: राज ठाकरे की बात से सहमत फडणवीस; उद्धव गुट को झटका')));
test('drops sponsored', () => assert.equal(preFilter('Sponsored: best loans'), 'sponsored'));
test('keeps normal news', () => assert.equal(preFilter('मोदी और कार्नी की बैठक में तीन समझौते'), null));

console.log('\ndetectSensitivity');
test('flags suicide', () => assert.ok(detectSensitivity('छात्र ने आत्महत्या की').suicide));
test('flags sexual violence + minor', () => {
  const s = detectSensitivity('नाबालिग से दुष्कर्म के आरोप में गिरफ्तारी');
  assert.ok(s.sexualViolence && s.minor);
});
test('normal news has no flags', () => {
  const s = detectSensitivity('शेयर बाजार में तेजी');
  assert.ok(!s.suicide && !s.sexualViolence && !s.communal);
});

console.log('\nungroundedNumbers');
test('numbers present in source are grounded', () => assert.deepEqual(ungroundedNumbers('2030 तक 50 अरब', SOURCE), []));
test('invented number is caught', () => assert.deepEqual(ungroundedNumbers('इस हादसे में 12 लोगों की मौत', SOURCE), ['12']));
test('Devanagari digits normalised', () => assert.deepEqual(ungroundedNumbers('२०३० तक', SOURCE), []));
test('Hindi number word in source grounds digit', () => assert.deepEqual(ungroundedNumbers('3 समझौते', SOURCE), []));

console.log('\nvalidateSummary');
test('good summary passes', () => assert.equal(validateSummary(GOOD, SOURCE), null));
test('speculation rejected', () => {
  const bad = { ...GOOD, summaryHindi: GOOD.summaryHindi + ' यह संभव है कि इससे रिश्ते सुधरें।' };
  assert.equal(validateSummary(bad, SOURCE), 'speculation');
});
test('English summary rejected', () => {
  const bad = { ...GOOD, summaryHindi: 'Modi and Carney met in New Delhi and discussed trade energy and education. '.repeat(4) };
  assert.equal(validateSummary(bad, SOURCE), 'summary not Hindi');
});
test('too short rejected', () => {
  assert.match(validateSummary({ ...GOOD, summaryHindi: 'बैठक हुई।' }, SOURCE) ?? '', /summary words/);
});
test('invented figure rejected', () => {
  const bad = { ...GOOD, summaryHindi: GOOD.summaryHindi.replace('तीन करारों', '7 करारों') };
  assert.match(validateSummary(bad, SOURCE) ?? '', /ungrounded numbers: 7/);
});
test('verbatim copy rejected', () => {
  const copy = { ...GOOD, summaryHindi: SOURCE };
  const r = validateSummary(copy, SOURCE);
  assert.ok(r === 'copied verbatim' || /summary words/.test(r ?? ''), `got ${r}`);
  assert.ok(verbatimShare(SOURCE, SOURCE) > 0.9);
});
test('helpers', () => {
  assert.ok(devanagariRatio(GOOD.summaryHindi) > 0.95);
  assert.ok(countWords(GOOD.summaryHindi) >= 40);
});

console.log('\nparseRetryAfterMs');
test('reads seconds from Groq 429 message', () => assert.equal(parseRetryAfterMs('Please try again in 7.5s. Need more tokens?', null), 7500));
test('reads minutes+seconds', () => assert.equal(parseRetryAfterMs('try again in 1m2.5s', null), 62500));
test('prefers retry-after header', () => assert.equal(parseRetryAfterMs('try again in 9s', '3'), 3000));

console.log('\nextractFromHtml');
test('reads JSON-LD articleBody and image', () => {
  const html = `<html><head>
    <meta property="og:image" content="https://img.example/og.jpg">
    <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},
      {"@type":"NewsArticle","articleBody":"${'यह असली लेख का पाठ है। '.repeat(20)}","image":{"url":"https://img.example/ld.jpg"}}]}</script>
    </head><body><p>ई-पेपर पढ़ें</p></body></html>`;
  const r = extractFromHtml(html);
  assert.ok(r.body.length > 300);
  assert.equal(r.imageUrl, 'https://img.example/ld.jpg');
});
test('falls back to og:description + paragraphs', () => {
  const html = `<meta property="og:description" content="छोटा विवरण">
    <meta content="https://img.example/og.jpg" property="og:image">
    <p>${'पहला अनुच्छेद जिसमें खबर का पूरा विवरण दिया गया है और यह काफी लंबा है। '.repeat(3)}</p>`;
  const r = extractFromHtml(html);
  assert.ok(r.body.includes('पहला अनुच्छेद'));
  assert.equal(r.imageUrl, 'https://img.example/og.jpg');
});

// ── deep explainers + history ─────────────────────────────────────────────────
import { validateDeep } from './guardrails';
import { validateHistoryText, pickEvents, istDayKey } from './history';
import { categoryFromUrl } from './sources';

const sec = (n: number, extra = '') => ({ heading: 'क्या हुआ', text: (`भारत और अमेरिका ने व्यापार समझौते पर हस्ताक्षर किए और इससे किसानों को नए बाज़ार मिलेंगे ${extra} `).repeat(n).trim() });
const deepSrc = 'भारत अमेरिका व्यापार समझौता 17 प्रतिशत टैरिफ किसानों';
test('deep: accepts grounded multi-section explainer', () => {
  assert.equal(validateDeep({ titleHindi: 'भारत-अमेरिका व्यापार समझौता: पूरी तस्वीर', sections: [sec(7), sec(7), sec(7), sec(7)] }, deepSrc), null);
});
test('deep: rejects ungrounded number', () => {
  const r = validateDeep({ titleHindi: 'भारत-अमेरिका व्यापार समझौता: पूरी तस्वीर', sections: [sec(7, '25 प्रतिशत'), sec(7), sec(7), sec(7)] }, deepSrc);
  assert.ok(r && r.startsWith('ungrounded'), String(r));
});
test('deep: rejects too short', () => {
  const r = validateDeep({ titleHindi: 'भारत-अमेरिका व्यापार समझौता: पूरी तस्वीर', sections: [sec(3), sec(3), sec(3)] }, deepSrc);
  assert.ok(r && r.startsWith('deep words'), String(r));
});
test('deep: rejects speculation', () => {
  const r = validateDeep({ titleHindi: 'भारत-अमेरिका व्यापार समझौता: पूरी तस्वीर', sections: [sec(7, 'शायद'), sec(7), sec(7), sec(7)] }, deepSrc);
  assert.equal(r, 'speculation');
});
test('history: grounded translation passes, invented number fails', () => {
  const en = 'Indian astronaut Rakesh Sharma flew aboard Soyuz T-11 for 8 days.';
  assert.equal(validateHistoryText('भारतीय अंतरिक्ष यात्री राकेश शर्मा ने सोयुज टी-11 में 8 दिन की उड़ान भरी।', en, 1984), null);
  assert.ok(validateHistoryText('भारतीय अंतरिक्ष यात्री राकेश शर्मा ने सोयुज टी-11 में 9 दिन की उड़ान भरी।', en, 1984));
});
test('history: India-related events picked first', () => {
  const ev = (text: string, year: number) => ({ text, year });
  const p = pickEvents([ev('Moon landing happens', 1969), ev('Delhi becomes capital of India', 1911)], [], []);
  assert.equal(p.length, 2);
  assert.ok(p.some((e) => e.year === 1911));
});
test('history: IST day key', () => {
  assert.equal(istDayKey(new Date('2026-12-14T19:00:00Z')), '12-15');
});
test('sources: auto category from URL path', () => {
  assert.equal(categoryFromUrl('https://www.aajtak.in/sports/cricket/story/x-123'), 'sports');
  assert.equal(categoryFromUrl('https://www.aajtak.in/religion/story/x'), null);
  assert.equal(categoryFromUrl('https://www.bbc.com/hindi/articles/c123'), 'india');
});

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
