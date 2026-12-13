(function installInputOwnershipGuard(global){
  if(global.ArcadeInputGuard) return;

  const nativeAdd = global.addEventListener.bind(global);
  const nativeRemove = global.removeEventListener.bind(global);
  const records = new WeakMap();
  const activeRegistrations = new Set();
  const GAME_SELECTOR = '[data-game], [data-exp-game]';
  let explicitOwner = null;
  let lastDispatchedKey = null;

  const captureValue = options => typeof options === 'boolean' ? options : Boolean(options?.capture);
  const isEditable = target => target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
  const visibleWindows = () => [...document.querySelectorAll('.os-window')]
    .filter(win => win.isConnected && !win.classList.contains('is-min') && win.getClientRects().length)
    .sort((a,b) => (Number(a.style.zIndex) || 0) - (Number(b.style.zIndex) || 0));
  const activeWindow = () => visibleWindows().at(-1) || null;
  const registrationOwner = () => {
    if (explicitOwner?.isConnected && explicitOwner.querySelector(GAME_SELECTOR)) return explicitOwner;
    const win = activeWindow();
    return win?.querySelector(GAME_SELECTOR) ? win : null;
  };
  const listenerCall = (listener, event) => typeof listener === 'function'
    ? listener.call(global, event)
    : listener?.handleEvent?.call(listener, event);

  global.addEventListener = function guardedAdd(type, listener, options){
    if(!listener || (type !== 'keydown' && type !== 'keyup')) return nativeAdd(type, listener, options);
    const owner = registrationOwner();
    if(!owner) return nativeAdd(type, listener, options);

    const capture = captureValue(options);
    const entry = { type, capture, owner, wrapped: null };
    const wrapped = event => {
      if(!owner.isConnected) {
        activeRegistrations.delete(entry);
        return;
      }
      if(type === 'keyup') return listenerCall(listener, event);
      if(document.hidden || owner.classList.contains('is-min') || owner.classList.contains('is-paused') || isEditable(event.target)) return;
      if(activeWindow() !== owner) return;
      if(event.ctrlKey || event.metaKey || event.altKey) return;
      lastDispatchedKey = { key: event.key, app: owner.dataset.app || null, time: Date.now() };
      return listenerCall(listener, event);
    };
    entry.wrapped = wrapped;

    const list = records.get(listener) || [];
    list.push(entry);
    records.set(listener, list);
    activeRegistrations.add(entry);
    return nativeAdd(type, wrapped, options);
  };

  global.removeEventListener = function guardedRemove(type, listener, options){
    const capture = captureValue(options);
    const list = records.get(listener);
    const index = list?.findIndex(record => record.type === type && record.capture === capture) ?? -1;
    if(index < 0) return nativeRemove(type, listener, options);
    const [removed] = list.splice(index, 1);
    activeRegistrations.delete(removed);
    if(!list.length) records.delete(listener);
    return nativeRemove(type, removed.wrapped, options);
  };

  function pruneDisconnected() {
    for (const entry of activeRegistrations) {
      if (!entry.owner?.isConnected) activeRegistrations.delete(entry);
    }
  }

  const api = Object.freeze({
    version: 2,
    getActiveWindow: activeWindow,
    getActiveGame(){
      const win = activeWindow();
      return win?.querySelector(GAME_SELECTOR)?.dataset.game || win?.querySelector(GAME_SELECTOR)?.dataset.expGame || null;
    },
    isInputAllowed(win){
      return Boolean(
        win?.isConnected &&
        !document.hidden &&
        !win.classList.contains('is-min') &&
        !win.classList.contains('is-paused') &&
        !isEditable(document.activeElement) &&
        activeWindow() === win
      );
    },
    isAppFocused(appId){
      const win = activeWindow();
      return Boolean(win && win.dataset.app === appId && !document.hidden && !win.classList.contains('is-min'));
    },
    withOwner(win, fn){
      const prev = explicitOwner;
      explicitOwner = win;
      try {
        return fn();
      } finally {
        explicitOwner = prev;
      }
    },
    getInspectorSnapshot(){
      pruneDisconnected();
      const activeWin = activeWindow();
      const byApp = {};
      for (const entry of activeRegistrations) {
        const id = entry.owner?.dataset.app || 'unknown';
        byApp[id] = (byApp[id] || 0) + 1;
      }
      const windows = [...document.querySelectorAll('.os-window[data-app]')].map(win => ({
        app: win.dataset.app,
        zIndex: Number(win.style.zIndex) || 0,
        minimized: win.classList.contains('is-min'),
        paused: win.classList.contains('is-paused'),
        inputAllowed: api.isInputAllowed(win)
      }));
      return {
        focusedWindow: activeWin?.dataset.app || null,
        activeGameOwner: api.getActiveGame(),
        editableLock: isEditable(document.activeElement),
        documentHidden: document.hidden,
        guardedListeners: activeRegistrations.size,
        listenersByApp: byApp,
        lastDispatchedKey,
        windows
      };
    }
  });

  function attach(){
    if(!global.ArcadeOS) return global.requestAnimationFrame(attach);
    global.ArcadeOS.inputGuard = api;
    if(global.ArcadeOS.services) global.ArcadeOS.services.inputGuard = api;
  }

  global.ArcadeInputGuard = api;
  attach();
})(window);
