// Standalone project. All file membership is confined to the configured private folder.
const FILE_KEY_ = /^class-(10|12)-(english-communication|english|hindi-b|hindi|mathematics|science|social-science|business-studies)-(paper-(?:[1-9]|10)|bank-[a-z0-9-]+)$/;
const INITIAL_RELEASE_ = {
  '10-english': [3, 4], '10-english-communication': [5, 6],
  '10-hindi': [3, 4], '10-hindi-b': [3, 4], '10-mathematics': [3, 4],
  '10-science': [3, 4], '10-social-science': [3, 4],
  '12-business-studies': [3, 4], '12-english': [3, 4],
};

function doGet() {
  return worksheetJson_({ok: true, service: 'eduwave-worksheets', version: 2});
}

function doPost(event) {
  try {
    const raw = event?.postData?.contents;
    if (typeof raw !== 'string' || raw.length > 1500) return worksheetError_('Invalid request.');
    const body = JSON.parse(raw);
    if (body?.action === 'requestCode') return requestCode_(body);
    if (body?.action === 'verifyCode') return verifyCode_(body);
    if (body?.action === 'download') return download_(body);
    return worksheetError_('Invalid request.');
  } catch (_) {
    return worksheetError_('The worksheet service is unavailable. Try again later.');
  }
}

function requestCode_(body) {
  const email = field_(body.email, 254).toLowerCase();
  if (!/^[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+[\w.\-]+)?@gmail\.com$/.test(email)) {
    return worksheetError_('Enter your Gmail address (ending in @gmail.com).');
  }
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  const inbox = email.split('@')[0].split('+')[0].replace(/\./g, '');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(2500)) return worksheetError_('Library busy. Try again shortly.');
  try {
    if (cache.get('mail-cooldown:' + inbox)) return worksheetError_('Wait two minutes before requesting another code.');
    // Bound mail volume across all recipients so public requests cannot consume the entire account quota.
    const day = new Date().toISOString().slice(0, 10);
    const counter = JSON.parse(props.getProperty('WORKSHEET_MAIL_COUNT') || '{}');
    const sent = counter.day === day ? counter.sent : 0;
    if (sent >= 40 || MailApp.getRemainingDailyQuota() <= 10) {
      return worksheetError_('Code delivery is unavailable right now. The free papers are still available.');
    }
    const challenge = Utilities.getUuid();
    const number = parseInt(Utilities.getUuid().slice(0, 8), 16);
    const code = String(100000 + number % 900000);
    const pending = {email,
      digest: codeDigest_(challenge, code), expires: Date.now() + 600000, attempts: 0};
    props.setProperty('WORKSHEET_MAIL_COUNT', JSON.stringify({day, sent: sent + 1}));
    cache.put('mail-cooldown:' + inbox, 'yes', 120);
    MailApp.sendEmail(email, 'Your Eduwave worksheet code', 'Your code is ' + code + '. It expires in 10 minutes. If you did not request it, ignore this email.');
    const superseded = cache.get('mail-latest:' + inbox);
    if (superseded) cache.remove('code:' + superseded);
    cache.put('code:' + challenge, JSON.stringify(pending), 600);
    cache.put('mail-latest:' + inbox, challenge, 600);
    return worksheetJson_({ok: true, challenge});
  } finally { lock.releaseLock(); }
}

function verifyCode_(body) {
  const challenge = field_(body.challenge, 36);
  const code = field_(body.code, 6);
  if (!/^[a-f0-9-]{36}$/.test(challenge) || !/^\d{6}$/.test(code)) return worksheetError_('Enter the six-digit code.');
  const cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(2500)) return worksheetError_('Library busy. Try again shortly.');
  try {
    const key = 'code:' + challenge;
    const record = cache.get(key);
    if (!record) return worksheetError_('This code is no longer active. Request a new one.');
    const pending = JSON.parse(record);
    const ttl = Math.ceil((pending.expires - Date.now()) / 1000);
    if (ttl <= 0 || pending.attempts >= 5) {
      cache.remove(key);
      return worksheetError_('This code is no longer active. Request a new one.');
    }
    if (pending.digest !== codeDigest_(challenge, code)) {
      pending.attempts += 1;
      if (pending.attempts >= 5) cache.remove(key);
      else cache.put(key, JSON.stringify(pending), ttl);
      return worksheetError_(pending.attempts >= 5 ? 'Too many attempts. Request a new code.' : 'That code does not match.');
    }
    const props = PropertiesService.getScriptProperties();
    const items = items_(props, cache);
    if (!items.length) return worksheetError_('The extended library is not open yet.');
    const sheet = SpreadsheetApp.openById(props.getProperty('LEADS_SHEET_ID')).getSheetByName('Worksheet Leads');
    cache.remove(key);
    sheet.appendRow([new Date(), literal_(pending.email), '', '', false, 'worksheet-v2-gmail']);
    SpreadsheetApp.flush();
    const token = Utilities.getUuid() + Utilities.getUuid();
    cache.put('worksheet-v2-grant:' + token, 'yes', 1800);
    return worksheetJson_({ok: true, token, items});
  } finally { lock.releaseLock(); }
}

function download_(body) {
  const token = field_(body.token, 72);
  const key = field_(body.key, 120);
  const cache = CacheService.getScriptCache();
  if (!/^[a-f0-9-]{72}$/.test(token) || cache.get('worksheet-v2-grant:' + token) !== 'yes') {
    return worksheetError_('Access has expired. Reload and unlock the library again.');
  }
  const props = PropertiesService.getScriptProperties();
  if (!releaseKeys_(props).has(key)) return worksheetError_('Paper not available.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(2500)) return worksheetError_('Library busy. Try again shortly.');
  try {
    if (!rate_(cache, 'download:' + token, 15)) return worksheetError_('Please wait a minute before downloading again.');
  } finally { lock.releaseLock(); }
  const files = folder_(props).getFilesByName(key + '.pdf');
  if (!files.hasNext()) return worksheetError_('Paper not found.');
  const file = files.next();
  if (files.hasNext() || !validFile_(file)) return worksheetError_('Paper not available.');
  return worksheetJson_({ok: true, data: Utilities.base64Encode(file.getBlob().getBytes())});
}

function items_(props, cache) {
  const allowed = releaseKeys_(props);
  const cacheKey = 'v2-catalog:' + digest_([...allowed].sort().join(','));
  const saved = cache.get(cacheKey);
  if (saved) return JSON.parse(saved);
  const files = folder_(props).getFiles();
  const items = [];
  const seen = new Set();
  while (files.hasNext()) {
    const file = files.next();
    const name = file.getName();
    if (!name.endsWith('.pdf') || !validFile_(file)) continue;
    const key = name.slice(0, -4);
    if (!allowed.has(key)) continue;
    const match = FILE_KEY_.exec(key);
    if (!match || seen.has(key)) throw Error('Check the private upload filenames.');
    seen.add(key);
    const [, grade, subject, type] = match;
    const title = type.startsWith('paper-') ? 'Download Paper ' + type.slice(6)
      : 'Download question bank: ' + type.slice(5).replace(/-/g, ' ');
    items.push({key, grade, subject, title});
  }
  items.sort((a,b) => a.key.localeCompare(b.key, 'en', {numeric: true}));
  cache.put(cacheKey, JSON.stringify(items), 300);
  return items;
}

function releaseKeys_(props) {
  const configured = props.getProperty('WORKSHEET_RELEASE_KEYS');
  const values = configured === null
    ? Object.entries(INITIAL_RELEASE_).flatMap(([subject, papers]) => papers.map(n => 'class-' + subject + '-paper-' + n))
    : configured.split(/[\s,]+/).filter(Boolean);
  if (values.some(key => !FILE_KEY_.test(key))) throw Error('Invalid worksheet release keys.');
  return new Set(values);
}
function digest_(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value));
}
function codeDigest_(challenge, code) { return digest_(challenge + ':' + code); }

function folder_(props) { return DriveApp.getFolderById(props.getProperty('WORKSHEETS_FOLDER_ID')); }
function validFile_(file) {
  return file.getMimeType() === 'application/pdf' && file.getSize() > 0 && file.getSize() <= 8000000;
}
function field_(value, max) {
  return typeof value === 'string' && value.length <= max ? value.trim() : '';
}
function literal_(value) { return "'" + value; }
function rate_(cache, key, max) {
  const bucket = key + ':' + Math.floor(Date.now()/60000);
  const count = Number(cache.get(bucket) || 0);
  if (count >= max) return false;
  cache.put(bucket, String(count + 1), 120);
  return true;
}
function worksheetError_(message) { return worksheetJson_({ok: false, message}); }
function worksheetJson_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
