// Explicit public-file allowlist: never publish source, tests, Sheet data or credentials.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const sha256 = (content) => createHash('sha256').update(content).digest('hex');
// Source modules are authoritative; compile before packaging the public artifact.
require('../tools/build.cjs').build({ frontendOnly: true });
const out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true }); // Fixed project-owned build directory only.
fs.mkdirSync(out, { recursive: true });
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
// A new page must load its matching assets even in a browser with the old site cached.
for (const [source, attribute] of [['style.css', 'href'], ['script.js', 'src']]) {
  const content = fs.readFileSync(path.join(root, source));
  const { name, ext } = path.parse(source);
  const filename = `${name}.${sha256(content).slice(0, 12)}${ext}`;
  const reference = `${attribute}="${source}"`;
  if (!html.includes(reference)) throw new Error(`Missing release asset reference: ${source}`);
  html = html.replace(reference, `${attribute}="${filename}"`);
  fs.writeFileSync(path.join(out, filename), content);
}
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.cpSync(path.join(root, 'images'), path.join(out, 'images'), { recursive: true });
const samples = require('../src/features/worksheets/catalog.cjs').publicSamples();
for (const file of samples) {
  const source = path.join(root, file);
  if (!fs.lstatSync(source).isFile()) throw new Error(`Invalid public sample: ${file}`);
  const target = path.join(out, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}
fs.writeFileSync(path.join(out, '.nojekyll'), '');
fs.writeFileSync(path.join(out, 'healthz'), 'ok\n');
const hashes = {};
function inventory(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) inventory(file);
    else hashes[path.relative(out, file).replaceAll('\\', '/')] = sha256(fs.readFileSync(file));
  }
}
inventory(out);
fs.writeFileSync(path.join(out, 'release.json'), JSON.stringify({
  revision: process.env.GITHUB_SHA || 'local', files: hashes
}, null, 2));
console.log(`Built ${Object.keys(hashes).length} public files into dist.`);
