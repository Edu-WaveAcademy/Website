const createLearningExperience = require('./controller.cjs');

module.exports = function createLearningSite({ document, window, setTimeout, clearTimeout }) {
  const experience = createLearningExperience({ document, window, setTimeout, clearTimeout });

  return Object.freeze({
    start() {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', experience.init, { once: true });
      else experience.init();
    },
  });
};
