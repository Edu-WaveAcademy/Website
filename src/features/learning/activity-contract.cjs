const ACTIVITY_TYPES = Object.freeze(['abacus-represent', 'number-flash']);

const DEFAULT_CONFIGS = Object.freeze({
  'abacus-represent': Object.freeze({
    schemaVersion: 1,
    rods: 5,
    targetCount: 5,
    showValue: false,
  }),
  'number-flash': Object.freeze({
    schemaVersion: 1,
    promptCount: 5,
    digits: 1,
    revealMs: 1200,
    gapMs: 500,
    mode: 'visual',
    allowNegative: false,
    rule: 'direct',
  }),
});

const SCHEMAS = Object.freeze({
  'abacus-represent': Object.freeze({
    schemaVersion: [1, 1],
    rods: [2, 13],
    targetCount: [1, 20],
    showValue: 'boolean',
  }),
  'number-flash': Object.freeze({
    schemaVersion: [1, 1],
    promptCount: [3, 20],
    digits: [1, 3],
    revealMs: [300, 5000],
    gapMs: [150, 2000],
    mode: ['visual', 'audio', 'both'],
    allowNegative: 'boolean',
    rule: ['direct'],
  }),
});

function validateActivityConfig(activityType, config) {
  const schema = SCHEMAS[activityType];
  if (!schema) throw new TypeError(`Unsupported activity type: ${activityType}`);
  if (!isPlainObject(config)) throw new TypeError('Activity config must be an object.');

  const expected = Object.keys(schema).sort();
  const actual = Object.keys(config).sort();
  if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])) {
    throw new TypeError(`Config fields do not match the ${activityType} schema.`);
  }

  for (const [key, rule] of Object.entries(schema)) {
    const value = config[key];
    if (Array.isArray(rule) && typeof rule[0] === 'number') {
      if (!Number.isInteger(value) || value < rule[0] || value > rule[1]) {
        throw new RangeError(`${key} must be an integer from ${rule[0]} to ${rule[1]}.`);
      }
    } else if (rule === 'boolean') {
      if (typeof value !== 'boolean') throw new TypeError(`${key} must be true or false.`);
    } else if (!rule.includes(value)) {
      throw new TypeError(`${key} is not supported for ${activityType}.`);
    }
  }
  return Object.freeze({ ...config });
}

function defaultActivityConfig(activityType) {
  const config = DEFAULT_CONFIGS[activityType];
  if (!config) throw new TypeError(`Unsupported activity type: ${activityType}`);
  return { ...config };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

module.exports = {
  ACTIVITY_TYPES,
  defaultActivityConfig,
  validateActivityConfig,
};
