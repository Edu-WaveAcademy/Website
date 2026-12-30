const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createService, fixture } = require('../tools/worksheet-preview.cjs');
const visible = ['class-10-science-paper-3', 'class-10-science-paper-4', 'class-10-english-communication-paper-5'];
const hidden = ['class-10-science-paper-5', 'class-10-science-bank-life-processes'];
const base = { action:'requestCode', email:'Test.Student+tag@gmail.com' };

function setup(now) {
  const service = createService({ files:new Map([...visible,...hidden].map(key => [key + '.pdf', fixture])), preview:true, now });
  return {...service, call: body => JSON.parse(service.handle(JSON.stringify(body)))};
}

test('students can verify Gmail without other details; verification creates a minimal lead and scoped access', () => {
  const {call, leads, mail} = setup();
  assert.equal(call({action:'unlock', ...base, email:'person@example.org'}).ok, false);
  assert.equal(call({...base, action:'unlock'}).ok, false);
  assert.equal(call({...base, email:'test@gmail.com.example.org'}).ok, false);
  assert.equal(mail.length, 0);
  const issued = call({...base, phone:'+91 1234567890', city:'New Delhi', updates:true});
  assert.equal(issued.ok, true);
  assert.deepEqual(Object.keys(issued).sort(), ['challenge','ok']);
  assert.equal(mail[0][0], 'test.student+tag@gmail.com');
  assert.match(mail[0][2], /246810/);
  assert.equal(leads.length, 0);
  assert.equal(call({...base,email:'teststudent@gmail.com'}).ok, false);
  assert.equal(call({action:'download', key:visible[0]}).ok, false);
  assert.equal(call({action:'verifyCode', challenge:issued.challenge, code:'111111'}).ok, false);
  assert.equal(leads.length, 0);
  const grant = call({action:'verifyCode', challenge:issued.challenge, code:'246810'});
  assert.equal(grant.ok, true);
  assert.equal(leads.length, 1);
  assert.deepEqual(Array.from(leads[0].slice(1)), ["'test.student+tag@gmail.com", '', '', false, 'worksheet-v2-gmail']);
  assert.deepEqual(grant.items.map(item => item.key).sort(), [...visible].sort());
  assert.equal(call({action:'verifyCode', challenge:issued.challenge, code:'246810'}).ok, false);
  assert.equal(leads.length, 1);
  for (const key of hidden) assert.equal(call({action:'download', token:grant.token, key}).ok, false);
  assert.equal(Buffer.from(call({action:'download', token:grant.token, key:visible[0]}).data, 'base64').toString(), '%PDF-');
});

test('codes expire and are consumed after five incorrect guesses', () => {
  let now = Date.now();
  const {call, leads} = setup(() => now);
  const first = call(base);
  for (let i = 0; i < 5; i++) assert.equal(call({action:'verifyCode',challenge:first.challenge,code:'111111'}).ok, false);
  assert.equal(call({action:'verifyCode',challenge:first.challenge,code:'246810'}).ok, false);
  const second = call({...base,email:'different@gmail.com'});
  now += 600001;
  assert.equal(call({action:'verifyCode',challenge:second.challenge,code:'246810'}).ok, false);
  assert.equal(leads.length, 0);
});

test('changing the release list governs the catalog and checks existing grants on every download', () => {
  const {call, props, cache} = setup();
  const issued = call(base);
  const grant = call({action:'verifyCode',challenge:issued.challenge,code:'246810'});
  assert.equal(grant.ok, true);
  props.set('WORKSHEET_RELEASE_KEYS', hidden[0]);
  assert.equal(call({action:'download',token:grant.token,key:visible[0]}).ok, false);
  assert.equal(call({action:'download',token:grant.token,key:hidden[0]}).ok, true);
  const next = call({...base,email:'other@gmail.com'});
  assert.deepEqual(call({action:'verifyCode',challenge:next.challenge,code:'246810'}).items.map(item => item.key), [hidden[0]]);
  cache.delete('worksheet-v2-grant:' + grant.token);
  assert.equal(call({action:'download',token:grant.token,key:hidden[0]}).ok, false);
});
