// Both drawings use the same rules for time, interruptions and reduced motion.
// A phase owns one deadline. Independent cues (e.g. a blink) use separate names.
export function createMotion(element, render) {
  const timers = new Map();
  let frame, last, dt = 0, age = 0, active = false, reduced = false;

  function request() {
    if (active && !frame) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = null;
    dt = last == null ? 0 : Math.max(0, Math.min(48, now - last));
    last = now;
    age += dt;
    render(age, dt);
    if (!frame) last = null;
  }

  function cancel(key) {
    clearTimeout(timers.get(key)?.id);
    timers.delete(key);
  }

  function arm(key, timer) {
    timer.start = performance.now();
    timer.id = setTimeout(() => {
      timers.delete(key);
      timer.run();
    }, timer.remaining);
  }

  function later(key, ms, run) {
    cancel(key);
    const timer = { remaining: ms, run };
    timers.set(key, timer);
    if (active) arm(key, timer);
  }

  // Preserve the last rendered pose and the unspent part of each delay.
  function resume(enabled, still) {
    reduced = still;
    if (enabled === active) return;
    active = enabled;
    if (active) {
      for (const [key, timer] of timers) arm(key, timer);
      request();
    } else {
      cancelAnimationFrame(frame);
      last = frame = null;
      const now = performance.now();
      for (const timer of timers.values()) {
        clearTimeout(timer.id);
        timer.remaining = Math.max(0, timer.remaining - (now - timer.start));
      }
    }
  }

  function enter(next) {
    if (element.dataset.phase === next) return;
    cancel('phase');
    element.dataset.phase = next;
    age = 0;
    request();
  }

  // Retarget from the displayed value, including when an action is interrupted.
  function approach(value, target, tau, tolerance = .001) {
    if (reduced || Math.abs(target - value) <= tolerance) return target;
    request();
    return target + (value - target) * Math.exp(-dt / tau);
  }

  return {
    get phase() { return element.dataset.phase; },
    get active() { return active; },
    get reduced() { return reduced; },
    request, cancel, later, resume, enter, approach
  };
}
