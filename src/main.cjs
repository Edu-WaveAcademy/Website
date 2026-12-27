const createLearningSite = require('./features/learning/site.cjs');
const startWorksheetLibrary = require('./features/worksheets/catalog.cjs');

createLearningSite({
  document,
  window,
  setTimeout: window.setTimeout.bind(window),
  clearTimeout: window.clearTimeout.bind(window),
}).start();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => startWorksheetLibrary(document), { once: true });
} else startWorksheetLibrary(document);
