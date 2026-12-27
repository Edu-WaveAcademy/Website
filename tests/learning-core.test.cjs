const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const contract = require('../src/features/learning/activity-contract.cjs');
const drill = require('../src/features/learning/drill-engine.cjs');
const { createRandom } = require('../src/features/learning/prng.cjs');
const { generateNumberSequence, generateSorobanChallenge } = require('../src/features/learning/problem-generator.cjs');
const soroban = require('../src/features/learning/soroban.cjs');

const fixtures = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/activity-config-contract.json'), 'utf8'));

test('activity configs strictly accept supported versioned shapes and reject malformed fixtures', () => {
  for (const fixture of fixtures.valid) {
    assert.deepEqual(contract.validateActivityConfig(fixture.activityType, fixture.config), fixture.config);
  }
  for (const fixture of fixtures.invalid) {
    assert.throws(() => contract.validateActivityConfig(fixture.activityType, fixture.config));
  }
  assert.throws(() => contract.validateActivityConfig('unregistered', {}), /Unsupported activity type/);
  assert.deepEqual(contract.defaultActivityConfig('abacus-represent'), {
    schemaVersion: 1, rods: 5, targetCount: 5, showValue: false,
  });
});

test('seeded random stream is reproducible and integer bounds are inclusive', () => {
  const first = createRandom(92017), second = createRandom(92017);
  assert.deepEqual(Array.from({ length: 20 }, () => first.next()), Array.from({ length: 20 }, () => second.next()));
  const bounded = createRandom(41);
  for (let index = 0; index < 100; index += 1) assert.ok(bounded.integer(2, 4) >= 2 && bounded.integer(2, 4) <= 4);
  assert.throws(() => createRandom(Number.NaN), /finite/);
  assert.throws(() => createRandom(1).integer(3, 2), /ordered integers/);
});

test('Soroban values, real cascading bead moves, reset, and range rejection are consistent', () => {
  let board = soroban.createBoard(4);
  board = soroban.setValue(board, 947);
  assert.equal(soroban.getValue(board), 947);
  assert.deepEqual(board.rods[3], { heaven: true, earth: 2 });
  // Clicking the top engaged earth bead pulls both engaged earth beads down (-2).
  board = soroban.moveEarthBead(board, 3, 0);
  assert.equal(soroban.getValue(board), 945);
  assert.deepEqual(board.rods[3], { heaven: true, earth: 0 });
  // Clicking the 3rd resting earth bead pushes beads 1, 2, and 3 up together (+3).
  board = soroban.moveEarthBead(board, 3, 2);
  assert.equal(soroban.getValue(board), 948);
  assert.deepEqual(board.rods[3], { heaven: true, earth: 3 });
  // Clicking the 2nd of 3 engaged earth beads pulls beads 2 and 3 down together (-2).
  board = soroban.moveEarthBead(board, 3, 1);
  assert.equal(soroban.getValue(board), 946);
  assert.deepEqual(board.rods[3], { heaven: true, earth: 1 });
  // Clicking the 4th resting bead pushes beads 2, 3, and 4 up together (+3).
  board = soroban.moveEarthBead(board, 3, 3);
  assert.equal(soroban.getValue(board), 949);
  assert.deepEqual(board.rods[3], { heaven: true, earth: 4 });
  board = soroban.toggleHeavenBead(board, 3);
  assert.equal(soroban.getValue(board), 944);
  assert.equal(soroban.getValue(soroban.reset(board)), 0);
  assert.equal(soroban.getValue(soroban.setValue(soroban.createBoard(13), 9999999999999)), 9999999999999);
  assert.throws(() => soroban.setValue(soroban.createBoard(2), 100), /does not fit/);
  assert.throws(() => soroban.createBoard(1), /between 2 and 13/);
});

test('Soroban challenges replay through legal bead operations, support digit ranges, and preserve seeded output', () => {
  const config = contract.defaultActivityConfig('abacus-represent');
  const first = generateSorobanChallenge(config, 777);
  const second = generateSorobanChallenge(config, 777);
  assert.deepEqual(first, second);
  assert.equal(first.targets.length, config.targetCount);
  for (const challenge of first.targets) {
    assert.ok(challenge.target >= 10 && challenge.target <= 99999);
    let board = soroban.createBoard(config.rods);
    for (const move of challenge.moves) {
      board = move.type === 'heaven'
        ? soroban.toggleHeavenBead(board, move.rodIndex)
        : soroban.moveEarthBead(board, move.rodIndex, move.beadIndex);
      assert.equal(soroban.getValue(board), move.valueAfter);
    }
    assert.equal(soroban.getValue(board), challenge.target);
  }
  const twoDigit = generateSorobanChallenge(config, 42, { digits: 2 });
  assert.ok(twoDigit.targets.every((entry) => entry.target >= 10 && entry.target <= 99));
  assert.throws(() => generateSorobanChallenge(config, 42, { digits: 6 }), /digits must be an integer/);
});

test('number sequence generation is seeded, bounded, and respects negative-number setting', () => {
  const config = { ...contract.defaultActivityConfig('number-flash'), promptCount: 12, digits: 2, allowNegative: true };
  const first = generateNumberSequence(config, 32), second = generateNumberSequence(config, 32);
  assert.deepEqual(first, second);
  assert.equal(first.items.length, 12);
  assert.ok(first.items.every((item) => Number.isInteger(item) && Math.abs(item) <= 99));
  assert.equal(first.answer, first.items.reduce((total, value) => total + value, 0));
  const positive = generateNumberSequence({ ...config, allowNegative: false }, 19);
  assert.ok(positive.items.every((item) => item >= 0));
});

test('drill uses an explicit blank gap, pauses without advancing, and checks one answer', () => {
  let state = drill.start(drill.createDrill([4, 4]), 2);
  assert.equal(state.phase, 'countdown');
  state = drill.tickCountdown(state);
  assert.equal(state.countdown, 1);
  state = drill.pause(state);
  assert.equal(state.phase, 'paused');
  state = drill.resume(state);
  assert.equal(state.phase, 'countdown');
  state = drill.tickCountdown(state);
  assert.deepEqual([state.phase, state.current], ['presenting', 4]);
  state = drill.finishPrompt(state);
  assert.deepEqual([state.phase, state.current], ['gap', null]);
  state = drill.finishGap(state);
  assert.deepEqual([state.phase, state.current], ['presenting', 4]);
  state = drill.finishPrompt(state);
  assert.equal(state.phase, 'gap');
  state = drill.finishGap(state);
  assert.equal(state.phase, 'awaiting_answer');
  state = drill.submitAnswer(state, 8);
  assert.deepEqual(state.result, { answer: 8, expected: 8, correct: true, score: 2, total: 2 });
  assert.equal(drill.reset(state).phase, 'idle');
  assert.throws(() => drill.submitAnswer(state, 8), /not valid/);
});

test('drill wrong answers and non-integer answers are explicit', () => {
  let state = drill.start(drill.createDrill([5, -2]), 0);
  state = drill.finishPrompt(state);
  state = drill.finishGap(state);
  state = drill.finishPrompt(state);
  state = drill.finishGap(state);
  assert.equal(state.phase, 'awaiting_answer');
  assert.throws(() => drill.submitAnswer(state, 3.5), /whole number/);
  assert.equal(drill.submitAnswer(state, 1).result.correct, false);
});
