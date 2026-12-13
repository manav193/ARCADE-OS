(function installArcadeLoopGuard(global) {
  'use strict';

  if (global.ArcadeLoopGuard) return;

  const gameIds = new Set(['snake', 'breakout', 'pong', 'blockdrop', 'voidinvaders', 'vectordrift', 'pacman']);
  const nativeRaf = global.requestAnimationFrame.bind(global);
  const nativeCancelRaf = global.cancelAnimationFrame.bind(global);
  const nativeSetTimeout = global.setTimeout.bind(global);
  const nativeClearTimeout = global.clearTimeout.bind(global);
  const rafTasks = new Map();
  const timeoutTasks = new Map();
  const lastFrameByOwner = new WeakMap();
  const frameSamples = [];
  let sequence = 1;
  let runningOwner = null;
  let fpsCapMode = readStoredFpsCap();
  let observer = null;

  function readStoredFpsCap() {
    try {
      const raw = global.localStorage?.getItem('arcadeos:fpsCap');
      if (!raw) return '60';
      const parsed = JSON.parse(raw);
      return ['30', '60', 'uncapped'].includes(String(parsed)) ? String(parsed) : '60';
    } catch {
      return '60';
    }
  }

  function numericFpsCap() {
    if (fpsCapMode === '30') return 30;
    if (fpsCapMode === '60') return 60;
    return 0;
  }

  function recordFrameSample(now) {
    frameSamples.push(now);
    const cutoff = now - 1000;
    while (frameSamples.length && frameSamples[0] < cutoff) frameSamples.shift();
  }

  function currentFps() {
    const now = performance.now();
    const cutoff = now - 1000;
    while (frameSamples.length && frameSamples[0] < cutoff) frameSamples.shift();
    return frameSamples.length;
  }

  const isGameWindow = win => Boolean(win && gameIds.has(win.dataset.app));
  const activeWindow = () => {
    const windows = [...document.querySelectorAll('.os-window[data-app]')]
      .filter(win => isGameWindow(win) && !win.classList.contains('is-min') && win.isConnected);
    return windows.sort((a, b) => (Number(b.style.zIndex) || 0) - (Number(a.style.zIndex) || 0))[0] || null;
  };
  const inferOwner = () => runningOwner;
  const isPaused = owner =>
    !owner ||
    !owner.isConnected ||
    owner.classList.contains('is-min') ||
    owner.classList.contains('is-paused') ||
    document.hidden;

  function runWithOwner(owner, callback, args = []) {
    const previous = runningOwner;
    runningOwner = owner;
    try {
      return callback(...args);
    } finally {
      runningOwner = previous;
    }
  }

  global.requestAnimationFrame = function guardedRequestAnimationFrame(callback) {
    const owner = inferOwner();
    if (!isGameWindow(owner) || typeof callback !== 'function') return nativeRaf(callback);

    const id = sequence++;
    const task = { owner, callback, nativeId: 0, cancelled: false, parked: false, tick: null };
    const tick = timestamp => {
      if (task.cancelled) {
        rafTasks.delete(id);
        return;
      }
      if (!owner.isConnected) {
        task.cancelled = true;
        rafTasks.delete(id);
        return;
      }
      if (isPaused(owner)) {
        task.parked = true;
        task.nativeId = 0;
        return;
      }
      const cap = numericFpsCap();
      if (cap > 0) {
        const minDelta = (1000 / cap) - 1.4;
        const lastTs = lastFrameByOwner.get(owner) || 0;
        if (lastTs > 0 && timestamp - lastTs < minDelta) {
          task.nativeId = nativeRaf(tick);
          return;
        }
        lastFrameByOwner.set(owner, timestamp);
      }
      recordFrameSample(performance.now());
      rafTasks.delete(id);
      runWithOwner(owner, callback, [timestamp]);
    };
    task.tick = tick;
    if (isPaused(owner)) {
      task.parked = true;
    } else {
      task.nativeId = nativeRaf(tick);
    }
    rafTasks.set(id, task);
    return id;
  };

  global.cancelAnimationFrame = function guardedCancelAnimationFrame(id) {
    const task = rafTasks.get(id);
    if (!task) return nativeCancelRaf(id);
    task.cancelled = true;
    task.parked = false;
    if (task.nativeId) nativeCancelRaf(task.nativeId);
    rafTasks.delete(id);
  };

  global.setTimeout = function guardedSetTimeout(callback, delay = 0, ...args) {
    const owner = inferOwner();
    if (!isGameWindow(owner) || typeof callback !== 'function') return nativeSetTimeout(callback, delay, ...args);

    const id = sequence++;
    const task = {
      owner,
      callback,
      args,
      remaining: Math.max(0, Number(delay) || 0),
      startedAt: performance.now(),
      nativeId: 0,
      cancelled: false,
      paused: false,
      parked: false,
      poll: null
    };

    const poll = () => {
      if (task.cancelled) {
        timeoutTasks.delete(id);
        return;
      }
      if (!owner.isConnected) {
        task.cancelled = true;
        timeoutTasks.delete(id);
        return;
      }
      const now = performance.now();
      if (isPaused(owner)) {
        if (!task.paused) {
          task.remaining = Math.max(0, task.remaining - (now - task.startedAt));
          task.paused = true;
        }
        task.startedAt = now;
        task.parked = true;
        task.nativeId = 0;
        return;
      }
      if (task.paused) {
        task.paused = false;
        task.startedAt = now;
      }
      if (task.remaining > 0) {
        const elapsed = now - task.startedAt;
        task.remaining = Math.max(0, task.remaining - elapsed);
        task.startedAt = now;
        if (task.remaining > 0) {
          task.nativeId = nativeSetTimeout(poll, task.remaining);
          return;
        }
      }
      recordFrameSample(now);
      timeoutTasks.delete(id);
      runWithOwner(owner, callback, args);
    };

    task.poll = poll;
    if (isPaused(owner)) {
      task.paused = true;
      task.parked = true;
    } else {
      task.nativeId = nativeSetTimeout(poll, task.remaining);
    }
    timeoutTasks.set(id, task);
    return id;
  };

  global.clearTimeout = function guardedClearTimeout(id) {
    const task = timeoutTasks.get(id);
    if (!task) return nativeClearTimeout(id);
    task.cancelled = true;
    task.parked = false;
    if (task.nativeId) nativeClearTimeout(task.nativeId);
    timeoutTasks.delete(id);
  };

  function wake() {
    for (const [id, task] of rafTasks) {
      if (task.cancelled || !task.owner?.isConnected) {
        if (task.nativeId) nativeCancelRaf(task.nativeId);
        rafTasks.delete(id);
        continue;
      }
      if (task.parked && !isPaused(task.owner)) {
        task.parked = false;
        task.nativeId = nativeRaf(task.tick);
      }
    }
    for (const [id, task] of timeoutTasks) {
      if (task.cancelled || !task.owner?.isConnected) {
        if (task.nativeId) nativeClearTimeout(task.nativeId);
        timeoutTasks.delete(id);
        continue;
      }
      if (task.parked && !isPaused(task.owner)) {
        task.parked = false;
        task.paused = false;
        task.startedAt = performance.now();
        task.nativeId = nativeSetTimeout(task.poll, Math.max(0, task.remaining));
      }
    }
  }

  const cancelOwner = owner => {
    if (!owner) return;
    for (const [id, task] of rafTasks) {
      if (task.owner !== owner) continue;
      task.cancelled = true;
      task.parked = false;
      if (task.nativeId) nativeCancelRaf(task.nativeId);
      rafTasks.delete(id);
    }
    for (const [id, task] of timeoutTasks) {
      if (task.owner !== owner) continue;
      task.cancelled = true;
      task.parked = false;
      if (task.nativeId) nativeClearTimeout(task.nativeId);
      timeoutTasks.delete(id);
    }
  };

  function setFpsCap(mode) {
    const next = ['30', '60', 'uncapped'].includes(String(mode)) ? String(mode) : '60';
    fpsCapMode = next;
    try {
      global.localStorage?.setItem('arcadeos:fpsCap', JSON.stringify(next));
    } catch {}
    return fpsCapMode;
  }

  function observeWindowMutations() {
    if (observer || !document.body) return;
    observer = new MutationObserver(() => wake());
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class']
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observeWindowMutations, { once: true });
  } else {
    observeWindowMutations();
  }

  document.addEventListener('visibilitychange', wake);
  global.addEventListener('focus', wake);

  const api = Object.freeze({
    activeWindow,
    isPaused,
    cancelOwner,
    wake,
    withOwner: (owner, fn) => runWithOwner(owner, fn, []),
    setNativeTimeout: (fn, delay = 0, ...args) => nativeSetTimeout(fn, delay, ...args),
    clearNativeTimeout: id => nativeClearTimeout(id),
    setFpsCap,
    getFpsCap: () => fpsCapMode,
    stats: () => ({
      animationFrames: rafTasks.size,
      timeouts: timeoutTasks.size,
      parkedFrames: [...rafTasks.values()].filter(t => t.parked).length,
      parkedTimeouts: [...timeoutTasks.values()].filter(t => t.parked).length,
      fps: currentFps(),
      fpsCap: fpsCapMode,
      activeOwner: activeWindow()?.dataset.app || null
    })
  });

  global.ArcadeLoopGuard = api;
  global.ArcadeOS = global.ArcadeOS || {};
  global.ArcadeOS.loopGuard = api;
  global.ArcadeOS.services = global.ArcadeOS.services || {};
  global.ArcadeOS.services.loopGuard = api;

  global.addEventListener('pagehide', () => {
    observer?.disconnect();
    for (const task of rafTasks.values()) if (task.nativeId) nativeCancelRaf(task.nativeId);
    for (const task of timeoutTasks.values()) if (task.nativeId) nativeClearTimeout(task.nativeId);
    rafTasks.clear();
    timeoutTasks.clear();
  }, { once: true });
})(window);
