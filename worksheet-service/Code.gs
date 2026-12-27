// Standalone project. All file membership is confined to the configured private folder.
const FILE_KEY_ = /^class-(10|12)-(english-communication|english|hindi-b|hindi|mathematics|science|social-science|business-studies)-(paper-(?:[1-9]|10)|bank-[a-z0-9-]+)$/;

function doGet() {
  return worksheetJson_({ok: true, service: 'eduwave-worksheets', version: 1});
}

function doPost(event) {
  try {
    const raw = event?.postData?.contents;
    if (typeof raw !== 'string' || raw.length > 1500) return worksheetError_('Invalid request.');
    const body = JSON.parse(raw);
    if (body?.action === 'unlock') return unlock_(body);
    if (body?.action === 'download') return download_(body);
    return worksheetError_('Invalid request.');
  } catch (_) {
    return worksheetError_('The worksheet service is unavailable. Try again later.');
  }
}

function unlock_(body) {
  const email = field_(body.email, 254).toLowerCase();
  const phone = field_(body.phone, 24);
  const city = field_(body.city, 80);
  if (body.guardian !== true || !/^[\w.%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(email) ||
      !/^\+?[0-9][0-9 ()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, '')) ||
      !/^[\p{L}\p{M}][\p{L}\p{M} .'-]+$/u.test(city)) {
    return worksheetError_('Enter a valid guardian email, phone and city.');
  }
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(2500)) return worksheetError_('Library busy. Try again shortly.');
  try {
    if (!rate_(cache, 'unlock', 40)) return worksheetError_('Library busy. Try again in a minute.');
    const items = items_(props, cache);
    if (!items.length) return worksheetError_('The extended library is not open yet.');
    const sheet = SpreadsheetApp.openById(props.getProperty('LEADS_SHEET_ID')).getSheetByName('Worksheet Leads');
    sheet.appendRow([new Date(), literal_(email), literal_(phone), literal_(city), body.updates === true, 'guardian-v1']);
    SpreadsheetApp.flush();
    const token = Utilities.getUuid() + Utilities.getUuid();
    cache.put('grant:' + token, 'yes', 1800);
    return worksheetJson_({ok: true, token, items});
  } finally { lock.releaseLock(); }
}

function download_(body) {
  const token = field_(body.token, 72);
  const key = field_(body.key, 120);
  const cache = CacheService.getScriptCache();
  if (!/^[a-f0-9-]{72}$/.test(token) || cache.get('grant:' + token) !== 'yes') {
    return worksheetError_('Access has expired. Reload and unlock the library again.');
  }
  if (!FILE_KEY_.test(key)) return worksheetError_('Paper not found.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(2500)) return worksheetError_('Library busy. Try again shortly.');
  try {
    if (!rate_(cache, 'download:' + token, 15)) return worksheetError_('Please wait a minute before downloading again.');
  } finally { lock.releaseLock(); }
  const props = PropertiesService.getScriptProperties();
  const files = folder_(props).getFilesByName(key + '.pdf');
  if (!files.hasNext()) return worksheetError_('Paper not found.');
  const file = files.next();
  if (files.hasNext() || !validFile_(file)) return worksheetError_('Paper not available.');
  return worksheetJson_({ok: true, data: Utilities.base64Encode(file.getBlob().getBytes())});
}

function items_(props, cache) {
  const saved = cache.get('catalog');
  if (saved) return JSON.parse(saved);
  const files = folder_(props).getFiles();
  const items = [];
  const seen = new Set();
  while (files.hasNext()) {
    const file = files.next();
    const name = file.getName();
    if (!name.endsWith('.pdf') || !validFile_(file)) continue;
    const key = name.slice(0, -4);
    const match = FILE_KEY_.exec(key);
    if (!match || seen.has(key)) throw Error('Check the private upload filenames.');
    seen.add(key);
    const [, grade, subject, type] = match;
    const title = type.startsWith('paper-') ? 'Download Paper ' + type.slice(6)
      : 'Download question bank: ' + type.slice(5).replace(/-/g, ' ');
    items.push({key, grade, subject, title});
  }
  items.sort((a,b) => a.key.localeCompare(b.key, 'en', {numeric: true}));
  cache.put('catalog', JSON.stringify(items), 300);
  return items;
}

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
