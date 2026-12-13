const UI_SKINS = [
  { id: 'neon', name: 'Neon Cyber', badge: 'DEFAULT', desc: 'Sleek dark glass & cyan neon glow' },
  { id: 'classic-retro', name: 'Classic 80s Cabinet', badge: 'CRT', desc: 'Pure-black slate, CRT phosphor green & silver pixel borders' },
  { id: 'dmg-handheld', name: 'DMG Handheld', badge: 'LVL 3', desc: 'Classic olive dot-matrix handheld LCD aesthetic' },
  { id: 'synth-gold', name: 'Synth Gold', badge: 'LVL 5', desc: 'Deep indigo & electric gold arcade aesthetic' },
  { id: 'nimo-matrix', name: 'NIMO Matrix', badge: 'SECRET', desc: 'Pitch-black & neon-emerald NIMO terminal skin' }
];

const THEMES = [
  { id: '', name: 'Cyan Grid', swatch: '#67e8f9' },
  { id: 'theme-violet', name: 'Violet Core', swatch: '#c4b5fd' },
  { id: 'theme-amber', name: 'Amber Alert', swatch: '#fbbf24' },
  { id: 'theme-emerald', name: 'Emerald Matrix', swatch: '#34d399' },
  { id: 'theme-crimson', name: 'Crimson Pulse', swatch: '#fb7185' }
];

const FPS_MODES = [
  { id: '60', name: '60 FPS · Standard' },
  { id: '30', name: '30 FPS · Eco Saver' },
  { id: 'uncapped', name: 'Uncapped · Max Refresh' }
];

export function installSystemApps(ArcadeOS) {
  if (!ArcadeOS || ArcadeOS.systemAppsInstalled) return;
  const { registerApp, bus, storage, registry } = ArcadeOS;

  const settingRow = (title, description, control) => `
    <div class="setting">
      <div><strong>${title}</strong><small>${description}</small></div>
      ${control}
    </div>`;

  function resolveMasterVolume() {
    const v = storage.get('masterVolume', null);
    if (typeof v === 'number' && Number.isFinite(v)) return Math.max(0, Math.min(100, Math.round(v)));
    const legacy = Number(storage.get('musicVolume', 0.16));
    return Math.max(0, Math.min(100, Math.round((legacy / 0.4) * 100)));
  }

  function renderSettings() {
    const activeSkinVal = ArcadeOS.getSkin ? ArcadeOS.getSkin() : storage.get('uiSkin', 'neon');
    const skinList = ArcadeOS.progression?.getSkins?.() || UI_SKINS.map(s => ({ ...s, unlocked: s.id === 'neon' || s.id === 'classic-retro' }));
    const currentSkin = skinList.some(s => s.id === activeSkinVal && s.unlocked) ? activeSkinVal : 'neon';
    const currentTheme = storage.get('theme', '');
    const masterVol = resolveMasterVolume();
    const sfxEnabled = storage.get('sfxEnabled', storage.get('sound', true));
    const musicEnabled = storage.get('musicEnabled', true);
    const crtEnabled = storage.get('crtEffects', false);
    const reduceMotion = storage.get('reduceMotion', false);
    const fpsCap = storage.get('fpsCap', '60');
    const showBoot = storage.get('showBoot', true);
    const nimoAuthorized = Boolean(ArcadeOS.cheats?.authorized);

    return `
      <div class="system-panel">
        <div class="system-panel__hero">
          <span>ARCADEOS CONTROL CENTER</span>
          <strong>System Settings</strong>
          <small>Audio, CRT display, performance cap, theme accents and persistent workspace controls.</small>
        </div>

        <section class="settings-section">
          <h4 class="settings-section__title">AUDIO & CHIPTUNE ENGINE</h4>
          <div class="settings-list">
            ${settingRow(
              'Master volume',
              `Global Web Audio gain (<span data-setting-volume-value>${masterVol}%</span>)`,
              `<input type="range" min="0" max="100" value="${masterVol}" data-setting-volume aria-label="Master volume">`
            )}
            ${settingRow(
              'Chiptune SFX',
              'Enable synthesized UI clicks, coin pickups, bounces & game tones',
              `<div class="setting-actions" style="align-items:center"><button type="button" data-setting-test-sfx>TEST SFX</button><label class="switch"><input type="checkbox" data-setting-sfx ${sfxEnabled ? 'checked' : ''}><span></span></label></div>`
            )}
            ${settingRow(
              'Background music',
              'Play procedural per-game chiptune loops (independent of SFX)',
              `<label class="switch"><input type="checkbox" data-setting-music ${musicEnabled ? 'checked' : ''}><span></span></label>`
            )}
          </div>
        </section>

        <section class="settings-section">
          <h4 class="settings-section__title">DISPLAY, SKIN & PERFORMANCE</h4>
          <div class="settings-list">
            ${settingRow(
              'UI cabinet skin',
              'Switch skins or unlock milestone themes via XP levels & secret achievements',
              `<div class="skin-preset-controls">
                <div class="skin-cards" role="group" aria-label="UI skin presets">
                  ${skinList.map(s => `<button type="button" class="skin-card ${currentSkin === s.id ? 'is-active' : ''} ${s.unlocked ? '' : 'is-locked'}" data-skin-preset="${s.id}" title="${escapeHtml(s.unlockText || s.desc || s.name)}"><span>${s.unlocked ? s.badge : `🔒 ${s.badge}`}</span><strong>${escapeHtml(s.name)}</strong></button>`).join('')}
                </div>
                <select data-setting-skin aria-label="UI Skin">
                  ${skinList.map(s => `<option value="${s.id}" ${currentSkin === s.id ? 'selected' : ''} ${s.unlocked ? '' : 'disabled'}>${escapeHtml(s.name)}${s.unlocked ? '' : ` (Locked: ${s.badge})`}</option>`).join('')}
                </select>
              </div>`
            )}
            ${settingRow(
              'Theme accent preset',
              'Select the system neon palette',
              `<div class="theme-preset-controls">
                <div class="theme-swatches" role="group" aria-label="Theme presets">
                  ${THEMES.map(t => `<button type="button" class="theme-swatch ${currentTheme === t.id ? 'is-active' : ''}" data-theme-preset="${t.id}" title="${t.name}" style="--swatch:${t.swatch}"></button>`).join('')}
                </div>
                <select data-setting-theme aria-label="Visual theme">
                  ${THEMES.map(theme => `<option value="${theme.id}" ${currentTheme === theme.id ? 'selected' : ''}>${theme.name}</option>`).join('')}
                </select>
              </div>`
            )}
            ${settingRow(
              'CRT & scanline overlay',
              'Retro phosphor scanlines and cabinet vignette',
              `<label class="switch"><input type="checkbox" data-setting-crt ${crtEnabled ? 'checked' : ''}><span></span></label>`
            )}
            ${settingRow(
              'Reduce motion effects',
              'Disable UI transitions and game particle layers',
              `<label class="switch"><input type="checkbox" data-setting-motion ${reduceMotion ? 'checked' : ''}><span></span></label>`
            )}
            ${settingRow(
              'FPS / performance cap',
              'Throttle game loop frame rate for thermal or battery savings',
              `<select data-setting-fps aria-label="FPS performance cap">
                ${FPS_MODES.map(mode => `<option value="${mode.id}" ${fpsCap === mode.id ? 'selected' : ''}>${mode.name}</option>`).join('')}
              </select>`
            )}
            ${settingRow(
              'Boot sequence',
              'Show initialization screen on full reload',
              `<label class="switch"><input type="checkbox" data-setting-boot ${showBoot ? 'checked' : ''}><span></span></label>`
            )}
          </div>
        </section>

        <section class="settings-section">
          <h4 class="settings-section__title">WORKSPACE & PERSISTENCE</h4>
          <div class="settings-list">
            ${settingRow(
              'Workspace & high scores',
              'Close open windows, clear saved layout and reset all game records',
              `<button type="button" class="danger" data-reset-workspace-scores>RESET WORKSPACE & SCORES</button>`
            )}
            ${nimoAuthorized ? settingRow(
              'NIMO Developer Suite',
              'Authorized runtime telemetry, loop monitor and Overdrive core',
              `<div class="setting-actions"><button type="button" data-open="overdrive">OVERDRIVE CORE</button><button type="button" data-open="developer">INSPECTOR</button></div>`
            ) : ''}
            ${settingRow(
              'System backup & reset',
              'Export, import or factory-reset all ArcadeOS storage',
              `<div class="setting-actions"><button type="button" data-export-system>EXPORT</button><button type="button" data-import-system>IMPORT</button><button type="button" class="danger" data-reset-system>FACTORY RESET</button></div>`
            )}
          </div>
        </section>
        <input type="file" accept="application/json" data-import-file hidden>
      </div>`;
  }

  registerApp({
    id: 'settings', icon: '⚙', title: 'SYSTEM CONFIG', name: 'System Config',
    description: 'Audio, CRT effects, FPS cap, themes and workspace reset',
    render: renderSettings
  });

  registerApp({
    id: 'developer', icon: '⌘', title: 'DEVELOPER MODE', name: 'Developer Mode',
    description: 'NIMO-gated runtime inspector, event stream and system commands',
    render: () => {
      if (!ArcadeOS.cheats?.authorized) {
        return `<div class="locked-core"><span>CLASSIFIED DEVELOPER INTERFACE</span><strong>NIMO HANDSHAKE REQUIRED</strong><p>Developer Mode is strictly gated behind NIMO authorization so standard gameplay sessions stay protected.</p><button type="button" data-open="nimo">OPEN NIMO</button></div>`;
      }
      return `
        <div class="developer-shell">
          <aside class="developer-sidebar">
            <span class="developer-badge">NIMO DEV</span>
            <button type="button" data-dev-tab="overview" class="is-active">Overview</button>
            <button type="button" data-dev-tab="events">Event Monitor</button>
            <button type="button" data-dev-tab="storage">Storage Inspector</button>
            <button type="button" data-dev-tab="commands">Runtime Commands</button>
            <button type="button" data-open="overdrive">Overdrive Core ↗</button>
          </aside>
          <section class="developer-content" data-dev-content>${renderOverview(ArcadeOS, registry, storage)}</section>
        </div>`;
    }
  });

  registerApp({
    id: 'diagnostics', icon: '⌁', title: 'SYSTEM DIAGNOSTICS', name: 'Diagnostics',
    description: 'Browser capabilities and ArcadeOS health checks',
    render: () => renderDiagnostics(ArcadeOS, registry, storage)
  });

  registerApp({
    id: 'achievements', icon: '★', title: 'ACHIEVEMENTS & XP', name: 'Achievements',
    description: 'Player XP, levels, public/hidden milestones and unlockable skins',
    render: () => renderAchievements(ArcadeOS, storage)
  });

  registerApp({
    id: 'customizer', icon: '◩', title: 'CABINET CUSTOMIZER', name: 'Customizer',
    description: 'Wallpaper density and desktop presentation controls',
    render: () => `
      <div class="settings-list">
        ${settingRow('Grid density', 'Change wallpaper grid spacing', `<input type="range" min="28" max="72" value="${storage.get('gridSize',42)}" data-grid-size>`)}
        ${settingRow('Ambient glow', 'Control background light intensity', `<input type="range" min="0" max="100" value="${storage.get('glow',35)}" data-glow>`)}
        ${settingRow('Desktop hero', 'Show or hide the main ArcadeOS heading', `<label class="switch"><input type="checkbox" data-hero-toggle ${storage.get('showHero',true) ? 'checked' : ''}><span></span></label>`)}
        ${settingRow('Restore defaults', 'Reset visual customization only', `<button type="button" data-reset-visuals>RESTORE</button>`)}
      </div>`
  });

  const eventLog = [];
  ['system:ready','app:opened','app:closed','game:score','settings:changed','nimo:override-authorized','progression:updated'].forEach(type => bus.addEventListener(type, event => {
    eventLog.unshift({ type, detail: event.detail || null, time: new Date().toLocaleTimeString() });
    eventLog.splice(50);
    storage.set('eventLog', eventLog);
    if (type === 'progression:updated') {
      refreshSettingsWindow();
      refreshAchievementsWindow();
    }
  }));

  window.addEventListener('storage', event => {
    if (event.key === 'arcadeos:progression') {
      ArcadeOS.progression?.syncTopbar?.();
      refreshSettingsWindow();
      refreshAchievementsWindow();
    }
  });

  bus.addEventListener('nimo:override-authorized', () => refreshSettingsWindow());
  bus.addEventListener('nimo:override-revoked', () => refreshSettingsWindow());
  bus.addEventListener('settings:changed', event => {
    if (event.detail?.key === 'sound' || event.detail?.key === 'uiSkin') {
      refreshSettingsWindow();
      refreshAchievementsWindow();
    }
  });

  function refreshSettingsWindow() {
    const host = document.querySelector('.os-window[data-app="settings"] .window-content');
    if (host) host.innerHTML = renderSettings();
  }

  function refreshAchievementsWindow() {
    const host = document.querySelector('.os-window[data-app="achievements"] .window-content');
    if (host) host.innerHTML = renderAchievements(ArcadeOS, storage);
  }

  document.addEventListener('change', event => handleChange(event, ArcadeOS));
  document.addEventListener('input', event => handleInput(event, ArcadeOS));
  document.addEventListener('click', event => handleSystemClick(event, ArcadeOS, eventLog, renderSettings));

  applyPreferences(ArcadeOS);
  ArcadeOS.systemAppsInstalled = true;
  ArcadeOS.system = {
    applyPreferences: () => applyPreferences(ArcadeOS),
    runDiagnostics: () => collectDiagnostics(ArcadeOS, registry, storage),
    resetWorkspaceAndScores: () => resetWorkspaceAndScores(ArcadeOS)
  };
}

function setSkinPreference(ArcadeOS, value) {
  const target = String(value || 'neon');
  if (ArcadeOS.progression && !ArcadeOS.progression.isSkinUnlocked(target)) {
    const meta = ArcadeOS.progression.getSkins().find(s => s.id === target);
    showSystemToast(`LOCKED SKIN // ${meta?.unlockText?.toUpperCase() || 'KEEP PLAYING'}`);
    const sel = document.querySelector('[data-setting-skin]');
    if (sel && ArcadeOS.getSkin) sel.value = ArcadeOS.getSkin();
    return;
  }
  const applied = ArcadeOS.applySkin ? ArcadeOS.applySkin(target, true) : target;
  ArcadeOS.bus.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'uiSkin', value: applied } }));
}

function setThemePreference(ArcadeOS, value) {
  const { storage, bus } = ArcadeOS;
  const next = ArcadeOS.applyTheme ? ArcadeOS.applyTheme(value, true) : value;
  if (!ArcadeOS.applyTheme) {
    document.body.classList.remove('theme-violet','theme-amber','theme-emerald','theme-crimson');
    if (next) document.body.classList.add(next);
    storage.set('theme', next);
  }
  const select = document.querySelector('[data-setting-theme]');
  if (select) select.value = next;
  document.querySelectorAll('[data-theme-preset]').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.themePreset === next);
  });
  bus.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'theme', value: next } }));
}

function handleChange(event, ArcadeOS) {
  const { storage, bus } = ArcadeOS;
  if (event.target.matches('[data-setting-skin]')) {
    setSkinPreference(ArcadeOS, event.target.value);
  }
  if (event.target.matches('[data-setting-theme]')) {
    setThemePreference(ArcadeOS, event.target.value);
  }
  if (event.target.matches('[data-setting-crt]')) {
    const enabled = event.target.checked;
    document.body.classList.toggle('crt-effects', enabled);
    storage.set('crtEffects', enabled);
    bus.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'crtEffects', value: enabled } }));
  }
  if (event.target.matches('[data-setting-motion]')) {
    const reduced = event.target.checked;
    document.body.classList.toggle('reduce-motion', reduced);
    storage.set('reduceMotion', reduced);
    bus.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'reduceMotion', value: reduced } }));
  }
  if (event.target.matches('[data-setting-fps]')) {
    const cap = event.target.value;
    storage.set('fpsCap', cap);
    ArcadeOS.loopGuard?.setFpsCap?.(cap);
    document.body.classList.toggle('perf-eco', cap === '30');
    bus.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'fpsCap', value: cap } }));
  }
  if (event.target.matches('[data-setting-boot]')) {
    storage.set('showBoot', event.target.checked);
  }
  if (event.target.matches('[data-setting-sfx]')) {
    const enabled = event.target.checked;
    storage.set('sfxEnabled', enabled);
    if (enabled) storage.set('sound', true);
    ArcadeOS.audio?.setEnabled(enabled);
    ArcadeOS.music?.setSfxEnabled?.(enabled);
    if (enabled) ArcadeOS.audio?.play('confirm');
    bus.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'sfxEnabled', value: enabled } }));
  }
  if (event.target.matches('[data-setting-music]')) {
    const enabled = event.target.checked;
    storage.set('musicEnabled', enabled);
    if (enabled) storage.set('sound', true);
    ArcadeOS.music?.setEnabled(enabled);
    bus.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'musicEnabled', value: enabled } }));
  }
  if (event.target.matches('[data-hero-toggle]')) {
    storage.set('showHero', event.target.checked);
    document.body.classList.toggle('hide-desktop-hero', !event.target.checked);
  }
  if (event.target.matches('[data-import-file]') && event.target.files?.[0]) {
    importSystemFile(event.target.files[0]);
  }
}

function handleInput(event, ArcadeOS) {
  const { storage, bus } = ArcadeOS;
  if (event.target.matches('[data-setting-volume]')) {
    const pct = Math.max(0, Math.min(100, Number(event.target.value) || 0));
    const musicGain = (pct / 100) * 0.4;
    storage.set('masterVolume', pct);
    storage.set('musicVolume', musicGain);
    ArcadeOS.music?.setMasterPercent ? ArcadeOS.music.setMasterPercent(pct) : ArcadeOS.music?.setVolume(musicGain);
    ArcadeOS.audio?.setVolume?.(pct / 100);
    const label = document.querySelector('[data-setting-volume-value]');
    if (label) label.textContent = `${pct}%`;
    bus.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'masterVolume', value: pct } }));
  }
  if (event.target.matches('[data-grid-size]')) {
    storage.set('gridSize', Number(event.target.value));
    document.documentElement.style.setProperty('--grid-size', `${event.target.value}px`);
  }
  if (event.target.matches('[data-glow]')) {
    storage.set('glow', Number(event.target.value));
    document.documentElement.style.setProperty('--ambient-opacity', String(Number(event.target.value) / 100));
  }
}

function resetWorkspaceAndScores(ArcadeOS) {
  const { storage, bus } = ArcadeOS;
  storage.set('scores', {});
  storage.set('usage', {});
  try {
    sessionStorage.removeItem('arcadeos:developer:scores');
    Object.keys(sessionStorage)
      .filter(k => k.startsWith('arcadeos:developer-score:'))
      .forEach(k => sessionStorage.removeItem(k));
  } catch {}
  ArcadeOS.workspaceSession?.clear?.();
  document.querySelectorAll('.os-window[data-app]').forEach(win => {
    if (win.dataset.app !== 'settings') win.querySelector('[data-close]')?.click();
  });
  bus.dispatchEvent(new CustomEvent('settings:changed', { detail: { key: 'workspaceAndScoresReset', value: true } }));
  showSystemToast('WORKSPACE & HIGH SCORES RESET');
}

function handleSystemClick(event, ArcadeOS, eventLog, renderSettings) {
  const { storage, registry, openApp, bus } = ArcadeOS;

  const skinBtn = event.target.closest('[data-skin-preset]');
  if (skinBtn) {
    setSkinPreference(ArcadeOS, skinBtn.dataset.skinPreset);
    return;
  }

  const preset = event.target.closest('[data-theme-preset]');
  if (preset) {
    setThemePreference(ArcadeOS, preset.dataset.themePreset);
    return;
  }

  if (event.target.closest('[data-setting-test-sfx]')) {
    const sfxOn = storage.get('sfxEnabled', storage.get('sound', true));
    const vol = storage.get('masterVolume', 80);
    if (!sfxOn || Number(vol) <= 0) {
      showSystemToast('ENABLE CHIPTUNE SFX & VOLUME > 0 TO TEST');
      return;
    }
    ArcadeOS.unlockAudio?.();
    ArcadeOS.audio?.play('lineclear');
    showSystemToast('PLAYING CHIPTUNE SFX TEST');
    return;
  }

  if (event.target.closest('[data-reset-workspace-scores]')) {
    resetWorkspaceAndScores(ArcadeOS);
    const host = document.querySelector('.os-window[data-app="settings"] .window-content');
    if (host) host.innerHTML = renderSettings();
    return;
  }

  const tab = event.target.closest('[data-dev-tab]');
  if (tab) {
    if (!ArcadeOS.cheats?.authorized) return;
    const shell = tab.closest('.developer-shell');
    shell.querySelectorAll('[data-dev-tab]').forEach(button => button.classList.toggle('is-active', button === tab));
    const content = shell.querySelector('[data-dev-content]');
    const id = tab.dataset.devTab;
    content.innerHTML = id === 'overview' ? renderOverview(ArcadeOS, registry, storage)
      : id === 'events' ? renderEvents(eventLog.length ? eventLog : storage.get('eventLog',[]))
      : id === 'storage' ? renderStorage()
      : renderCommands();
  }
  if (event.target.closest('[data-dev-refresh]')) {
    const content = event.target.closest('.os-window')?.querySelector('[data-dev-content]');
    if (content) content.innerHTML = renderOverview(ArcadeOS, registry, storage);
  }
  if (event.target.closest('[data-dev-clear-events]')) {
    eventLog.length = 0;
    storage.set('eventLog',[]);
    const content = event.target.closest('.os-window')?.querySelector('[data-dev-content]');
    if (content) content.innerHTML = renderEvents([]);
  }
  if (event.target.closest('[data-dev-open-all]')) {
    [...registry.keys()].filter(id => !['library','developer','overdrive'].includes(id)).slice(0,6).forEach((id,index)=>setTimeout(()=>openApp(id),index*90));
  }
  if (event.target.closest('[data-dev-close-all]')) {
    document.querySelectorAll('.os-window').forEach(win => {
      if (win.dataset.app !== 'developer' && win.dataset.app !== 'overdrive') win.querySelector('[data-close]')?.click();
    });
  }
  if (event.target.closest('[data-dev-test-event]')) {
    bus.dispatchEvent(new CustomEvent('developer:test',{detail:{source:'Developer Mode'}}));
  }
  if (event.target.closest('[data-export-system]')) exportSystem();
  if (event.target.closest('[data-import-system]')) event.target.closest('.os-window')?.querySelector('[data-import-file]')?.click();
  if (event.target.closest('[data-reset-system]')) {
    if (confirm('Factory-reset all ArcadeOS local preferences, notes and data?')) {
      storage.clear();
      location.reload();
    }
  }
  if (event.target.closest('[data-reset-visuals]')) {
    ['gridSize','glow','showHero','theme','uiSkin','reduceMotion','crtEffects'].forEach(key=>localStorage.removeItem(`arcadeos:${key}`));
    applyPreferences(ArcadeOS);
    showSystemToast('VISUAL DEFAULTS RESTORED');
  }
}

function applyPreferences(ArcadeOS) {
  const { storage } = ArcadeOS;
  if (localStorage.getItem('arcadeos:uiSkin') === null) {
    storage.set('uiSkin', 'neon');
  }
  const urlHasSkin = new URLSearchParams(window.location.search).get('skin') === 'classic-retro' ||
    new URLSearchParams(window.location.search).get('uiSkin') === 'classic-retro';
  const skin = urlHasSkin
    ? 'classic-retro'
    : storage.get('uiSkin', 'neon');
  if (ArcadeOS.applySkin) ArcadeOS.applySkin(skin, false);
  else document.body.dataset.uiSkin = skin;
  const theme = storage.get('theme','');
  if (ArcadeOS.applyTheme) {
    ArcadeOS.applyTheme(theme, false);
  } else {
    document.body.classList.remove('theme-violet','theme-amber','theme-emerald','theme-crimson');
    if (theme) document.body.classList.add(theme);
  }
  const fpsCap = storage.get('fpsCap', '60');
  ArcadeOS.loopGuard?.setFpsCap?.(fpsCap);
  document.body.classList.toggle('perf-eco', fpsCap === '30');
  document.body.classList.toggle('crt-effects', storage.get('crtEffects', false));
  document.body.classList.toggle('reduce-motion', storage.get('reduceMotion', false));
  document.body.classList.toggle('hide-desktop-hero', !storage.get('showHero', true));
  document.documentElement.style.setProperty('--grid-size', `${storage.get('gridSize',42)}px`);
  document.documentElement.style.setProperty('--ambient-opacity', String(storage.get('glow',35)/100));
  if (!storage.get('showBoot',true)) document.querySelector('[data-boot]')?.classList.add('is-done');
}

function collectDiagnostics(ArcadeOS, registry) {
  const loopStats = ArcadeOS.loopGuard?.stats?.() || { fps: 0, fpsCap: '60' };
  return [
    ['Runtime', 'PASS', 'ArcadeOS v2.4.0 initialized'],
    ['App Registry', registry.size ? 'PASS' : 'FAIL', `${registry.size} applications registered`],
    ['Local Storage', storageAvailable() ? 'PASS' : 'WARN', storageAvailable() ? 'Persistence available' : 'Storage blocked'],
    ['Canvas 2D', document.createElement('canvas').getContext('2d') ? 'PASS' : 'FAIL', 'Game renderer capability'],
    ['Loop Guard & FPS', ArcadeOS.loopGuard ? 'PASS' : 'WARN', `Cap: ${String(loopStats.fpsCap).toUpperCase()}`],
    ['Input Ownership', ArcadeOS.inputGuard ? 'PASS' : 'WARN', 'Focused window isolation active'],
    ['Portfolio Bridge', ArcadeOS.embed?.isEmbedded ? 'INFO' : 'PASS', ArcadeOS.embed?.isEmbedded ? 'Embedded iframe mode' : 'Standalone desktop mode'],
    ['Viewport', innerWidth >= 900 ? 'PASS' : 'INFO', `${innerWidth} × ${innerHeight}`]
  ];
}

function renderDiagnostics(ArcadeOS, registry, storage) {
  return `<div class="diagnostic-grid">${collectDiagnostics(ArcadeOS, registry, storage).map(([name,status,detail])=>`<article><span class="diag-status diag-${status.toLowerCase()}">${status}</span><strong>${name}</strong><small>${detail}</small></article>`).join('')}</div>`;
}

function renderOverview(ArcadeOS, registry) {
  const loopStats = ArcadeOS.loopGuard?.stats?.() || {};
  const inputSnap = ArcadeOS.inputGuard?.getInspectorSnapshot?.() || {};
  return `<div class="developer-overview"><div class="metric-grid"><article><span>REGISTERED APPS</span><strong>${registry.size}</strong></article><article><span>OPEN WINDOWS</span><strong>${document.querySelectorAll('.os-window').length}</strong></article><article><span>LIVE FPS</span><strong>${loopStats.fps ?? 0}</strong></article><article><span>STORAGE KEYS</span><strong>${Object.keys(localStorage).filter(k=>k.startsWith('arcadeos:')).length}</strong></article></div><div class="developer-actions"><button type="button" data-dev-refresh>REFRESH</button><button type="button" data-open="overdrive">OPEN OVERDRIVE CORE</button><button type="button" data-dev-open-all>OPEN APP SET</button><button type="button" data-dev-close-all>CLOSE WINDOWS</button><button type="button" data-dev-test-event>EMIT TEST EVENT</button></div><pre class="runtime-block">${escapeHtml(JSON.stringify({loopGuard:loopStats,inputGuard:inputSnap,embedded:Boolean(ArcadeOS.embed?.isEmbedded),viewport:[innerWidth,innerHeight],online:navigator.onLine},null,2))}</pre></div>`;
}

function renderEvents(events) {
  return `<div class="event-monitor"><div class="developer-actions"><button type="button" data-dev-clear-events>CLEAR LOG</button></div>${events.length ? events.map(item=>`<div><time>${item.time}</time><strong>${escapeHtml(item.type)}</strong><code>${escapeHtml(JSON.stringify(item.detail))}</code></div>`).join('') : '<p>No runtime events captured yet.</p>'}</div>`;
}

function renderStorage() {
  const entries = Object.keys(localStorage).filter(key=>key.startsWith('arcadeos:')).sort().map(key=>[key,localStorage.getItem(key)]);
  return `<div class="storage-inspector">${entries.length ? entries.map(([key,value])=>`<article><strong>${escapeHtml(key)}</strong><pre>${escapeHtml(value)}</pre></article>`).join('') : '<p>No ArcadeOS storage entries.</p>'}</div>`;
}

function renderCommands() {
  return `<div class="command-cards"><article><code>ArcadeOS.openApp('snake')</code><span>Launch an application</span></article><article><code>ArcadeOS.loopGuard.stats()</code><span>Inspect active loops & FPS</span></article><article><code>ArcadeOS.inputGuard.getInspectorSnapshot()</code><span>Inspect keyboard input ownership</span></article><article><code>ArcadeOS.workspaceSession.getSnapshot()</code><span>Inspect workspace window state</span></article></div>`;
}

function renderAchievements(ArcadeOS) {
  const prog = ArcadeOS.progression?.getState?.() || { xp: 0, level: 1, gamesPlayed: 0, playedGames: [], unlockedAchievements: [], illegalAchievements: [], unlockedSkins: ['neon', 'classic-retro'], devOverrideUsed: false };
  const allAchievements = ArcadeOS.progression?.getAchievements?.() || [];
  const publicList = allAchievements.filter(a => !a.hidden);
  const hiddenList = allAchievements.filter(a => a.hidden);
  const skins = ArcadeOS.progression?.getSkins?.() || [];
  const activeSkin = ArcadeOS.getSkin ? ArcadeOS.getSkin() : 'neon';
  const xpInLevel = prog.xp % 250;
  const xpPct = Math.max(0, Math.min(100, Math.round((xpInLevel / 250) * 100)));

  return `
    <div class="achievements-shell">
      <div class="system-panel__hero achievements-hero">
        <div class="achievements-hero__top">
          <div>
            <span>PLAYER PROGRESSION ${prog.devOverrideUsed ? '<em class="illegal-pill">ILLEGAL // DEV OVERRIDE</em>' : ''}</span>
            <strong>Level ${prog.level} · ${prog.xp} XP</strong>
            <small>${250 - xpInLevel} XP until Level ${prog.level + 1} · ${prog.gamesPlayed || 0} Runs (${prog.playedGames?.length || 0} Games) · ${prog.unlockedAchievements.length}/${allAchievements.length} Achievements · ${prog.unlockedSkins.length}/${skins.length} Skins</small>
          </div>
          <div class="achievements-level-pill">LVL ${prog.level}</div>
        </div>
        <div class="achievements-xp-track"><i style="width:${xpPct}%"></i></div>
      </div>

      <section class="settings-section">
        <h4 class="settings-section__title">PUBLIC ACHIEVEMENTS (${publicList.filter(a => a.unlocked).length}/${publicList.length})</h4>
        <div class="achievement-grid">
          ${publicList.map(a => `
            <article class="${a.unlocked ? 'is-unlocked' : ''} ${a.illegal ? 'is-illegal' : ''}">
              <div class="achievement-card__head"><span>${a.unlocked ? a.icon || '★' : '◇'}</span><div class="achievement-card__badges">${a.illegal ? '<em class="illegal-pill">ILLEGAL // DEV OVERRIDE</em>' : ''}<b>+${a.xp} XP</b></div></div>
              <strong>${escapeHtml(a.title)}</strong>
              <small>${escapeHtml(a.desc)}</small>
            </article>
          `).join('')}
        </div>
      </section>

      <section class="settings-section">
        <h4 class="settings-section__title">HIDDEN ACHIEVEMENTS (${hiddenList.filter(a => a.unlocked).length}/${hiddenList.length})</h4>
        <div class="achievement-grid">
          ${hiddenList.map(a => a.unlocked ? `
            <article class="is-unlocked is-secret ${a.illegal ? 'is-illegal' : ''}">
              <div class="achievement-card__head"><span>${a.icon || '★'}</span><div class="achievement-card__badges">${a.illegal ? '<em class="illegal-pill">ILLEGAL // DEV OVERRIDE</em>' : ''}<b>+${a.xp} XP</b></div></div>
              <strong>${escapeHtml(a.title)}</strong>
              <small>${escapeHtml(a.desc)}</small>
            </article>
          ` : `
            <article class="is-secret-locked">
              <div class="achievement-card__head"><span>?</span><b>SECRET</b></div>
              <strong>??? · Secret Achievement</strong>
              <small>Hidden condition — explore ArcadeOS to unlock.</small>
            </article>
          `).join('')}
        </div>
      </section>

      <section class="settings-section">
        <h4 class="settings-section__title">UNLOCKABLE CABINET SKINS (${skins.filter(s => s.unlocked).length}/${skins.length})</h4>
        <div class="skin-unlock-grid">
          ${skins.map(s => `
            <article class="skin-unlock-card ${s.unlocked ? 'is-unlocked' : 'is-locked'} ${activeSkin === s.id ? 'is-active' : ''}">
              <div>
                <span>${s.unlocked ? s.badge : `🔒 ${s.badge}`}</span>
                <strong>${escapeHtml(s.name)}</strong>
                <small>${escapeHtml(s.unlocked ? s.desc : s.unlockText)}</small>
              </div>
              <button type="button" data-skin-preset="${s.id}" ${s.unlocked ? '' : 'disabled'}>${activeSkin === s.id ? 'ACTIVE' : s.unlocked ? 'EQUIP' : 'LOCKED'}</button>
            </article>
          `).join('')}
        </div>
      </section>
    </div>`;
}

function exportSystem() {
  const data = {};
  Object.keys(localStorage).filter(key=>key.startsWith('arcadeos:')).forEach(key=>data[key]=localStorage.getItem(key));
  const blob = new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),data},null,2)],{type:'application/json'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'arcadeos-settings.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function importSystemFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const payload = JSON.parse(reader.result);
      Object.entries(payload.data || {}).forEach(([key, value]) => {
        if (key.startsWith('arcadeos:') && typeof value === 'string') localStorage.setItem(key, value);
      });
      location.reload();
    } catch {
      showSystemToast('INVALID SETTINGS JSON FILE');
    }
  };
  reader.readAsText(file);
}

function showSystemToast(text) {
  if (window.ArcadeOS?.toast) {
    window.ArcadeOS.toast(text, { duration: 3500 });
    return;
  }
  const setNative = window.ArcadeLoopGuard?.setNativeTimeout || window.setTimeout;
  const clearNative = window.ArcadeLoopGuard?.clearNativeTimeout || window.clearTimeout;
  let node = document.querySelector('.system-toast');
  if (!node) {
    node = document.createElement('div');
    node.className = 'system-toast';
    node.style.cssText = 'position:fixed;right:18px;bottom:90px;z-index:999;padding:12px 15px;border:1px solid var(--line);border-radius:9px;background:rgba(5,10,24,.94);color:var(--cyan);font:700 .7rem JetBrains Mono;box-shadow:var(--shadow)';
    node.addEventListener('click', () => { clearNative(node._timer); node.remove(); });
    document.body.appendChild(node);
  }
  node.textContent = text;
  clearNative(node._timer);
  node._timer = setNative(() => node.remove(), 3500);
}

function storageAvailable(){try{const key='__arcade_test__';localStorage.setItem(key,'1');localStorage.removeItem(key);return true}catch{return false}}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]))}
