module.exports = function createAudioAdapter({ window, setTimeout, clearTimeout }) {
  let audioContext = null;
  const pending = new Set();
  const speechAvailable = Boolean(window && window.speechSynthesis && window.SpeechSynthesisUtterance);

  function unlock() {
    const AudioContext = window && (window.AudioContext || window.webkitAudioContext);
    if (AudioContext && !audioContext) {
      try { audioContext = new AudioContext(); } catch (_) { audioContext = null; }
    }
    if (audioContext && audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    return speechAvailable;
  }

  function speak(value, { rate = 1, timeoutMs = 12000 } = {}) {
    if (!speechAvailable) return Promise.resolve({ unavailable: true });
    return new Promise((resolve) => {
      const utterance = new window.SpeechSynthesisUtterance(value < 0 ? `minus ${Math.abs(value)}` : String(value));
      utterance.rate = Math.max(0.5, Math.min(1.5, rate));
      utterance.volume = 1;
      let finished = false;
      const timer = setTimeout(() => finish({ timedOut: true }), timeoutMs);
      function finish(result) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        pending.delete(cancel);
        resolve(result);
      }
      function cancel() { finish({ cancelled: true }); }
      pending.add(cancel);
      utterance.onend = () => finish({ ended: true });
      utterance.onerror = () => finish({ error: true });
      try { window.speechSynthesis.speak(utterance); }
      catch (_) { finish({ error: true }); }
    });
  }

  function playCue(kind = 'tap') {
    if (!audioContext || audioContext.state !== 'running') return;
    try {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = kind === 'success' ? 660 : 440;
      gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, audioContext.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.11);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.12);
    } catch (_) { /* Visual feedback remains available if audio is blocked. */ }
  }

  function cancel() {
    if (speechAvailable) window.speechSynthesis.cancel();
    [...pending].forEach((cancelPending) => cancelPending());
  }

  return Object.freeze({ cancel, playCue, speechAvailable, speak, unlock });
};
