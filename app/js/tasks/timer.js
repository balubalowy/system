// app/js/tasks/timer.js
// Lekki timer skupienia inline bez blokady pelnoekranowej

function formatClock(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playSoftTone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 528;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch (err) {
    // Przegladarka mogla zablokowac dzwiek bez interakcji
  }
}

export function createFocusTimer({ onTick, onComplete, onStateChange }) {
  let intervalId = null;
  let presetMinutes = 15;
  let remainingSeconds = presetMinutes * 60;
  let elapsedSeconds = 0;
  let running = false;

  function emitState() {
    onStateChange?.(getState());
  }

  function clearTick() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    running = false;
  }

  function setMinutes(mins) {
    clearTick();
    presetMinutes = Math.max(1, Number(mins) || 15);
    remainingSeconds = presetMinutes * 60;
    elapsedSeconds = 0;
    emitState();
  }

  function start() {
    if (running) return;
    if (remainingSeconds <= 0) remainingSeconds = presetMinutes * 60;
    running = true;
    emitState();

    intervalId = setInterval(() => {
      remainingSeconds--;
      elapsedSeconds++;
      onTick?.(getState());

      if (remainingSeconds <= 0) {
        const loggedMins = Math.max(1, Math.round(elapsedSeconds / 60));
        clearTick();
        elapsedSeconds = 0;
        playSoftTone();
        emitState();
        onComplete?.(loggedMins);
      }
    }, 1000);
  }

  function toggle() {
    if (running) {
      clearTick();
      emitState();
    } else {
      start();
    }
  }

  function reset() {
    clearTick();
    remainingSeconds = presetMinutes * 60;
    elapsedSeconds = 0;
    emitState();
  }

  function consumeElapsedMinutes() {
    const mins = Math.round(elapsedSeconds / 60);
    clearTick();
    remainingSeconds = presetMinutes * 60;
    elapsedSeconds = 0;
    emitState();
    return mins;
  }

  function getState() {
    return {
      running,
      presetMinutes,
      remainingSeconds,
      formatted: formatClock(remainingSeconds)
    };
  }

  return { setMinutes, toggle, reset, consumeElapsedMinutes, getState };
}
