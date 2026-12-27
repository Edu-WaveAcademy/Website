const createLearningSite = require('./features/learning/site.cjs');

createLearningSite({
  document,
  window,
  setTimeout: window.setTimeout.bind(window),
  clearTimeout: window.clearTimeout.bind(window),
}).start();
