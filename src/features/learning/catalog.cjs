const { ACTIVITY_TYPES, defaultActivityConfig } = require('./activity-contract.cjs');

const ACTIVITIES = Object.freeze([
  Object.freeze({
    id: 'abacus-represent',
    title: 'Digital Soroban',
    description: 'Move beads to represent a number, then check your work.',
    defaultConfig: Object.freeze(defaultActivityConfig('abacus-represent')),
  }),
  Object.freeze({
    id: 'number-flash',
    title: 'Number flash',
    description: 'Watch or listen to numbers and work out their total.',
    defaultConfig: Object.freeze(defaultActivityConfig('number-flash')),
  }),
]);

if (ACTIVITIES.some((activity) => !ACTIVITY_TYPES.includes(activity.id))) {
  throw new Error('Learning catalog contains an unsupported activity.');
}

module.exports = Object.freeze({ version: 1, activities: ACTIVITIES });
