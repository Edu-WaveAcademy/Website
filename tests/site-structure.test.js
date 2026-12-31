const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('style.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const script = fs.readFileSync('script.js', 'utf8');
const learningController = fs.readFileSync('src/features/learning/controller.cjs', 'utf8');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
const missingAnchors = [...new Set(anchors.filter((anchor) => !ids.includes(anchor)))];

assert.deepEqual(duplicates, [], `duplicate IDs: ${duplicates.join(', ')}`);
assert.deepEqual(missingAnchors, [], `missing anchors: ${missingAnchors.join(', ')}`);
assert.equal([...css].reduce((balance, character) => balance + (character === '{') - (character === '}'), 0), 0, 'CSS braces must balance');
const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? '';
assert.match(title, /Eduwave Academy/);
assert.match(title, /Sample Papers and Maths Practice/);
assert.match(html, /data-launch-activity="abacus-represent"/, 'library must launch the digital Soroban');
assert.match(html, /data-launch-activity="number-flash"/, 'library must launch number flash');
assert.match(html, /soroban-legend/, 'Soroban worksheet must explain engaged and resting beads');
assert.match(html, /Open practice is temporary/, 'public practice privacy must be clear');
assert.doesNotMatch(html, /parent portal|academy login|admin-app|parent-app/i, 'public shell must not expose parent/admin portal');
assert.doesNotMatch(html.replace('Ask about trial classes', ''), /trial class/i, 'only the welcome link should mention trial classes');
assert.match(script, /createLearningSite/, 'published frontend must use the standalone student application entry');
assert.match(script, /generateSorobanChallenge/, 'published frontend must include the deterministic Soroban generator');
assert.match(script, /finishGap/, 'published frontend must include the prompt drill state machine');
assert.doesNotMatch(script, /script\.google\.com\/macros|localStorage|sessionStorage|adminDashboard|parentDashboard/, 'published practice bundle must not include portal/backend integrations');
assert.doesNotMatch(learningController, /localStorage|sessionStorage|fetch\s*\(|api\s*\(/, 'learning controller must not persist or call a backend');

console.log(`Student practice structure passed: ${ids.length} unique IDs, valid anchors, balanced CSS, two interactive activities, no portal surface.`);
