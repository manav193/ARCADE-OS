const GATED_IDS = new Set(['developer', 'overdrive']);
const THEME_CYCLE = ['', 'theme-violet', 'theme-amber', 'theme-emerald', 'theme-crimson'];
const THEME_NAMES = {
  '': 'Cyan Grid',
  'theme-violet': 'Violet Core',
  'theme-amber': 'Amber Alert',
  'theme-emerald': 'Emerald Matrix',
  'theme-crimson': 'Crimson Pulse'
};

export function scoreMatch(rawQuery, title, keywords = '') {
  const query = String(rawQuery || '').trim().toLowerCase();
  if (!query) return 1;
  const target = String(title || '').toLowerCase();
  const haystack = `${target} ${String(keywords || '').toLowerCase()}`.trim();

  if (target === query) return 1000;
  if (target.startsWith(query)) return 800 - (target.length - query.length);

  const wordStart = target.indexOf(` ${query}`);
  if (wordStart !== -1) return 650 - wordStart;

  const titleIndex = target.indexOf(query);
  if (titleIndex !== -1) return 500 - titleIndex;

  const haystackIndex = haystack.indexOf(query);
  if (haystackIndex !== -1) return 350 - Math.min(200, haystackIndex);

  // Ordered character subsequence match for fast fuzzy typing (e.g. "mc" -> "Maze Chomp")
  let qi = 0;
  let gaps = 0;
  let lastIdx = -1;
  for (let i = 0; i < haystack.length && qi < query.length; i++) {
    if (haystack[i] === query[qi]) {
      if (lastIdx !== -1 && i - lastIdx > 1) gaps += i - lastIdx - 1;
      lastIdx = i;
      qi++;
    }
  }
  if (qi === query.length) {
    return Math.max(20, 200 - gaps * 3);
  }
  return 0;
}

export function filterCommands(commands, rawQuery, limit = 18) {
  const query = String(rawQuery || '').trim();
  if (!query) return commands.slice(0, limit);

  return commands
    .map((cmd, index) => ({
      cmd,
      index,
      score: scoreMatch(query, cmd.title, `${cmd.keywords || ''} ${cmd.group || ''} ${cmd.subtitle || ''}`)
    }))
    .filter(item => item.score > 0)
    .sort((a, b) => (b.score - a.score) || (a.index - b.index))
    .slice(0, limit)
    .map(item => item.cmd);
}

export function installCommandPalette(ArcadeOS) {
  if (!ArcadeOS || ArcadeOS.commandPaletteInstalled) return;

  const isCoreEmbed = () => Boolean(ArcadeOS.embed?.isCoreEmbed || document.body.classList.contains('embed-core-mode'));

  const dialog = document.createElement('dialog');
  dialog.className = 'cmd-palette';
  dialog.dataset.commandPalette = '';
  dialog.setAttribute('closedby', 'any');
  dialog.setAttribute('aria-label', 'ArcadeOS Command Palette');
  dialog.innerHTML = `
    <div class="cmd-palette__surface">
      <div class="cmd-palette__header">
        <span class="cmd-palette__search-icon" aria-hidden="true">⌕</span>
        <input
          type="search"
          class="cmd-palette__input"
          data-palette-input
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls="cmd-palette-list"
          aria-label="Search ArcadeOS apps and commands"
          placeholder="Search apps, games, skins, or actions…"
          autocomplete="off"
          spellcheck="false"
          autofocus
        >
        <button type="button" class="cmd-palette__close" data-palette-close aria-label="Close command palette">ESC</button>
      </div>
      <ul id="cmd-palette-list" class="cmd-palette__list" role="listbox" aria-label="Command results" data-palette-list></ul>
      <footer class="cmd-palette__footer">
        <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
        <span><kbd>↵</kbd> Run</span>
        <span><kbd>Esc</kbd> Close</span>
        <span class="cmd-palette__shortcut"><kbd>Ctrl</kbd>+<kbd>K</kbd></span>
      </footer>
    </div>
  `;
  document.body.appendChild(dialog);

  const input = dialog.querySelector('[data-palette-input]');
  const list = dialog.querySelector('[data-palette-list]');
  const closeBtn = dialog.querySelector('[data-palette-close]');

  let allCommands = [];
  let visibleCommands = [];
  let activeIndex = 0;

  // Light-dismiss fallback for browsers without native closedby="any" support (e.g. Safari)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = event => {
      const rect = dialog.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
    };
    dialog.addEventListener('pointerdown', event => {
      pressedOutside = isOutside(event);
    });
    dialog.addEventListener('pointerup', event => {
      if (pressedOutside && isOutside(event) && dialog.open) {
        close();
      }
      pressedOutside = false;
    });
  }

  closeBtn?.addEventListener('click', () => close());

  input?.addEventListener('input', () => {
    activeIndex = 0;
    renderResults();
  });

  input?.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (visibleCommands.length) {
        activeIndex = (activeIndex + 1) % visibleCommands.length;
        syncActiveOption();
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (visibleCommands.length) {
        activeIndex = (activeIndex - 1 + visibleCommands.length) % visibleCommands.length;
        syncActiveOption();
      }
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      if (visibleCommands.length) {
        activeIndex = 0;
        syncActiveOption();
      }
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      if (visibleCommands.length) {
        activeIndex = visibleCommands.length - 1;
        syncActiveOption();
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const target = visibleCommands[activeIndex];
      if (target) executeCommand(target);
    }
  });

  list?.addEventListener('click', event => {
    const item = event.target.closest('[data-palette-index]');
    if (!item) return;
    const idx = Number(item.dataset.paletteIndex);
    const target = visibleCommands[idx];
    if (target) executeCommand(target);
  });

  list?.addEventListener('pointermove', event => {
    const item = event.target.closest('[data-palette-index]');
    if (!item) return;
    const idx = Number(item.dataset.paletteIndex);
    if (Number.isInteger(idx) && idx !== activeIndex) {
      activeIndex = idx;
      syncActiveOption(false);
    }
  });

  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') event.stopPropagation();
  });

  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
    if (input) input.value = '';
  });

  document.addEventListener('keydown', event => {
    if (isCoreEmbed()) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      toggle();
    }
  });

  function getCommands() {
    const snapshot = ArcadeOS.windowState?.getSnapshot?.() || { openApps: [], minimizedApps: [], visibleApps: [] };
    const openSet = new Set(snapshot.openApps || []);
    const minSet = new Set(snapshot.minimizedApps || []);
    const recents = ArcadeOS.navigation?.recents || [];
    const recentOrder = new Map(recents.map((id, i) => [id, i]));
    const authorized = Boolean(ArcadeOS.cheats?.authorized);

    const appEntries = [...(ArcadeOS.registry?.values?.() || [])]
      .filter(app => app?.id && (!GATED_IDS.has(app.id) || authorized))
      .sort((a, b) => {
        const ra = recentOrder.has(a.id) ? recentOrder.get(a.id) : 999;
        const rb = recentOrder.has(b.id) ? recentOrder.get(b.id) : 999;
        if (ra !== rb) return ra - rb;
        return String(a.name || a.title || a.id).localeCompare(String(b.name || b.title || b.id));
      })
      .map(app => {
        const badge = openSet.has(app.id)
          ? (minSet.has(app.id) ? 'MINIMIZED' : 'OPEN')
          : (recentOrder.has(app.id) ? 'RECENT' : 'APP');
        return {
          id: `app:${app.id}`,
          group: 'APPS',
          icon: app.icon || '◆',
          title: app.name || app.title || app.id,
          subtitle: app.description || `Open ${app.id}`,
          badge,
          keywords: `${app.id} ${app.title || ''} ${app.category || ''} open launch`,
          run: () => ArcadeOS.openApp?.(app.id)
        };
      });

    const visibleWindows = getVisibleWindows();
    const openWindows = getAllWindows();
    const windowActions = [
      {
        id: 'window:tile',
        group: 'WINDOW',
        icon: '⊞',
        title: 'Tile Open Windows',
        subtitle: visibleWindows.length
          ? `Arrange ${visibleWindows.length} visible window${visibleWindows.length === 1 ? '' : 's'} into a grid`
          : 'Arrange open windows into a clean grid',
        badge: 'ACTION',
        keywords: 'tile grid arrange snap layout split windows',
        run: () => tileWindows()
      },
      {
        id: 'window:cascade',
        group: 'WINDOW',
        icon: '❐',
        title: 'Cascade Open Windows',
        subtitle: 'Stack visible windows neatly in sequence',
        badge: 'ACTION',
        keywords: 'cascade stack arrange windows reset layout',
        run: () => cascadeWindows()
      },
      {
        id: 'window:minimize-all',
        group: 'WINDOW',
        icon: '—',
        title: 'Minimize All Windows',
        subtitle: 'Show the ArcadeOS desktop',
        badge: 'DESKTOP',
        keywords: 'minimize hide all windows show desktop',
        run: () => minimizeAllWindows()
      },
      {
        id: 'window:close-all',
        group: 'WINDOW',
        icon: '×',
        title: 'Close All Windows',
        subtitle: openWindows.length
          ? `Close ${openWindows.length} open window${openWindows.length === 1 ? '' : 's'}`
          : 'Close every open application window',
        badge: 'ACTION',
        keywords: 'close clear all windows quit',
        run: () => closeAllWindows()
      }
    ];

    const currentSkin = ArcadeOS.getSkin?.() || ArcadeOS.storage?.get('uiSkin', 'neon') || 'neon';
    const unlockedSkins = (ArcadeOS.progression?.getSkins?.() || [
      { id: 'neon', name: 'Neon Cyber', unlocked: true },
      { id: 'classic-retro', name: 'Classic 80s Cabinet', unlocked: true }
    ]).filter(skin => skin.unlocked);

    const skinActions = unlockedSkins.map(skin => ({
      id: `skin:${skin.id}`,
      group: 'APPEARANCE',
      icon: '◈',
      title: `Switch Skin: ${skin.name}`,
      subtitle: skin.desc || `Activate ${skin.name} interface skin`,
      badge: currentSkin === skin.id ? 'ACTIVE' : 'SKIN',
      keywords: `skin theme cabinet retro ui ${skin.id} ${skin.name}`,
      run: () => {
        const applied = ArcadeOS.applySkin ? ArcadeOS.applySkin(skin.id, true) : skin.id;
        ArcadeOS.bus?.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'uiSkin', value: applied } }));
        ArcadeOS.toast?.(`SKIN // ${skin.name.toUpperCase()}`);
      }
    }));

    const currentTheme = ArcadeOS.storage?.get('theme', '') || '';
    const crtEnabled = Boolean(ArcadeOS.storage?.get('crtEffects', false));
    const reduceMotion = Boolean(ArcadeOS.storage?.get('reduceMotion', false));
    const sfxEnabled = Boolean(ArcadeOS.storage?.get('sfxEnabled', ArcadeOS.storage?.get('sound', true)));
    const musicEnabled = Boolean(ArcadeOS.storage?.get('musicEnabled', true));

    const systemActions = [
      {
        id: 'system:cycle-theme',
        group: 'APPEARANCE',
        icon: '◐',
        title: 'Cycle Accent Theme',
        subtitle: `Current: ${THEME_NAMES[currentTheme] || 'Cyan Grid'}`,
        badge: 'THEME',
        keywords: 'accent color theme palette cyan violet amber emerald crimson',
        run: () => cycleTheme()
      },
      {
        id: 'system:toggle-crt',
        group: 'APPEARANCE',
        icon: '▤',
        title: crtEnabled ? 'Disable CRT Scanlines' : 'Enable CRT Scanlines',
        subtitle: 'Toggle retro phosphor scanlines and cabinet vignette',
        badge: crtEnabled ? 'ON' : 'OFF',
        keywords: 'crt scanlines retro display overlay filter',
        run: () => toggleCrt()
      },
      {
        id: 'system:toggle-motion',
        group: 'APPEARANCE',
        icon: '◇',
        title: reduceMotion ? 'Enable Motion Effects' : 'Reduce Motion Effects',
        subtitle: 'Toggle UI animations and game particle layers',
        badge: reduceMotion ? 'REDUCED' : 'FULL',
        keywords: 'reduce motion animation accessibility particles',
        run: () => toggleReduceMotion()
      },
      {
        id: 'audio:toggle-sfx',
        group: 'AUDIO',
        icon: '♪',
        title: sfxEnabled ? 'Mute Chiptune SFX' : 'Enable Chiptune SFX',
        subtitle: 'Toggle synthesized UI and gameplay sound effects',
        badge: sfxEnabled ? 'ON' : 'MUTED',
        keywords: 'sound sfx audio mute unmute chiptune',
        run: () => toggleSfx()
      },
      {
        id: 'audio:toggle-music',
        group: 'AUDIO',
        icon: '♫',
        title: musicEnabled ? 'Mute Background Music' : 'Enable Background Music',
        subtitle: 'Toggle procedural per-game chiptune loops',
        badge: musicEnabled ? 'ON' : 'MUTED',
        keywords: 'music soundtrack bgm mute unmute audio',
        run: () => toggleMusic()
      }
    ];

    return [...appEntries, ...windowActions, ...skinActions, ...systemActions];
  }

  function renderResults() {
    if (!list) return;
    const query = input?.value || '';
    visibleCommands = filterCommands(allCommands, query, 20);
    if (activeIndex >= visibleCommands.length) activeIndex = 0;

    if (!visibleCommands.length) {
      list.innerHTML = `<li class="cmd-palette__empty" role="presentation">No matching apps or commands for "${escapeHtml(query.trim())}"</li>`;
      input?.removeAttribute('aria-activedescendant');
      return;
    }

    let lastGroup = '';
    const html = [];
    visibleCommands.forEach((cmd, idx) => {
      if (!query.trim() && cmd.group !== lastGroup) {
        lastGroup = cmd.group;
        html.push(`<li class="cmd-palette__group" role="presentation">${escapeHtml(cmd.group)}</li>`);
      }
      const selected = idx === activeIndex;
      html.push(`
        <li
          id="cmd-palette-opt-${idx}"
          class="cmd-palette__item${selected ? ' is-selected' : ''}"
          role="option"
          aria-selected="${selected}"
          data-palette-index="${idx}"
        >
          <span class="cmd-palette__icon" aria-hidden="true">${escapeHtml(cmd.icon)}</span>
          <span class="cmd-palette__meta">
            <strong>${escapeHtml(cmd.title)}</strong>
            <small>${escapeHtml(cmd.subtitle || '')}</small>
          </span>
          <span class="cmd-palette__badge">${escapeHtml(cmd.badge || cmd.group)}</span>
        </li>
      `);
    });

    list.innerHTML = html.join('');
    syncActiveOption(false);
  }

  function syncActiveOption(scroll = true) {
    if (!list) return;
    const items = list.querySelectorAll('[data-palette-index]');
    items.forEach(item => {
      const selected = Number(item.dataset.paletteIndex) === activeIndex;
      item.classList.toggle('is-selected', selected);
      item.setAttribute('aria-selected', String(selected));
      if (selected) {
        input?.setAttribute('aria-activedescendant', item.id);
        if (scroll) item.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function executeCommand(command) {
    close();
    ArcadeOS.audio?.play?.('select');
    command.run?.();
  }

  function open(initialQuery = '') {
    if (isCoreEmbed()) return false;
    allCommands = getCommands();
    activeIndex = 0;
    if (input) input.value = String(initialQuery || '');
    renderResults();
    if (!dialog.open) {
      dialog.showModal();
    }
    input?.focus();
    input?.select();
    ArcadeOS.audio?.play?.('menu');
    return true;
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  function toggle() {
    if (dialog.open) {
      close();
      return false;
    }
    return open();
  }

  function getAllWindows() {
    return [...document.querySelectorAll('.os-window[data-app]')];
  }

  function getVisibleWindows() {
    return getAllWindows().filter(win => !win.classList.contains('is-min'));
  }

  function getSafeBounds() {
    const b = ArcadeOS.windowState?.getBounds?.();
    if (b) return b;
    return {
      minLeft: 12,
      minTop: 62,
      topbarHeight: 54,
      dockHeight: 86,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight
    };
  }

  function tileWindows() {
    const wins = getVisibleWindows();
    if (!wins.length) {
      ArcadeOS.toast?.('NO OPEN WINDOWS TO TILE');
      return;
    }
    const bounds = getSafeBounds();
    const gap = 10;
    const availW = Math.max(280, bounds.viewportWidth - bounds.minLeft - 12);
    const availH = Math.max(220, bounds.viewportHeight - bounds.minTop - bounds.dockHeight - 12);
    const cols = wins.length === 1 ? 1 : Math.ceil(Math.sqrt(wins.length));
    const rows = Math.ceil(wins.length / cols);
    const cellW = Math.max(280, Math.floor((availW - gap * (cols - 1)) / cols));
    const cellH = Math.max(220, Math.floor((availH - gap * (rows - 1)) / rows));

    wins.forEach((win, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      win.classList.remove('is-max', 'is-min');
      win.style.transform = 'none';
      win.style.width = `${cellW}px`;
      win.style.height = `${cellH}px`;
      win.style.left = `${Math.round(bounds.minLeft + col * (cellW + gap))}px`;
      win.style.top = `${Math.round(bounds.minTop + row * (cellH + gap))}px`;
    });
    ArcadeOS.windowState?.sync?.();
    ArcadeOS.toast?.(`TILED ${wins.length} WINDOW${wins.length === 1 ? '' : 'S'}`);
  }

  function cascadeWindows() {
    const wins = getVisibleWindows();
    if (!wins.length) {
      ArcadeOS.toast?.('NO OPEN WINDOWS TO CASCADE');
      return;
    }
    const bounds = getSafeBounds();
    wins.forEach((win, i) => {
      win.classList.remove('is-max', 'is-min');
      win.style.transform = 'none';
      win.style.width = '';
      win.style.height = '';
      const offset = (i % 6) * 28;
      win.style.left = `${Math.round(bounds.minLeft + 16 + offset)}px`;
      win.style.top = `${Math.round(bounds.minTop + 12 + offset)}px`;
    });
    ArcadeOS.windowState?.clampAll?.();
    ArcadeOS.windowState?.sync?.();
    ArcadeOS.toast?.(`CASCADED ${wins.length} WINDOW${wins.length === 1 ? '' : 'S'}`);
  }

  function minimizeAllWindows() {
    const wins = getVisibleWindows();
    wins.forEach(win => win.classList.add('is-min'));
    ArcadeOS.windowState?.sync?.();
    ArcadeOS.toast?.(wins.length ? 'DESKTOP SHOWN' : 'DESKTOP ALREADY CLEAR');
  }

  function closeAllWindows() {
    const wins = getAllWindows();
    if (!wins.length) {
      ArcadeOS.toast?.('NO OPEN WINDOWS');
      return;
    }
    wins.forEach(win => win.querySelector('[data-close]')?.click());
    ArcadeOS.windowState?.sync?.();
    ArcadeOS.toast?.(`CLOSED ${wins.length} WINDOW${wins.length === 1 ? '' : 'S'}`);
  }

  function cycleTheme() {
    const current = ArcadeOS.storage?.get('theme', '') || '';
    const idx = THEME_CYCLE.indexOf(current);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    const applied = ArcadeOS.applyTheme ? ArcadeOS.applyTheme(next, true) : next;
    ArcadeOS.bus?.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'theme', value: applied } }));
    ArcadeOS.toast?.(`THEME // ${(THEME_NAMES[applied] || 'CYAN GRID').toUpperCase()}`);
  }

  function toggleCrt() {
    const next = !Boolean(ArcadeOS.storage?.get('crtEffects', false));
    document.body.classList.toggle('crt-effects', next);
    ArcadeOS.storage?.set('crtEffects', next);
    ArcadeOS.bus?.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'crtEffects', value: next } }));
    ArcadeOS.toast?.(`CRT SCANLINES // ${next ? 'ON' : 'OFF'}`);
  }

  function toggleReduceMotion() {
    const next = !Boolean(ArcadeOS.storage?.get('reduceMotion', false));
    document.body.classList.toggle('reduce-motion', next);
    ArcadeOS.storage?.set('reduceMotion', next);
    ArcadeOS.bus?.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'reduceMotion', value: next } }));
    ArcadeOS.toast?.(`REDUCE MOTION // ${next ? 'ON' : 'OFF'}`);
  }

  function toggleSfx() {
    const current = Boolean(ArcadeOS.storage?.get('sfxEnabled', ArcadeOS.storage?.get('sound', true)));
    const next = !current;
    ArcadeOS.storage?.set('sfxEnabled', next);
    if (next) ArcadeOS.storage?.set('sound', true);
    ArcadeOS.audio?.setEnabled?.(next);
    ArcadeOS.music?.setSfxEnabled?.(next);
    if (next) ArcadeOS.audio?.play?.('confirm');
    ArcadeOS.bus?.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'sfxEnabled', value: next } }));
    ArcadeOS.toast?.(`CHIPTUNE SFX // ${next ? 'ON' : 'MUTED'}`);
  }

  function toggleMusic() {
    const current = Boolean(ArcadeOS.storage?.get('musicEnabled', true));
    const next = !current;
    ArcadeOS.storage?.set('musicEnabled', next);
    if (next) ArcadeOS.storage?.set('sound', true);
    ArcadeOS.music?.setEnabled?.(next);
    ArcadeOS.bus?.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'musicEnabled', value: next } }));
    ArcadeOS.toast?.(`BACKGROUND MUSIC // ${next ? 'ON' : 'MUTED'}`);
  }

  const api = {
    open,
    close,
    toggle,
    isOpen: () => dialog.open,
    getCommands,
    runCommand: id => {
      const target = getCommands().find(cmd => cmd.id === id);
      if (!target) return false;
      executeCommand(target);
      return true;
    }
  };

  ArcadeOS.commandPaletteInstalled = true;
  ArcadeOS.palette = api;
  if (ArcadeOS.services) ArcadeOS.services.palette = api;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[ch]);
}
