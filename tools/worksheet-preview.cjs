// Local-only mail, Sheet and Drive adapters for the real worksheet service logic.
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'worksheet-service/Code.gs'), 'utf8');
const fixture = Buffer.from('%PDF-');
const iterator = items => ({ hasNext: () => items.length > 0, next: () => items.shift() });

function createService({ files, preview = false, now = () => Date.now() }) {
  const leads = [];
  const mail = [];
  const cache = new Map();
  const props = new Map();
  const filterFiles = names => iterator(names.map(name => ({
    getName: () => name,
    getMimeType: () => 'application/pdf',
    getSize: () => files.get(name).length,
    getBlob: () => ({ getBytes: () => files.get(name) }),
  })));
  const context = {
    Date: class extends Date { constructor() { super(now()); } static now() { return now(); } },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: key => props.get(key) ?? null, setProperty: (key, value) => props.set(key, value),
    }) },
    CacheService: { getScriptCache: () => ({
      get: key => cache.get(key), put: (key, value) => cache.set(key, value), remove: key => cache.delete(key),
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => ({ appendRow: row => leads.push(row) }) }), flush() {} },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail: (...args) => mail.push(args) },
    Utilities: {
      getUuid: () => preview ? (246810 - 100000).toString(16).padStart(8, '0') + randomUUID().slice(8) : randomUUID(),
      base64Encode: data => data.toString('base64'),
      base64EncodeWebSafe: data => data.toString('base64url'),
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (algorithm, value) => createHash(algorithm).update(value).digest(),
    },
    DriveApp: { getFolderById: () => ({
      getFiles: () => filterFiles([...files.keys()]),
      getFilesByName: name => filterFiles(files.has(name) ? [name] : []),
    }) },
    ContentService: { createTextOutput: text => ({ setMimeType: () => text }), MimeType: { JSON: 'application/json' } },
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  return { handle: contents => context.doPost({ postData: { contents } }), leads, mail, props, cache };
}

if (require.main === module) {
  const http = require('node:http');
  const dist = path.join(root, 'dist');
  const folder = path.join(root, '.tmp/worksheet-private-upload');
  const files = new Map(fs.readdirSync(folder).filter(name => name.endsWith('.pdf'))
    .map(name => [name, fs.readFileSync(path.join(folder, name))]));
  const service = createService({ files, preview: true });
  const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.pdf':'application/pdf','.xml':'application/xml','.txt':'text/plain'};
  const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control','no-store');
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'POST' && url.pathname === '/__worksheet-demo') {
      if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) {
        res.writeHead(403).end();
        return;
      }
      let body = '';
      for await (const part of req) {
        body += part;
        if (body.length > 1500) { res.writeHead(413).end(); return; }
      }
      res.writeHead(200, {'Content-Type':'application/json'}).end(service.handle(body));
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
    const file = path.resolve(dist, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(dist + path.sep)) { res.writeHead(404).end(); return; }
    fs.readFile(file, (error, bytes) => {
      if (error) { res.writeHead(404).end(); return; }
      res.writeHead(200, {'Content-Type':types[path.extname(file)] || 'application/octet-stream'});
      res.end(req.method === 'HEAD' ? undefined : bytes);
    });
  });
  server.listen(Number(process.env.WORKSHEET_PREVIEW_PORT || 4186), '127.0.0.1', () => {
    console.log('Local worksheet demo: http://127.0.0.1:' + server.address().port + '/?preview=1');
  });
}

module.exports = { createService, fixture };
