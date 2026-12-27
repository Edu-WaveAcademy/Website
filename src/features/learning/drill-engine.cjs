function createDrill(items) {
  if (!Array.isArray(items) || items.length < 1 || items.some((item) => !Number.isSafeInteger(item))) {
    throw new TypeError('A drill needs at least one whole-number prompt.');
  }
  return {
    items: [...items],
    phase: 'idle',
    index: -1,
    current: null,
    countdown: 0,
    pausedPhase: null,
    result: null,
  };
}

function start(state, countdown = 3) {
  assertPhase(state, ['idle', 'review']);
  if (!Number.isInteger(countdown) || countdown < 0 || countdown > 10) {
    throw new RangeError('Countdown must be from 0 to 10.');
  }
  if (countdown === 0) return present(state, 0);
  return { ...state, phase: 'countdown', index: -1, current: null, countdown, pausedPhase: null, result: null };
}

function tickCountdown(state) {
  assertPhase(state, ['countdown']);
  if (state.countdown > 1) return { ...state, countdown: state.countdown - 1 };
  return present(state, 0);
}

function finishPrompt(state) {
  assertPhase(state, ['presenting']);
  return { ...state, phase: 'gap', current: null };
}

function finishGap(state) {
  assertPhase(state, ['gap']);
  const nextIndex = state.index + 1;
  if (nextIndex >= state.items.length) return { ...state, phase: 'awaiting_answer', current: null };
  return present(state, nextIndex);
}

function pause(state) {
  assertPhase(state, ['countdown', 'presenting', 'gap']);
  return { ...state, phase: 'paused', pausedPhase: state.phase, current: null };
}

function resume(state) {
  assertPhase(state, ['paused']);
  const phase = state.pausedPhase;
  if (!['countdown', 'presenting', 'gap'].includes(phase)) throw new TypeError('Paused drill state is invalid.');
  return { ...state, phase, pausedPhase: null, current: phase === 'presenting' ? state.items[state.index] : null };
}

function submitAnswer(state, answer) {
  assertPhase(state, ['awaiting_answer']);
  if (!Number.isSafeInteger(answer)) throw new TypeError('Answer must be a whole number.');
  const expected = state.items.reduce((total, item) => total + item, 0);
  return {
    ...state,
    phase: 'review',
    result: { answer, expected, correct: answer === expected, score: answer === expected ? state.items.length : 0, total: state.items.length },
  };
}

function reset(state) {
  return createDrill(state.items);
}

function present(state, index) {
  return { ...state, phase: 'presenting', index, current: state.items[index], countdown: 0, pausedPhase: null, result: null };
}

function assertPhase(state, allowed) {
  if (!state || !allowed.includes(state.phase)) {
    throw new Error(`Drill action is not valid during ${state && state.phase || 'unknown'} phase.`);
  }
}

module.exports = { createDrill, finishGap, finishPrompt, pause, reset, resume, start, submitAnswer, tickCountdown };
