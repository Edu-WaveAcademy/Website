const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {randomUUID} = require('node:crypto');

const key = 'class-10-mathematics-paper-3';
const leads = [];
const store = new Map();
const file = {
  getName: () => key + '.pdf',
  getMimeType: () => 'application/pdf',
  getSize: () => 5,
  getBlob: () => ({getBytes: () => Buffer.from('%PDF-')}),
};
function iterator(array) {
  return {hasNext: () => array.length > 0, next: () => array.shift()};
}
const mock = {
  PropertiesService: {getScriptProperties: () => ({getProperty: key => key})},
  CacheService: {getScriptCache: () => ({get: key => store.get(key), put: (key, value) => store.set(key, value)})},
  LockService: {getScriptLock: () => ({tryLock: () => true, releaseLock() {}})},
  SpreadsheetApp: {openById: () => ({getSheetByName: () => ({appendRow: row => leads.push(row)})}), flush() {}},
  Utilities: {getUuid: randomUUID, base64Encode: data => data.toString('base64')},
  DriveApp: {getFolderById: () => ({
    getFiles: () => iterator([file]),
    getFilesByName: name => iterator(name === file.getName() ? [file] : []),
  })},
  ContentService: {createTextOutput: text => ({setMimeType: () => text}), MimeType: {JSON: 'application/json'}},
};
vm.createContext(mock);
vm.runInContext(fs.readFileSync('worksheet-service/Code.gs', 'utf8'), mock);
const call = body => JSON.parse(mock.doPost({postData: {contents: JSON.stringify(body)}}));
const details = {action: 'unlock', guardian: true, email: 'guardian@example.invalid', phone: '+91 1234567890', city: 'New Delhi'};
assert.equal(call({action: 'download', key, token: randomUUID() + randomUUID()}).ok, false);
assert.equal(call({...details, city: '=1+1'}).ok, false);
assert.equal(call({...details, guardian: false}).ok, false);
assert.equal(leads.length, 0);
const grant = call(details);
assert.equal(grant.ok, true);
assert.equal(leads.length, 1);
assert.equal(leads[0][2], "'+91 1234567890");
assert.equal(leads[0][4], false);
assert.deepEqual(grant.items.map(item => item.key), [key]);
assert.equal(call({action: 'download', token: grant.token, key: '../secrets'}).ok, false);
assert.equal(Buffer.from(call({action: 'download', token: grant.token, key}).data, 'base64').toString(), '%PDF-');
store.delete('grant:' + grant.token);
assert.equal(call({action: 'download', token: grant.token, key}).ok, false);
console.log('Worksheet service: consent, literal recording, missing/expired grant denial, allowlisted PDF and no private IDs.');
