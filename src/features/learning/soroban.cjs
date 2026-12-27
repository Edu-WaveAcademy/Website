function createBoard(rodCount = 5) {
  assertRodCount(rodCount);
  return { rods: Array.from({ length: rodCount }, () => ({ heaven: false, earth: 0 })) };
}

function getValue(board) {
  assertBoard(board);
  return board.rods.reduce((value, rod, index) => {
    const place = 10 ** (board.rods.length - index - 1);
    return value + ((rod.heaven ? 5 : 0) + rod.earth) * place;
  }, 0);
}

function setValue(board, value) {
  assertBoard(board);
  if (!Number.isSafeInteger(value) || value < 0 || value > maximumValue(board.rods.length)) {
    throw new RangeError('Value does not fit on this Soroban.');
  }
  const digits = String(value).padStart(board.rods.length, '0');
  return {
    rods: digits.split('').map((digit) => {
      const amount = Number(digit);
      return { heaven: amount >= 5, earth: amount % 5 };
    }),
  };
}

function moveEarthBead(board, rodIndex, beadIndex) {
  assertBoard(board);
  assertIndex(rodIndex, board.rods.length, 'Rod');
  assertIndex(beadIndex, 4, 'Earth bead');
  const rod = board.rods[rodIndex];
  // Real Soroban physics: clicking a resting bead pushes it and the beads
  // between it and the beam up together; clicking an engaged bead pulls it
  // and the engaged beads below it down together.
  const earth = beadIndex < rod.earth ? beadIndex : beadIndex + 1;
  return replaceRod(board, rodIndex, { heaven: rod.heaven, earth });
}

function toggleHeavenBead(board, rodIndex) {
  assertBoard(board);
  assertIndex(rodIndex, board.rods.length, 'Rod');
  const rod = board.rods[rodIndex];
  return replaceRod(board, rodIndex, { heaven: !rod.heaven, earth: rod.earth });
}

function reset(board) {
  assertBoard(board);
  return createBoard(board.rods.length);
}

function maximumValue(rodCount) {
  assertRodCount(rodCount);
  return 10 ** rodCount - 1;
}

function assertBoard(board) {
  if (!board || !Array.isArray(board.rods)) throw new TypeError('Soroban board is invalid.');
  assertRodCount(board.rods.length);
  board.rods.forEach((rod) => {
    if (!rod || typeof rod.heaven !== 'boolean' || !Number.isInteger(rod.earth) || rod.earth < 0 || rod.earth > 4) {
      throw new TypeError('Soroban rod state is invalid.');
    }
  });
}

function assertRodCount(rodCount) {
  if (!Number.isInteger(rodCount) || rodCount < 2 || rodCount > 13) {
    throw new RangeError('A Soroban must have between 2 and 13 rods.');
  }
}

function assertIndex(index, length, label) {
  if (!Number.isInteger(index) || index < 0 || index >= length) {
    throw new RangeError(`${label} index is out of range.`);
  }
}

function replaceRod(board, rodIndex, nextRod) {
  return { rods: board.rods.map((rod, index) => index === rodIndex ? nextRod : { ...rod }) };
}

module.exports = {
  createBoard,
  getValue,
  maximumValue,
  moveEarthBead,
  reset,
  setValue,
  toggleHeavenBead,
};
