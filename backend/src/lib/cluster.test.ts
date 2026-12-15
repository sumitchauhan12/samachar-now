import assert from 'node:assert/strict';
import { storyTokens, sameStory, clusterTitles } from './cluster';

let passed = 0, failed = 0;
function test(name: string, fn: () => void) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (e) { console.error(`  ✗ ${name}\n    ${(e as Error).message}`); failed++; }
}
console.log('\ncluster');

test('tokens drop stopwords and normalise nukta', () => {
  const t = storyTokens('ज़मीन पर गिरा विमान, 12 लोगों की मौत');
  assert.ok(t.has('जमीन'));
  assert.ok(!t.has('पर'));
  assert.ok(t.has('12'));
});

test('same story, different wording, matches', () => {
  const a = storyTokens('विराट कोहली ने वनडे में 52वां शतक लगाया, भारत ने दक्षिण अफ्रीका को हराया');
  const b = storyTokens('कोहली का 52वां वनडे शतक, भारत ने दक्षिण अफ्रीका को 5 विकेट से हराया');
  assert.ok(sameStory(a, b));
});

test('different stories about the same person do not match', () => {
  const a = storyTokens('प्रधानमंत्री मोदी ने वाराणसी में नए एयरपोर्ट टर्मिनल का उद्घाटन किया');
  const b = storyTokens('प्रधानमंत्री मोदी ने जी-20 सम्मेलन में तीन नई पहलें प्रस्तावित कीं');
  assert.ok(!sameStory(a, b));
});

test('clusterTitles groups transitively', () => {
  const g = clusterTitles([
    'उत्तराखंड में भूस्खलन से केदारनाथ हाईवे बंद, सैकड़ों यात्री फंसे',
    'केदारनाथ हाईवे भूस्खलन के बाद बंद, उत्तराखंड में यात्री फंसे',
    'शेयर बाजार में सेंसेक्स 800 अंक उछला, निफ्टी नए रिकॉर्ड पर',
  ]);
  assert.equal(g.length, 2);
  assert.ok(g.some((x) => x.length === 2));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
