const APP_TITLE = 'ArcadeOS';

export function installWindowStateSync(ArcadeOS) {
  if (!ArcadeOS || ArcadeOS.windowState) return;
  const layer = document.querySelector('[data-window-layer]');
  if (!layer) return;

  let frame = 0;
  let previousSignature = '';
  const observer = new MutationObserver(scheduleSync);
  observer.observe(layer, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'data-app']
  });

  ArcadeOS.bus?.addEventListener('app:opened', scheduleSync);
  ArcadeOS.bus?.addEventListener('app:closed', scheduleSync);
  ArcadeOS.bus?.addEventListener('workspace:restored', scheduleSync);
  window.addEventListener('resize', scheduleSync, { passive: true });
  window.addEventListener('pagehide', destroy, { once: true });

  const api = {
    sync: syncNow,
    clampAll: clampAllWindows,
    clampWindow,
    getBounds: getSafeViewportBounds,
    getSnapshot,
    get focusedApp() { return getSnapshot().focusedApp; },
    get openApps() { return getSnapshot().openApps; },
    get minimizedApps() { return getSnapshot().minimizedApps; },
    destroy
  };

  ArcadeOS.windowState = api;
  ArcadeOS.clampWindow = clampWindow;
  if (ArcadeOS.services) ArcadeOS.services.windowState = api;
  scheduleSync();

  function scheduleSync() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(syncNow);
  }

  function getSafeViewportBounds() {
    const isCore = document.body.classList.contains('embed-core-mode');
    if (isCore) {
      return { minLeft: 0, minTop: 0, topbarHeight: 0, dockHeight: 0, viewportWidth: window.innerWidth, viewportHeight: window.innerHeight };
    }
    const topbar = document.querySelector('.topbar');
    const topbarVisible = topbar && getComputedStyle(topbar).display !== 'none';
    const topbarHeight = topbarVisible ? Math.round(topbar.getBoundingClientRect().height) || 54 : 0;

    const rail = document.querySelector('[data-command-rail]');
    const railVisible = rail && window.innerWidth > 860 && getComputedStyle(rail).display !== 'none';
    const railWidth = railVisible ? Math.round(rail.getBoundingClientRect().width) : 0;

    const dock = document.querySelector('.dock');
    const dockVisible = dock && getComputedStyle(dock).display !== 'none';
    const dockRect = dockVisible ? dock.getBoundingClientRect() : null;
    const dockHeight = dockRect && dockRect.height > 0 ? Math.max(0, window.innerHeight - Math.round(dockRect.top)) : 0;

    return {
      minLeft: railWidth + 8,
      minTop: topbarHeight + 8,
      topbarHeight,
      dockHeight,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight
    };
  }

  function clampWindow(win) {
    if (!win || !win.isConnected || win.classList.contains('is-min') || win.classList.contains('is-max')) return;
    if (document.body.classList.contains('embed-core-mode')) return;

    const bounds = getSafeViewportBounds();
    const rect = win.getBoundingClientRect();
    const winW = Math.round(rect.width || win.offsetWidth || 320);
    const winH = Math.round(rect.height || win.offsetHeight || 240);

    const maxLeft = Math.max(bounds.minLeft, bounds.viewportWidth - winW - 8);
    const fitBottomMax = bounds.viewportHeight - winH - bounds.dockHeight - 8;
    const titleSafeMax = bounds.viewportHeight - 64;
    const maxTop = Math.max(bounds.minTop, Math.min(titleSafeMax, Math.max(bounds.minTop, fitBottomMax)));

    const currentLeft = Number.isFinite(parseFloat(win.style.left)) && !String(win.style.left).includes('%')
      ? parseFloat(win.style.left)
      : rect.left;
    const currentTop = Number.isFinite(parseFloat(win.style.top)) && !String(win.style.top).includes('%')
      ? parseFloat(win.style.top)
      : rect.top;

    const nextLeft = Math.round(Math.max(bounds.minLeft, Math.min(currentLeft, maxLeft)));
    const nextTop = Math.round(Math.max(bounds.minTop, Math.min(currentTop, Math.min(titleSafeMax, Math.max(bounds.minTop, titleSafeMax)))));

    // For initial or resized clamping, keep strictly >= minTop and <= viewportHeight - 64
    const finalTop = Math.max(bounds.minTop, Math.min(nextTop, Math.max(bounds.minTop, bounds.viewportHeight - 64)));

    if (win.style.transform && win.style.transform !== 'none') {
      win.style.transform = 'none';
    }
    if (Math.abs(rect.left - nextLeft) > 0.5 || String(win.style.left).includes('%') || !win.style.left) {
      win.style.left = `${nextLeft}px`;
    }
    if (rect.top < bounds.minTop - 0.5 || rect.top > Math.max(bounds.minTop, bounds.viewportHeight - 64) + 0.5 || String(win.style.top).includes('%') || !win.style.top) {
      const targetTop = rect.top < bounds.minTop ? bounds.minTop : Math.min(finalTop, maxTop);
      win.style.top = `${Math.round(Math.max(bounds.minTop, targetTop))}px`;
    }
  }

  function clampAllWindows() {
    if (document.body.classList.contains('embed-core-mode')) return;
    layer.querySelectorAll('.os-window[data-app]').forEach(clampWindow);
  }

  function getSnapshot() {
    const windows = [...layer.querySelectorAll('.os-window[data-app]')];
    const visible = windows.filter(win => !win.classList.contains('is-min'));
    const focused = visible
      .slice()
      .sort((a, b) => zIndex(b) - zIndex(a))[0] || null;

    return {
      total: windows.length,
      visible: visible.length,
      minimized: windows.length - visible.length,
      openApps: windows.map(win => win.dataset.app).filter(Boolean),
      visibleApps: visible.map(win => win.dataset.app).filter(Boolean),
      minimizedApps: windows.filter(win => win.classList.contains('is-min')).map(win => win.dataset.app).filter(Boolean),
      focusedApp: focused?.dataset.app || null,
      maximizedApp: visible.find(win => win.classList.contains('is-max'))?.dataset.app || null
    };
  }

  function syncNow() {
    clampAllWindows();
    const snapshot = getSnapshot();
    const signature = JSON.stringify(snapshot);
    updateWindowAttributes(snapshot);
    updateLaunchSurfaces(snapshot);
    updateDocumentState(snapshot);
    ArcadeOS.animations?.sync?.();

    if (signature !== previousSignature) {
      previousSignature = signature;
      ArcadeOS.bus?.dispatchEvent(new CustomEvent('window:state', { detail: snapshot }));
    }
    return snapshot;
  }

  function updateWindowAttributes(snapshot) {
    layer.querySelectorAll('.os-window[data-app]').forEach(win => {
      const focused = win.dataset.app === snapshot.focusedApp && !win.classList.contains('is-min');
      win.classList.toggle('is-focused', focused);
      win.setAttribute('aria-hidden', String(win.classList.contains('is-min')));
      win.toggleAttribute('inert', win.classList.contains('is-min'));
      win.setAttribute('aria-label', `${win.querySelector('.window-title')?.textContent || win.dataset.app} window`);
    });
  }

  function updateLaunchSurfaces(snapshot) {
    const open = new Set(snapshot.openApps);
    const visible = new Set(snapshot.visibleApps);
    const focused = snapshot.focusedApp;

    document.querySelectorAll('[data-rail-open],[data-open]').forEach(control => {
      const id = control.dataset.railOpen || control.dataset.open;
      if (!id) return;
      const isOpen = open.has(id);
      const isVisible = visible.has(id);
      control.classList.toggle('is-open', isOpen);
      control.classList.toggle('is-active', isVisible);
      control.classList.toggle('is-focused', id === focused);
      if (control.matches('button')) control.setAttribute('aria-pressed', String(isVisible));
      if (id === focused) control.setAttribute('aria-current', 'true');
      else control.removeAttribute('aria-current');
    });

    document.querySelectorAll('[data-open-window-count]').forEach(node => {
      node.textContent = String(snapshot.visible);
    });
  }

  function updateDocumentState(snapshot) {
    document.body.dataset.openWindows = String(snapshot.total);
    document.body.dataset.visibleWindows = String(snapshot.visible);
    if (snapshot.focusedApp) document.body.dataset.activeApp = snapshot.focusedApp;
    else delete document.body.dataset.activeApp;

    const app = snapshot.focusedApp ? ArcadeOS.registry?.get(snapshot.focusedApp) : null;
    document.title = app ? `${app.name || app.title} · ${APP_TITLE}` : APP_TITLE;

    const status = document.querySelector('[data-status]');
    if (status) {
      status.textContent = snapshot.focusedApp
        ? `${String(app?.name || snapshot.focusedApp).toUpperCase()} ACTIVE`
        : navigator.onLine ? 'ONLINE' : 'OFFLINE';
    }
  }

  function destroy() {
    cancelAnimationFrame(frame);
    observer.disconnect();
    ArcadeOS.bus?.removeEventListener('app:opened', scheduleSync);
    ArcadeOS.bus?.removeEventListener('app:closed', scheduleSync);
    ArcadeOS.bus?.removeEventListener('workspace:restored', scheduleSync);
    window.removeEventListener('resize', scheduleSync);
  }
}

function zIndex(win) {
  return Number.parseInt(win.style.zIndex || getComputedStyle(win).zIndex, 10) || 0;
}
