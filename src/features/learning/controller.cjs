const { validateActivityConfig } = require('./activity-contract.cjs');
const createAudioAdapter = require('./audio-adapter.cjs');
const catalog = require('./catalog.cjs');
const drillEngine = require('./drill-engine.cjs');
const { generateNumberSequence, generateSorobanChallenge } = require('./problem-generator.cjs');
const soroban = require('./soroban.cjs');

module.exports = function createLearningExperience({ document, window, setTimeout, clearTimeout }) {
  const audio = createAudioAdapter({ window, setTimeout, clearTimeout });
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  let board = soroban.createBoard(5);
  let challengeSet = null;
  let challengeIndex = 0;
  let challenge = null;
  let terms = null;
  let step = 0;
  let round = 0;
  const sums = [[5,25,12,32,7], [8,6,21,15,4], [4,17,9,22,8]];
  const levels = {starter: [3,1,1600], steady: [5,1,1100], stretch: [5,2,900]};
  let drill = null;
  let drillConfig = null;
  let sequence = null;
  let timer = null;
  let waitCancel = null;
  let runToken = 0;
  let initialized = false;

  function init() {
    if (initialized || !$('#learning-lab')) return;
    initialized = true;
    challengeSet = createChallengeSet();
    showChallenge();
    renderBoard();
    bindTabs();
    $$('[data-launch-activity]').forEach((button) => {
      button.addEventListener('click', () => openActivity(button.dataset.launchActivity));
    });
    $('[data-activity-back]').addEventListener('click', () => {
      if (drill && ['countdown', 'presenting', 'gap'].includes(drill.phase)) {
        pauseDrill('Paused when you left this worksheet. Resume when you return.');
      }
      $('#learning-lab').hidden = true;
      $('#activity-library').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    });
    $('#soroban-board').addEventListener('click', moveBead);
    $('#abacus-mode').addEventListener('change', () => {
      const adding = $('#abacus-mode').value === 'add';
      $('#abacus-custom-form').hidden = adding;
      $('#abacus-digits').closest('label').hidden = adding;
      $('#abacus-equation').hidden = !adding;
      setText('#abacus-heading', adding ? 'Build a running total' : 'Make the target number');
      setText('#abacus-new-challenge', adding ? 'Next sum' : 'Next target');
      terms = adding ? sums[round] : null;
      step = 0;
      board = soroban.reset(board);
      if (adding) showSum(); else showChallenge();
      renderBoard();
      setText('#abacus-feedback', '');
    });
    $('#abacus-digits')?.addEventListener('change', () => {
      challengeSet = createChallengeSet();
      challengeIndex = 0;
      showChallenge();
      board = soroban.reset(board);
      renderBoard();
      setText('#abacus-feedback', 'New target range ready. Move the beads to build the number.');
    });
    $('#abacus-custom-form')?.addEventListener('submit', setCustomTarget);
    $('#abacus-new-challenge').addEventListener('click', () => {
      if (terms) {
        round = (round + 1) % sums.length;
        terms = sums[round];
        step = 0;
        board = soroban.reset(board);
        showSum();
        renderBoard();
        setText('#abacus-feedback', 'New sum. Start from zero.');
        return;
      }
      if (challenge?.custom) {
        challengeSet = createChallengeSet();
        challengeIndex = 0;
        setText('#abacus-feedback', 'New practice set ready. Start with the first target.');
      } else if (challengeIndex + 1 >= challengeSet.targets.length) {
        challengeSet = createChallengeSet();
        challengeIndex = 0;
        setText('#abacus-feedback', 'New practice set ready. Start with the first target.');
      } else {
        challengeIndex += 1;
        setText('#abacus-feedback', 'Next target ready. Move the beads, then check your answer.');
      }
      showChallenge();
      board = soroban.reset(board);
      renderBoard();
    });
    $('#abacus-reset').addEventListener('click', () => {
      if (terms) { step = 0; showSum(); }
      board = soroban.reset(board);
      renderBoard();
      setText('#abacus-feedback', terms ? 'Start the sum again from zero.' : 'Beads reset. The target is unchanged.');
    });
    $('#abacus-check').addEventListener('click', checkAbacus);
    $('#abacus-show-value').addEventListener('change', renderBoard);
    $('#flash-start').addEventListener('click', startNewDrill);
    $('#flash-pause').addEventListener('click', () => pauseDrill());
    $('#flash-resume').addEventListener('click', resumeDrill);
    $('#flash-replay').addEventListener('click', replayDrill);
    $('#flash-slower').addEventListener('click', slowDrill);
    $('#flash-visual').addEventListener('click', useVisualFallback);
    $('#flash-answer-form').addEventListener('submit', submitDrillAnswer);
    document.addEventListener('visibilitychange', pauseWhenHidden);
  }

  function bindTabs() {
    const tabs = $$('[data-learning-tab]');
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectTab(tab));
      tab.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
        tabs[nextIndex].focus();
        selectTab(tabs[nextIndex]);
      });
    });
  }

  function selectTab(tab) {
    if (tab.getAttribute('aria-controls') !== 'flash-panel' && drill && ['countdown', 'presenting', 'gap'].includes(drill.phase)) {
      pauseDrill('Paused when you switched activities. Resume when you return to the number drill.');
    }
    $$('[data-learning-tab]').forEach((item) => {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
      $(`#${item.getAttribute('aria-controls')}`).hidden = !selected;
    });
  }

  function openActivity(activityId) {
    const tab = $(`[data-learning-tab="${activityId}"]`);
    if (!tab) return;
    $('#learning-lab').hidden = false;
    selectTab(tab);
    $('#learning-lab').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  function createChallengeSet() {
    const config = validateActivityConfig('abacus-represent', activity('abacus-represent').defaultConfig);
    const digitsSelect = $('#abacus-digits');
    const selectedDigits = digitsSelect ? Number(digitsSelect.value) : 2;
    const options = Number.isInteger(selectedDigits) && selectedDigits >= 1 && selectedDigits <= config.rods
      ? { digits: selectedDigits }
      : {};
    return generateSorobanChallenge(config, newSeed(), options);
  }

  function setCustomTarget(event) {
    event.preventDefault();
    const input = $('#abacus-custom-value');
    const raw = input ? input.value.trim() : '';
    const max = soroban.maximumValue(board.rods.length);
    const value = Number(raw);
    if (!raw || !Number.isSafeInteger(value) || value < 0 || value > max) {
      setText('#abacus-feedback', `Enter a whole number from 0 to ${max.toLocaleString('en-IN')}.`);
      return;
    }
    challenge = { target: value, moves: [], custom: true };
    setText('#abacus-target', String(value));
    setText('#abacus-target-count', 'Custom target');
    board = soroban.reset(board);
    renderBoard();
    setText('#abacus-feedback', `Custom target set to ${value}. Move the beads to represent it.`);
  }

  function showChallenge() {
    challenge = challengeSet.targets[challengeIndex];
    setText('#abacus-target', String(challenge.target));
    setText('#abacus-target-count', `Target ${challengeIndex + 1} of ${challengeSet.targets.length}`);
  }

  function renderBoard(focusKey = '') {
    const host = $('#soroban-board');
    if (!host) return;
    const showValue = $('#abacus-show-value').checked;
    const rodCount = board.rods.length;
    const styleAttr = `style="--rod-count:${rodCount}"`;

    const labels = board.rods.map((_, rodIndex) => {
      const placeName = rodPlace(rodCount - rodIndex - 1);
      return `<span class="soroban-rod-label">${placeName}</span>`;
    }).join('');

    const beamCells = board.rods.map((_, rodIndex) => {
      const power = rodCount - rodIndex - 1;
      const dot = power % 3 === 0 ? '<i class="soroban-unit-dot"></i>' : '';
      return `<span class="soroban-beam-cell">${dot}</span>`;
    }).join('');

    const rodsHtml = board.rods.map((rod, rodIndex) => {
      const placeName = rodPlace(rodCount - rodIndex - 1);
      const rodLabel = `Rod ${rodIndex + 1}, ${placeName}`;
      const heavenActive = rod.heaven;
      const heavenAction = heavenActive ? 'move up to rest (subtract 5)' : 'move down to beam (add 5)';
      const earthButtons = [0, 1, 2, 3].map((beadIndex) => {
        const active = beadIndex < rod.earth;
        const delta = active ? beadIndex - rod.earth : (beadIndex + 1) - rod.earth;
        const count = Math.abs(delta);
        const beadWord = count === 1 ? 'bead' : 'beads';
        const actionText = active
          ? `press to move ${count} ${beadWord} down`
          : `press to move ${count} ${beadWord} up`;
        const label = `Rod ${rodIndex + 1}, ${placeName}, earth bead ${beadIndex + 1} from the beam, ${active ? 'engaged' : 'resting'}, ${actionText}`;
        return `<button class="soroban-bead soroban-bead-earth${active ? ' is-engaged' : ''}" type="button" data-learning-action="earth" data-rod-index="${rodIndex}" data-bead-index="${beadIndex}" data-bead-focus="e-${rodIndex}-${beadIndex}" data-move-delta="${delta > 0 ? `+${delta}` : String(delta)}" aria-label="${label}" aria-pressed="${active}"><span aria-hidden="true"></span></button>`;
      }).join('');
      return `<div class="soroban-rod" role="group" aria-label="${rodLabel}"><div class="soroban-heaven-area"><button class="soroban-bead soroban-bead-heaven${heavenActive ? ' is-engaged' : ''}" type="button" data-learning-action="heaven" data-rod-index="${rodIndex}" data-bead-focus="h-${rodIndex}" aria-label="${rodLabel}, heaven bead, ${heavenActive ? 'engaged' : 'resting'}, press to ${heavenAction}" aria-pressed="${heavenActive}"><span aria-hidden="true"></span></button></div><div class="soroban-beam-spacer" aria-hidden="true"></div><div class="soroban-earth-area">${earthButtons}</div></div>`;
    }).join('');

    const valuesHtml = board.rods.map((rod, rodIndex) => {
      const placeName = rodPlace(rodCount - rodIndex - 1);
      return `<output class="soroban-rod-value" aria-label="${placeName} value">${(rod.heaven ? 5 : 0) + rod.earth}</output>`;
    }).join('');

    host.innerHTML = `<div class="soroban-shell" ${styleAttr}><div class="soroban-labels" aria-hidden="true">${labels}</div><div class="soroban-frame"><div class="soroban-frame-inner"><div class="soroban-beam-bar" aria-hidden="true">${beamCells}</div><div class="soroban-rods">${rodsHtml}</div></div></div><div class="soroban-values${showValue ? '' : ' is-hidden'}">${valuesHtml}</div></div>`;
    const current = soroban.getValue(board);
    const valueOutput = $('#abacus-current-value');
    valueOutput.textContent = showValue ? String(current) : 'Hidden';
    valueOutput.closest('.learning-value-readout').hidden = !showValue;
    if (focusKey) host.querySelector(`[data-bead-focus="${focusKey}"]`)?.focus({ preventScroll: true });
  }

  function moveBead(event) {
    const control = event.target.closest('[data-learning-action]');
    if (!control) return;
    const focusKey = control.dataset.beadFocus;
    const showValue = $('#abacus-show-value').checked;
    try {
      const rodIndex = Number(control.dataset.rodIndex);
      const placeName = rodPlace(board.rods.length - rodIndex - 1);
      const previousEarth = board.rods[rodIndex].earth;
      let summary = '';
      if (control.dataset.learningAction === 'heaven') {
        const nextHeaven = !board.rods[rodIndex].heaven;
        board = soroban.toggleHeavenBead(board, rodIndex);
        summary = `${nextHeaven ? 'Engaged' : 'Released'} the heaven bead on the ${placeName} rod.`;
      } else {
        board = soroban.moveEarthBead(board, rodIndex, Number(control.dataset.beadIndex));
        const moved = board.rods[rodIndex].earth - previousEarth;
        const count = Math.abs(moved);
        summary = `Moved ${count} ${count === 1 ? 'bead' : 'beads'} ${moved > 0 ? 'up' : 'down'} on the ${placeName} rod.`;
      }
      audio.playCue('tap');
      setText('#abacus-feedback', showValue ? `${summary} Current value: ${soroban.getValue(board)}.` : summary);
    } catch (error) {
      setText('#abacus-feedback', error.message);
    }
    renderBoard(focusKey);
  }

  function showSum() {
    const done = step === terms.length;
    setText('#abacus-target-count', done ? 'Complete' : `Step ${step+1} of ${terms.length}`);
    const prompt = done ? 'Finished' : (step ? 'Add ' : 'Set ') + terms[step];
    setText('#abacus-target', prompt);
    setText('#abacus-equation', terms.join(' + ') + '   |   ' + prompt);
  }

  function checkAbacus() {
    const value = soroban.getValue(board);
    if (terms) {
      if (step === terms.length) return;
      const expected = terms.slice(0, step + 1).reduce((a,b) => a+b, 0);
      if (value !== expected) {
        setText('#abacus-feedback', `Your beads show ${value}. Adjust them and check this step again.`);
        return;
      }
      step++;
      showSum();
      setText('#abacus-feedback', step === terms.length ? `Correct! The sum is ${value}.` : `Correct: ${value}. Keep the beads here and add ${terms[step]}.`);
      return;
    }
    const correct = value === challenge.target;
    audio.playCue(correct ? 'success' : 'tap');
    setText('#abacus-feedback', correct
      ? `Correct. You represented ${challenge.target}. Choose the next target when ready.`
      : `Not yet. Your Soroban shows ${value}; the target is ${challenge.target}. Adjust the beads and check again.`);
  }

  function startNewDrill() {
    clearPending();
    try {
      const base = activity('number-flash').defaultConfig;
      const [promptCount, digits, revealMs] = levels[$('#flash-level').value];
      const config = validateActivityConfig('number-flash', {
        ...base,
        promptCount, digits, revealMs,
        mode: $('#flash-mode').value,
      });
      audio.unlock();
      drillConfig = { ...config };
      if (drillConfig.mode !== 'visual' && !audio.speechAvailable) {
        drillConfig.mode = 'visual';
        $('#flash-mode').value = 'visual';
        setText('#flash-feedback', 'Speech is unavailable here, so this round will use visual prompts.');
      } else setText('#flash-feedback', '');
      sequence = generateNumberSequence(drillConfig, newSeed());
      drill = drillEngine.start(drillEngine.createDrill(sequence.items));
      renderDrill();
      scheduleCountdown();
    } catch (error) {
      setText('#flash-feedback', error.message);
    }
  }

  function scheduleCountdown() {
    if (!drill || drill.phase !== 'countdown') return;
    setText('#flash-stage', `Get ready · ${drill.countdown}`);
    timer = setTimeout(() => {
      timer = null;
      drill = drillEngine.tickCountdown(drill);
      renderDrill();
      if (drill.phase === 'countdown') scheduleCountdown();
      else presentPrompt();
    }, 1000);
  }

  async function presentPrompt() {
    if (!drill || drill.phase !== 'presenting') return;
    const token = ++runToken;
    const value = drill.current;
    const revealMs = drillConfig.revealMs;
    const mode = drillConfig.mode;
    const hasAudio = mode !== 'visual' && audio.speechAvailable;
    setText('#flash-stage', mode === 'audio' && hasAudio ? 'Listen to the prompt' : formatPrompt(value));
    if (mode === 'visual' || !audio.speechAvailable) await wait(revealMs);
    else {
      const speechRate = Math.max(0.55, Math.min(1, 1200 / revealMs));
      const speech = audio.speak(value, { rate: speechRate });
      if (mode === 'both') await Promise.all([speech, wait(revealMs)]);
      else await speech;
    }
    if (token !== runToken || !drill || drill.phase !== 'presenting') return;
    drill = drillEngine.finishPrompt(drill);
    renderDrill();
    timer = setTimeout(() => {
      timer = null;
      if (!drill || drill.phase !== 'gap') return;
      drill = drillEngine.finishGap(drill);
      renderDrill();
      if (drill.phase === 'presenting') presentPrompt();
    }, drillConfig.gapMs);
  }

  function wait(duration) {
    return new Promise((resolve) => {
      waitCancel = () => {
        clearTimeout(timer);
        timer = null;
        waitCancel = null;
        resolve(false);
      };
      timer = setTimeout(() => {
        timer = null;
        waitCancel = null;
        resolve(true);
      }, duration);
    });
  }

  function pauseDrill(message = 'Paused. Resume when you are ready.') {
    if (!drill || !['countdown', 'presenting', 'gap'].includes(drill.phase)) return;
    clearPending();
    drill = drillEngine.pause(drill);
    renderDrill();
    setText('#flash-feedback', message);
  }

  function resumeDrill() {
    if (!drill || drill.phase !== 'paused') return;
    drill = drillEngine.resume(drill);
    setText('#flash-feedback', '');
    renderDrill();
    if (drill.phase === 'countdown') scheduleCountdown();
    else if (drill.phase === 'presenting') presentPrompt();
    else if (drill.phase === 'gap') scheduleGap();
  }

  function scheduleGap() {
    timer = setTimeout(() => {
      timer = null;
      if (!drill || drill.phase !== 'gap') return;
      drill = drillEngine.finishGap(drill);
      renderDrill();
      if (drill.phase === 'presenting') presentPrompt();
    }, drillConfig.gapMs);
  }

  function replayDrill() {
    if (!sequence || !drillConfig) return startNewDrill();
    clearPending();
    audio.unlock();
    drill = drillEngine.start(drillEngine.createDrill(sequence.items));
    setText('#flash-feedback', 'Replaying the same prompts.');
    renderDrill();
    scheduleCountdown();
  }

  function slowDrill() {
    if (!drillConfig) return;
    drillConfig.revealMs = Math.min(5000, drillConfig.revealMs + 300);
    if (drill && drill.phase === 'presenting') {
      clearPending();
      presentPrompt();
    }
    setText('#flash-feedback', 'Slower prompt pace selected.');
  }

  function useVisualFallback() {
    if (!drillConfig) {
      $('#flash-mode').value = 'visual';
      setText('#flash-feedback', 'Visual prompts selected for the next round.');
      return;
    }
    drillConfig.mode = 'visual';
    $('#flash-mode').value = 'visual';
    if (drill && drill.phase === 'presenting') {
      clearPending();
      presentPrompt();
    }
    setText('#flash-feedback', 'Switched to visual prompts.');
  }

  function submitDrillAnswer(event) {
    event.preventDefault();
    if (!drill || drill.phase !== 'awaiting_answer') return;
    const answer = Number($('#flash-answer').value);
    try {
      drill = drillEngine.submitAnswer(drill, answer);
      const result = drill.result;
      audio.playCue(result.correct ? 'success' : 'tap');
      setText('#flash-stage', result.correct ? 'That is right.' : `Not quite. The total was ${result.expected}.`);
      setText('#flash-feedback', result.correct
        ? `You got it: ${result.score} of ${result.total} prompts in this round.`
        : 'Try the same prompts again, or start a new round.');
      renderDrillControls();
    } catch (error) { setText('#flash-feedback', error.message); }
  }

  function renderDrill() {
    if (!drill) return;
    if (drill.phase === 'countdown') setText('#flash-stage', `Get ready · ${drill.countdown}`);
    else if (drill.phase === 'presenting') setText('#flash-stage', formatPrompt(drill.current));
    else if (drill.phase === 'gap') setText('#flash-stage', '');
    else if (drill.phase === 'awaiting_answer') setText('#flash-stage', 'What was the total?');
    else if (drill.phase === 'paused') setText('#flash-stage', 'Paused');
    renderDrillControls();
  }

  function renderDrillControls() {
    const phase = drill ? drill.phase : 'idle';
    $('#flash-start').hidden = !['idle', 'review'].includes(phase);
    $('#flash-pause').hidden = !['countdown', 'presenting', 'gap'].includes(phase);
    $('#flash-resume').hidden = phase !== 'paused';
    $('#flash-replay').hidden = !['awaiting_answer', 'review', 'paused'].includes(phase);
    $('#flash-answer-form').hidden = phase !== 'awaiting_answer';
    const active = ['countdown', 'presenting', 'gap', 'paused'].includes(phase);
    $('#flash-slower').hidden = !active;
    $('#flash-slower').disabled = !active || drillConfig.revealMs >= 5000;
    $('#flash-level').disabled = $('#flash-mode').disabled = !['idle','review'].includes(phase);
    $('#flash-visual').hidden = !drillConfig || drillConfig.mode === 'visual';
  }

  function pauseWhenHidden() {
    if (document.hidden) pauseDrill('Paused because this tab is hidden. Resume when you return so no prompt is missed.');
  }

  function clearPending() {
    runToken += 1;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (waitCancel) waitCancel();
    audio.cancel();
  }

  function formatPrompt(value) {
    return value < 0 ? `−${Math.abs(value)}` : String(value);
  }

  function rodPlace(power) {
    const names = ['ones', 'tens', 'hundreds', 'thousands', 'ten-thousands', 'hundred-thousands', 'millions', 'ten-millions', 'hundred-millions', 'billions', 'ten-billions', 'hundred-billions', 'trillions'];
    return names[power] || `place ${power + 1}`;
  }

  function setText(selector, value) {
    const element = $(selector);
    if (element) element.textContent = value;
  }

  function newSeed() {
    return ((Date.now() >>> 0) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  }

  function reducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function activity(id) {
    const item = catalog.activities.find((entry) => entry.id === id);
    if (!item) throw new Error(`Activity ${id} is missing from the catalog.`);
    return item;
  }

  return Object.freeze({ init });
};
