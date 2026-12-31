const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../lead-count/Code.gs'), 'utf8');
const id = 'd7e4cda7-b820-478f-8c29-277e9be0ad17';

function collector({ available = true, initialized = true } = {}) {
  const responses = [];
  const writes = [];
  let locked = false;
  let exists = initialized;
  const range = {
    setValues: values => writes.push(JSON.parse(JSON.stringify(values))),
    setNumberFormat: () => {},
    getValues: () => [['Received at', 'Source', 'Response ID']],
    createTextFinder: value => ({
      matchEntireCell(exact) {
        assert.equal(exact, true);
        return { findNext: () => responses.find(row => row[2] === value) };
      },
    }),
  };
  const sheet = {
    getRange: () => range,
    getRangeList: () => sheet,
    setBackground: () => sheet,
    setFontColor: () => sheet,
    setFontWeight: () => sheet,
    setColumnWidths: () => sheet,
    setColumnWidth: () => sheet,
    setFrozenRows: () => sheet,
    getLastRow: () => 8 + responses.length,
    appendRow(row) {
      assert.equal(locked, true);
      responses.push(row);
    },
  };
  range.setBackground = sheet.setBackground;

  const scope = vm.createContext({
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: body => ({ setMimeType: () => JSON.parse(body) }),
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'private-workbook' }) },
    SpreadsheetApp: {
      openById: () => ({
        getSheetByName: name => {
          assert.equal(name, 'Lead Count');
          return exists ? sheet : null;
        },
        insertSheet: () => {
          exists = true;
          return sheet;
        },
      }),
      flush: () => assert.equal(locked, true),
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => (locked = available),
        releaseLock: () => { locked = false; },
      }),
    },
  });

  vm.runInContext(script, scope);
  return {
    responses, writes,
    setup: scope.setupLeadCount,
    post: input => scope.doPost({ postData: { contents: JSON.stringify(input) } }),
  };
}

test('initializes the Lead Count tab with one total and an event log', () => {
  const { setup, writes } = collector({ initialized: false });
  setup();
  setup();
  assert.deepEqual(writes, [[
    ['Source', 'Lead count'],
    ['Instagram', '=COUNTIF(B9:B,A2)'],
    ['Google', '=COUNTIF(B9:B,A3)'],
    ['Friend or family', '=COUNTIF(B9:B,A4)'],
    ['Other', '=COUNTIF(B9:B,A5)'],
    ['Total', '=SUM(B2:B5)'],
  ], [['Received at', 'Source', 'Response ID']]]);
});

test('records an allowlisted source and counts a retried response only once', () => {
  const { post, responses } = collector();
  assert.equal(post({ id, source: 'Instagram' }).ok, true);
  assert.equal(post({ id, source: 'Instagram' }).ok, true);
  assert.equal(responses.length, 1);
  assert.deepEqual(Array.from(responses[0]).slice(1), ['Instagram', id]);
});

test('rejects unknown categories, extra data and a busy or uninitialized sheet', () => {
  const { post, responses } = collector();
  assert.equal(post({ id, source: '=SUM(1,2)' }).ok, false);
  assert.equal(post({ id, source: 'Google', email: 'sample@example.test' }).ok, false);
  assert.equal(post({ id: 'bad-id', source: 'Google' }).ok, false);
  assert.equal(post(null).ok, false);
  assert.equal(responses.length, 0);
  assert.equal(collector({ available: false }).post({ id, source: 'Other' }).ok, false);
  assert.equal(collector({ initialized: false }).post({ id, source: 'Other' }).ok, false);
});
