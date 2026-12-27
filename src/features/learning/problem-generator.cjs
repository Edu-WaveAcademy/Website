const { validateActivityConfig } = require('./activity-contract.cjs');
const { createRandom } = require('./prng.cjs');
const soroban = require('./soroban.cjs');

function generateSorobanChallenge(config, seed, options = {}) {
  const settings = validateActivityConfig('abacus-represent', config);
  const random = createRandom(seed);
  const requestedDigits = options.digits;
  if (requestedDigits !== undefined && (!Number.isInteger(requestedDigits) || requestedDigits < 1 || requestedDigits > settings.rods)) {
    throw new RangeError(`digits must be an integer from 1 to ${settings.rods}.`);
  }
  let previousTarget = null;
  const targets = Array.from({ length: settings.targetCount }, () => {
    let target = 0;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const targetDigits = requestedDigits !== undefined
        ? requestedDigits
        : random.integer(Math.min(2, settings.rods), settings.rods);
      const min = targetDigits === 1 ? 1 : 10 ** (targetDigits - 1);
      const max = 10 ** targetDigits - 1;
      target = random.integer(min, max);
      if (target !== previousTarget || max === min) break;
    }
    previousTarget = target;
    const moves = stepsForTarget(settings.rods, target);
    return Object.freeze({ target, moves: Object.freeze(moves.map((move) => Object.freeze(move))) });
  });

  return Object.freeze({
    seed: Number(seed) >>> 0,
    targets: Object.freeze(targets),
  });
}

function stepsForTarget(rodCount, target) {
  let board = soroban.createBoard(rodCount);
  const digits = String(target).padStart(rodCount, '0');
  const moves = [];
  for (let rodIndex = 0; rodIndex < rodCount; rodIndex += 1) {
    const amount = Number(digits[rodIndex]);
    if (amount >= 5) {
      board = soroban.toggleHeavenBead(board, rodIndex);
      moves.push({ type: 'heaven', rodIndex, valueAfter: soroban.getValue(board) });
    }
    const earthCount = amount % 5;
    if (earthCount > 0) {
      const beadIndex = earthCount - 1;
      board = soroban.moveEarthBead(board, rodIndex, beadIndex);
      moves.push({ type: 'earth', rodIndex, beadIndex, valueAfter: soroban.getValue(board) });
    }
  }
  return moves;
}

function generateNumberSequence(config, seed) {
  const settings = validateActivityConfig('number-flash', config);
  const random = createRandom(seed);
  const maximumMagnitude = 10 ** settings.digits - 1;
  const items = Array.from({ length: settings.promptCount }, () => {
    const magnitude = random.integer(0, maximumMagnitude);
    return settings.allowNegative && magnitude > 0 && random.next() < 0.5 ? -magnitude : magnitude;
  });
  return Object.freeze({
    seed: Number(seed) >>> 0,
    items: Object.freeze(items),
    answer: items.reduce((total, item) => total + item, 0),
    total: items.length,
  });
}

module.exports = { generateNumberSequence, generateSorobanChallenge };
