/**
 * Run with: npx tsx src/lib/rss.test.ts
 * Uses only node:assert — no test framework dependency.
 */
import assert from 'node:assert/strict';
import { htmlToPlain, cleanTitle, isUselessDesc, parseItems } from './rss';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${(err as Error).message}`);
    failed++;
  }
}

// ── htmlToPlain ───────────────────────────────────────────────────────────────
console.log('\nhtmlToPlain');

test('strips real HTML tags', () => {
  assert.equal(htmlToPlain('<p>Hello <b>world</b></p>'), 'Hello world');
});

test('decodes entity-encoded HTML — the Google News bug', () => {
  const gnDesc =
    '&lt;ol&gt;&lt;li&gt;India signs trade deal with EU&lt;/li&gt;' +
    '&lt;li&gt;Tariffs removed over 7 years&lt;/li&gt;&lt;/ol&gt;';
  const result = htmlToPlain(gnDesc);
  assert.ok(!result.includes('&lt;'),  `entity still present: ${result}`);
  assert.ok(!result.includes('&gt;'),  `entity still present: ${result}`);
  assert.ok(!result.includes('<ol>'),  `raw tag still present: ${result}`);
  assert.ok(result.includes('India signs trade deal with EU'), `text lost: ${result}`);
});

test('decodes named entities (&amp; &quot; &nbsp;)', () => {
  assert.equal(htmlToPlain('AT&amp;T said &quot;hello&quot;&nbsp;today'), 'AT&T said "hello" today');
});

test('decodes decimal numeric entities (&#8220; &#8221;)', () => {
  assert.equal(htmlToPlain('&#8220;Breaking&#8221;'), '“Breaking”');
});

test('decodes hex numeric entities (&#x2019;)', () => {
  assert.equal(htmlToPlain("It&#x2019;s done"), "It’s done");
});

test('collapses whitespace', () => {
  assert.equal(htmlToPlain('  foo   bar  \n  baz  '), 'foo bar baz');
});

test('handles empty string', () => {
  assert.equal(htmlToPlain(''), '');
});

test('decodes deeply nested entity-encoded tags, strips class attributes', () => {
  const raw = '&lt;div class=&quot;summary&quot;&gt;&lt;p&gt;Key story&lt;/p&gt;&lt;/div&gt;';
  const result = htmlToPlain(raw);
  assert.ok(!result.includes('&lt;'),   `entity leak: ${result}`);
  assert.ok(!result.includes('class='), `attr leak: ${result}`);
  assert.equal(result, 'Key story');
});

// ── cleanTitle ────────────────────────────────────────────────────────────────
console.log('\ncleanTitle');

test('strips " - Source" suffix (hyphen)', () => {
  assert.equal(cleanTitle('PM visits flood zone - The Hindu'), 'PM visits flood zone');
});

test('strips " – Source" suffix (en-dash)', () => {
  assert.equal(cleanTitle('Budget 2025 highlights – Indian Express'), 'Budget 2025 highlights');
});

test('strips " — Source" suffix (em-dash)', () => {
  assert.equal(cleanTitle('Supreme Court ruling — NDTV'), 'Supreme Court ruling');
});

test('leaves titles without a source suffix unchanged', () => {
  assert.equal(cleanTitle('India wins the series'), 'India wins the series');
});

test('does not strip mid-title dashes', () => {
  const t = 'India-Pakistan talks resume after long pause';
  assert.equal(cleanTitle(t), t);
});

// ── isUselessDesc ─────────────────────────────────────────────────────────────
console.log('\nisUselessDesc');

test('flags short text as useless (< 80 chars)', () => {
  assert.ok(isUselessDesc('Too short.'));
});

test('flags URL-only descriptions as useless', () => {
  assert.ok(isUselessDesc('https://news.google.com/rss/articles/CBMi...'));
});

test('accepts a real article excerpt', () => {
  const good =
    'The Supreme Court on Wednesday upheld the constitutional validity of the ' +
    'electoral bonds scheme, ruling that it violates the right to information.';
  assert.ok(!isUselessDesc(good));
});

test('exactly 80 chars is acceptable', () => {
  assert.ok(!isUselessDesc('a'.repeat(80)));
});

test('79 chars is flagged as useless', () => {
  assert.ok(isUselessDesc('a'.repeat(79)));
});

test('handles CDATA-wrapped entity-encoded content (double encoding)', () => {
  // Some feeds (Amar Ujala, older outlets) wrap already-entity-encoded HTML in CDATA.
  // e.g. <description><![CDATA[&lt;p&gt;Story text here&lt;/p&gt;]]></description>
  const raw = '&lt;p&gt;Flood relief announced for Uttarakhand&lt;/p&gt;';
  const result = htmlToPlain(raw);
  assert.ok(!result.includes('&lt;'), `entity leak: ${result}`);
  assert.ok(!result.includes('<p>'),  `tag leak: ${result}`);
  assert.ok(result.includes('Flood relief announced for Uttarakhand'), `text lost: ${result}`);
});

test('handles Google News &lt;a href="https://..."&gt; link format', () => {
  // The exact format seen in the bug screenshot:
  // &lt;ol&gt;&lt;li&gt;&lt;a href="https://news.google.com/rss/articles/CBMi..."&gt;Title&lt;/a&gt;
  const gnFormat =
    '&lt;ol&gt;&lt;li&gt;&lt;a href="https://news.google.com/rss/articles/CBMi_AFBVV95cUxPMF9BUWpZQ0lpalI"&gt;' +
    'Ronaldo ne bigada Portugal ka khel&lt;/a&gt;&amp;nbsp;&lt;font color="#6f6f6f"&gt;Aaj Tak News&lt;/font&gt;' +
    '&lt;/li&gt;&lt;/ol&gt;';
  const result = htmlToPlain(gnFormat);
  assert.ok(!result.includes('&lt;'),     `entity leak: ${result}`);
  assert.ok(!result.includes('href='),    `attr leak: ${result}`);
  assert.ok(!result.includes('news.google.com'), `url leak: ${result}`);
  assert.ok(result.includes('Ronaldo'),   `text lost: ${result}`);
});

test('leaves plain text untouched', () => {
  const plain = 'PM Modi inaugurates new expressway in Maharashtra';
  assert.equal(htmlToPlain(plain), plain);
});

// ── parseItems ────────────────────────────────────────────────────────────────
console.log('\nparseItems');

const BASE_URL = 'https://www.thehindu.com/news/national/?service=rss';

const HINDU_XML = `<rss><channel>
  <item>
    <title><![CDATA[PM Modi visits flood-hit Assam districts]]></title>
    <link>https://www.thehindu.com/news/national/pm-modi-visits-flood-hit-assam/article123.ece</link>
    <description><![CDATA[Prime Minister Narendra Modi on Thursday visited flood-affected districts
    in Assam and reviewed the damage, announcing a relief package of 2000 crore for the victims.]]></description>
    <pubDate>Wed, 18 Jun 2025 08:30:00 +0000</pubDate>
  </item>
</channel></rss>`;

const GOOGLE_NEWS_XML = `<rss><channel>
  <item>
    <title><![CDATA[Trade deal signed between India and EU - Reuters]]></title>
    <link>https://www.reuters.com/trade-india-eu-2025</link>
    <description>&lt;ol&gt;&lt;li&gt;&lt;a href="https://reuters.com/a1"&gt;Trade deal signed between India and EU&lt;/a&gt;&amp;nbsp;&lt;span&gt;Reuters&lt;/span&gt;&lt;/li&gt;&lt;li&gt;&lt;a href="https://bbc.com/a2"&gt;India EU trade pact details&lt;/a&gt;&lt;/li&gt;&lt;/ol&gt;</description>
    <pubDate>Wed, 18 Jun 2025 10:00:00 +0000</pubDate>
  </item>
</channel></rss>`;

const SPONSORED_XML = `<rss><channel>
  <item>
    <title><![CDATA[Sponsored: Buy the best mutual funds now]]></title>
    <link>https://example.com/sponsored</link>
    <description><![CDATA[This is a paid advertisement for financial products worth reading about.]]></description>
    <pubDate>Wed, 18 Jun 2025 09:00:00 +0000</pubDate>
  </item>
</channel></rss>`;

const NO_DESC_XML = `<rss><channel>
  <item>
    <title><![CDATA[Earthquake hits Manipur, no casualties reported]]></title>
    <link>https://www.thehindu.com/news/national/earthquake-manipur/article456.ece</link>
    <description></description>
    <pubDate>Wed, 18 Jun 2025 07:00:00 +0000</pubDate>
  </item>
</channel></rss>`;

test('parses a clean CDATA feed entry', () => {
  const items = parseItems(HINDU_XML, 'india', BASE_URL);
  assert.equal(items.length, 1);
  assert.ok(items[0].title.includes('PM Modi'), `title: ${items[0].title}`);
  assert.ok(items[0].description.includes('Narendra Modi'), `desc: ${items[0].description}`);
  assert.equal(items[0].category, 'india');
  assert.equal(items[0].source, 'The Hindu');
});

test('Google News: no &lt; or raw tags in description', () => {
  const gUrl = 'https://news.google.com/rss/headlines/section/geo/india';
  const items = parseItems(GOOGLE_NEWS_XML, 'india', gUrl);
  assert.equal(items.length, 1);
  const desc = items[0].description;
  assert.ok(!desc.includes('&lt;'), `entity leak: ${desc}`);
  assert.ok(!desc.includes('&gt;'), `entity leak: ${desc}`);
  assert.ok(!desc.includes('<a '),  `raw tag: ${desc}`);
});

test('Google News: " - Reuters" stripped from title', () => {
  const gUrl = 'https://news.google.com/rss/headlines/section/geo/india';
  const items = parseItems(GOOGLE_NEWS_XML, 'india', gUrl);
  assert.ok(!items[0].title.endsWith('Reuters'), `suffix not stripped: ${items[0].title}`);
});

test('filters out sponsored articles', () => {
  const items = parseItems(SPONSORED_XML, 'india', BASE_URL);
  assert.equal(items.length, 0);
});

test('falls back to title when description is too short/empty', () => {
  const items = parseItems(NO_DESC_XML, 'india', BASE_URL);
  assert.equal(items.length, 1);
  assert.equal(items[0].description, items[0].title);
});

test('returns empty array for empty XML', () => {
  const items = parseItems('<rss><channel></channel></rss>', 'india', BASE_URL);
  assert.deepEqual(items, []);
});

// The exact pattern from the bug screenshot: CDATA with entity-encoded Google News HTML
const AAJTAK_XML = `<rss><channel>
  <item>
    <title><![CDATA[Ronaldo ne bigada Portugal ka khel? - Aaj Tak News]]></title>
    <link>https://news.google.com/rss/articles/CBMi_AFBVV95cUxPMF9BUWpZQ0lpalI</link>
    <description><![CDATA[&lt;ol&gt;&lt;li&gt;&lt;a href="https://news.google.com/rss/articles/CBMi_AFBVV95cUxPMF9BUWpZQ0lpalI"&gt;Ronaldo ne bigada Portugal ka khel? Is diggaj ne live show mein kholi pol&lt;/a&gt;&amp;nbsp;&lt;font color="#6f6f6f"&gt;Aaj Tak News&lt;/font&gt;&lt;/li&gt;&lt;li&gt;&lt;a href="https://news.google.com/rss/articles/abc123"&gt;Portugal match controversy explained&lt;/a&gt;&amp;nbsp;&lt;font color="#6f6f6f"&gt;Hindustan Times&lt;/font&gt;&lt;/li&gt;&lt;/ol&gt;]]></description>
    <pubDate>Wed, 18 Jun 2025 04:49:00 +0000</pubDate>
  </item>
</channel></rss>`;

test('CDATA+entity-encoded (screenshot bug): no &lt; in description', () => {
  const gUrl = 'https://news.google.com/rss/headlines/section/topic/SPORTS';
  const items = parseItems(AAJTAK_XML, 'sports', gUrl);
  assert.equal(items.length, 1);
  const desc = items[0].description;
  assert.ok(!desc.includes('&lt;'),        `entity still in desc: ${desc}`);
  assert.ok(!desc.includes('&gt;'),        `entity still in desc: ${desc}`);
  assert.ok(!desc.includes('<ol>'),        `raw tag in desc: ${desc}`);
  assert.ok(!desc.includes('href='),       `html attr in desc: ${desc}`);
  assert.ok(!desc.includes('news.google'), `google url in desc: ${desc}`);
});

test('CDATA+entity-encoded: title has source suffix stripped', () => {
  const gUrl = 'https://news.google.com/rss/headlines/section/topic/SPORTS';
  const items = parseItems(AAJTAK_XML, 'sports', gUrl);
  assert.ok(!items[0].title.includes('Aaj Tak News'), `suffix not stripped: ${items[0].title}`);
});

test('CDATA+entity-encoded: description contains readable article text', () => {
  const gUrl = 'https://news.google.com/rss/headlines/section/topic/SPORTS';
  const items = parseItems(AAJTAK_XML, 'sports', gUrl);
  const desc = items[0].description;
  // After decoding: should contain the link text, not HTML structure
  assert.ok(desc.includes('Ronaldo') || desc === items[0].title,
    `expected readable text or title fallback, got: ${desc}`);
});

// ── Summary ───────────────────────────────────────────────────────────────────
console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
