function createRandom(seed) {
  if (!Number.isFinite(seed)) throw new TypeError('Seed must be a finite number.');
  let state = Number(seed) >>> 0;
  if (state === 0) state = 0x6d2b79f5;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  function integer(min, max) {
    if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
      throw new RangeError('Random integer bounds must be ordered integers.');
    }
    return min + Math.floor(next() * (max - min + 1));
  }

  return Object.freeze({ next, integer });
}

module.exports = { createRandom };
