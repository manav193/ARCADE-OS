export const DAILY_SWEEP_BONUS_XP = 150;
export const STORAGE_KEY = 'dailyChallenges';
export const GAME_IDS = ['pacman', 'snake', 'blockdrop', 'breakout', 'pong', 'voidinvaders', 'vectordrift'];

const GAME_CHALLENGE_POOL = [
  {
    gameId: 'pacman',
    gameName: 'Maze Chomp',
    icon: 'ᗧ',
    metric: 'score',
    unit: 'pts',
    tiers: [
      { target: 150, xp: 75, title: 'Maze Runner' },
      { target: 250, xp: 95, title: 'Pellet Sweeper' },
      { target: 350, xp: 115, title: 'Ghost Dodger' }
    ]
  },
  {
    gameId: 'snake',
    gameName: 'Neon Snake',
    icon: '◉',
    metric: 'score',
    unit: 'pts',
    tiers: [
      { target: 5, xp: 70, title: 'Grid Slither' },
      { target: 8, xp: 90, title: 'Neon Coils' },
      { target: 12, xp: 110, title: 'Apex Serpent' }
    ]
  },
  {
    gameId: 'blockdrop',
    gameName: 'Block Drop',
    icon: '▦',
    metric: 'score',
    unit: 'lines',
    tiers: [
      { target: 3, xp: 75, title: 'Stack Builder' },
      { target: 5, xp: 95, title: 'Line Clearer' },
      { target: 8, xp: 115, title: 'Drop Architect' }
    ]
  },
  {
    gameId: 'breakout',
    gameName: 'Neon Breakout',
    icon: '▤',
    metric: 'score',
    unit: 'pts',
    tiers: [
      { target: 10, xp: 70, title: 'Wall Breaker' },
      { target: 18, xp: 90, title: 'Brick Smasher' },
      { target: 25, xp: 110, title: 'Paddle Ace' }
    ]
  },
  {
    gameId: 'pong',
    gameName: 'Neon Pong',
    icon: '↔',
    metric: 'score',
    unit: 'pts',
    tiers: [
      { target: 3, xp: 70, title: 'First Volley' },
      { target: 5, xp: 90, title: 'Rally Specialist' },
      { target: 7, xp: 110, title: 'AI Outsmarted' }
    ]
  },
  {
    gameId: 'voidinvaders',
    gameName: 'Void Invaders',
    icon: '⌁',
    metric: 'score',
    unit: 'pts',
    tiers: [
      { target: 70, xp: 75, title: 'Sector Patrol' },
      { target: 120, xp: 95, title: 'Star Defender' },
      { target: 180, xp: 115, title: 'Wave Crusher' }
    ]
  },
  {
    gameId: 'vectordrift',
    gameName: 'Vector Drift',
    icon: '△',
    metric: 'score',
    unit: 'pts',
    tiers: [
      { target: 25, xp: 75, title: 'Asteroid Skimmer' },
      { target: 45, xp: 95, title: 'Orbital Pilot' },
      { target: 70, xp: 115, title: 'Void Navigator' }
    ]
  }
];

const META_CHALLENGE_POOL = [
  {
    kind: 'variety',
    icon: '✦',
    title: 'Arcade Sampler',
    target: 2,
    xp: 80,
    unit: 'games',
    description: 'Play 2 different arcade games today'
  },
  {
    kind: 'variety',
    icon: '★',
    title: 'Cabinet Hopper',
    target: 3,
    xp: 100,
    unit: 'games',
    description: 'Play 3 different arcade games today'
  },
  {
    kind: 'runs',
    icon: '▶',
    title: 'Quarter Spender',
    target: 3,
    xp: 80,
    unit: 'runs',
    description: 'Start 3 arcade game sessions today'
  },
  {
    kind: 'runs',
    icon: '⚡',
    title: 'Cabinet Regular',
    target: 4,
    xp: 95,
    unit: 'runs',
    description: 'Start 4 arcade game sessions today'
  }
];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

export function getLocalDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function hashDateSeed(dateKey) {
  const input = `arcadeos:daily:${String(dateKey || '')}`;
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createPrng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDailyChallenges(dateKey = getLocalDateKey()) {
  const key = String(dateKey || getLocalDateKey());
  const rand = createPrng(hashDateSeed(key));
  const pool = [...GAME_CHALLENGE_POOL];

  // Fisher-Yates shuffle on copy so slot 1 and slot 2 always target distinct games
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const slotA = pool[0];
  const slotB = pool[1];
  const tierA = slotA.tiers[Math.floor(rand() * slotA.tiers.length)];
  const tierB = slotB.tiers[Math.floor(rand() * slotB.tiers.length)];
  const meta = META_CHALLENGE_POOL[Math.floor(rand() * META_CHALLENGE_POOL.length)];

  return [
    {
      id: `${key}:score:${slotA.gameId}`,
      kind: 'score',
      gameId: slotA.gameId,
      gameName: slotA.gameName,
      icon: slotA.icon,
      title: tierA.title,
      description: `Reach ${tierA.target} ${slotA.unit} in a single ${slotA.gameName} run`,
      target: tierA.target,
      unit: slotA.unit,
      xp: tierA.xp
    },
    {
      id: `${key}:score:${slotB.gameId}`,
      kind: 'score',
      gameId: slotB.gameId,
      gameName: slotB.gameName,
      icon: slotB.icon,
      title: tierB.title,
      description: `Reach ${tierB.target} ${slotB.unit} in a single ${slotB.gameName} run`,
      target: tierB.target,
      unit: slotB.unit,
      xp: tierB.xp
    },
    {
      id: `${key}:${meta.kind}:${meta.target}`,
      kind: meta.kind,
      gameId: null,
      gameName: 'Any Game',
      icon: meta.icon,
      title: meta.title,
      description: meta.description,
      target: meta.target,
      unit: meta.unit,
      xp: meta.xp
    }
  ];
}

function parseDateKeyToUtcDays(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

export function computeDailyStreak(completedDates = [], todayKey = getLocalDateKey()) {
  const uniqueDays = [...new Set(
    (Array.isArray(completedDates) ? completedDates : [])
      .map(parseDateKeyToUtcDays)
      .filter(n => Number.isFinite(n))
  )].sort((a, b) => a - b);

  if (!uniqueDays.length) return { current: 0, longest: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    if (uniqueDays[i] === uniqueDays[i - 1] + 1) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const todayDay = parseDateKeyToUtcDays(todayKey);
  if (todayDay === null) return { current: 0, longest };

  const daySet = new Set(uniqueDays);
  let cursor = daySet.has(todayDay) ? todayDay : (daySet.has(todayDay - 1) ? todayDay - 1 : null);
  let current = 0;
  while (cursor !== null && daySet.has(cursor)) {
    current++;
    cursor--;
  }

  return { current, longest };
}

export function msUntilNextReset(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, nextMidnight.getTime() - d.getTime());
}

export function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.floor(Number(ms || 0) / 1000));
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

export function createDailyState(dateKey = getLocalDateKey(), prevState = null) {
  const key = String(dateKey || getLocalDateKey());
  const prev = prevState && typeof prevState === 'object' ? prevState : {};
  const completedDates = Array.isArray(prev.completedDates)
    ? [...new Set(prev.completedDates.filter(d => parseDateKeyToUtcDays(d) !== null))].sort().slice(-120)
    : [];
  const totalCompleted = Math.max(0, Math.floor(Number(prev.totalCompleted) || 0));
  const totalSweeps = Math.max(0, Math.floor(Number(prev.totalSweeps) || 0));

  if (prev.dateKey === key && Array.isArray(prev.challenges) && prev.challenges.length === 3) {
    return {
      dateKey: key,
      challenges: prev.challenges.map(ch => ({
        ...ch,
        progress: Math.max(0, Math.floor(Number(ch.progress) || 0)),
        completed: Boolean(ch.completed)
      })),
      playedGamesToday: Array.isArray(prev.playedGamesToday)
        ? [...new Set(prev.playedGamesToday.filter(id => GAME_IDS.includes(id)))]
        : [],
      runsToday: Math.max(0, Math.floor(Number(prev.runsToday) || 0)),
      sweepClaimed: Boolean(prev.sweepClaimed),
      completedDates,
      totalCompleted,
      totalSweeps
    };
  }

  return {
    dateKey: key,
    challenges: generateDailyChallenges(key).map(ch => ({
      ...ch,
      progress: 0,
      completed: false
    })),
    playedGamesToday: [],
    runsToday: 0,
    sweepClaimed: false,
    completedDates,
    totalCompleted,
    totalSweeps
  };
}

export function applyEventToDailyState(rawState, event, dateKey = getLocalDateKey()) {
  const state = createDailyState(dateKey, rawState);
  if (!event || typeof event !== 'object') {
    return { state, newlyCompleted: [], sweepJustCompleted: false, xpAwarded: 0, blockedByFairPlay: false };
  }

  const type = String(event.type || '');
  const gameId = String(event.gameId || '').trim().toLowerCase();
  if (!GAME_IDS.includes(gameId)) {
    return { state, newlyCompleted: [], sweepJustCompleted: false, xpAwarded: 0, blockedByFairPlay: false };
  }

  if (event.fairPlay === false || event.devInjected === true) {
    return { state, newlyCompleted: [], sweepJustCompleted: false, xpAwarded: 0, blockedByFairPlay: true };
  }

  const next = {
    ...state,
    playedGamesToday: [...state.playedGamesToday],
    completedDates: [...state.completedDates],
    challenges: state.challenges.map(ch => ({ ...ch }))
  };

  if (type === 'game:start') {
    next.runsToday += 1;
    if (!next.playedGamesToday.includes(gameId)) {
      next.playedGamesToday.push(gameId);
    }
  } else if (type === 'game:score') {
    if (!next.playedGamesToday.includes(gameId)) {
      next.playedGamesToday.push(gameId);
    }
  } else {
    return { state, newlyCompleted: [], sweepJustCompleted: false, xpAwarded: 0, blockedByFairPlay: false };
  }

  const numericScore = Math.max(0, Math.floor(Number(event.score) || 0));
  const newlyCompleted = [];
  let xpAwarded = 0;

  for (const challenge of next.challenges) {
    if (challenge.kind === 'score' && type === 'game:score' && challenge.gameId === gameId) {
      challenge.progress = Math.max(challenge.progress, Math.min(challenge.target, numericScore));
    } else if (challenge.kind === 'variety') {
      challenge.progress = Math.max(challenge.progress, Math.min(challenge.target, next.playedGamesToday.length));
    } else if (challenge.kind === 'runs') {
      challenge.progress = Math.max(challenge.progress, Math.min(challenge.target, next.runsToday));
    }

    if (!challenge.completed && challenge.progress >= challenge.target) {
      challenge.completed = true;
      next.totalCompleted += 1;
      xpAwarded += challenge.xp;
      newlyCompleted.push(challenge);
      if (!next.completedDates.includes(next.dateKey)) {
        next.completedDates.push(next.dateKey);
        next.completedDates.sort();
      }
    }
  }

  let sweepJustCompleted = false;
  if (!next.sweepClaimed && next.challenges.every(ch => ch.completed)) {
    next.sweepClaimed = true;
    next.totalSweeps += 1;
    sweepJustCompleted = true;
    xpAwarded += DAILY_SWEEP_BONUS_XP;
  }

  return {
    state: next,
    newlyCompleted,
    sweepJustCompleted,
    xpAwarded,
    blockedByFairPlay: false
  };
}

export function installDailyChallenges(ArcadeOS) {
  if (!ArcadeOS || ArcadeOS.dailyChallengesInstalled) return;
  const { registerApp, bus, storage } = ArcadeOS;
  if (typeof registerApp !== 'function' || !bus || !storage) return;

  const isCoreEmbed = () => Boolean(ArcadeOS.embed?.isCoreEmbed || document.body.classList.contains('embed-core-mode'));

  let state = createDailyState(getLocalDateKey(), storage.get(STORAGE_KEY, null));
  storage.set(STORAGE_KEY, state);

  function ensureCurrentDay() {
    const today = getLocalDateKey();
    if (state.dateKey !== today) {
      state = createDailyState(today, state);
      storage.set(STORAGE_KEY, state);
      syncAllViews();
    }
    return state;
  }

  function persistAndBroadcast() {
    storage.set(STORAGE_KEY, state);
    syncAllViews();
    bus.dispatchEvent(new CustomEvent('challenges:updated', {
      detail: getSummary()
    }));
  }

  function getSummary() {
    const cur = ensureCurrentDay();
    const completedCount = cur.challenges.filter(ch => ch.completed).length;
    const streak = computeDailyStreak(cur.completedDates, cur.dateKey);
    return {
      dateKey: cur.dateKey,
      completedCount,
      totalCount: cur.challenges.length,
      sweepClaimed: cur.sweepClaimed,
      streak,
      totalCompleted: cur.totalCompleted,
      totalSweeps: cur.totalSweeps
    };
  }

  function isFairPlayBlocked(detail) {
    if (detail?.devInjected === true || detail?.fairPlay === false) return true;
    return Boolean(ArcadeOS.cheats?.shouldBlockScore?.());
  }

  function recordEvent(type, detail = {}) {
    ensureCurrentDay();
    const fairPlay = !isFairPlayBlocked(detail);
    const result = applyEventToDailyState(
      state,
      {
        type,
        gameId: detail?.id || detail?.gameId,
        score: detail?.score,
        fairPlay,
        devInjected: detail?.devInjected === true
      },
      getLocalDateKey()
    );

    if (result.blockedByFairPlay) return result;

    const changed = JSON.stringify(result.state) !== JSON.stringify(state);
    state = result.state;
    if (!changed) return result;

    persistAndBroadcast();

    if (result.xpAwarded > 0) {
      const notes = result.newlyCompleted.map(c => c.title);
      if (result.sweepJustCompleted) notes.push('Daily Sweep Bonus');
      ArcadeOS.progression?.grant?.({
        xpGain: result.xpAwarded,
        countRun: false,
        auditNote: `DAILY CHALLENGE // ${notes.join(' + ')} (+${result.xpAwarded} XP)`
      });
      ArcadeOS.audio?.play?.('select');
    }

    if (result.sweepJustCompleted) {
      ArcadeOS.toast?.(`DAILY SWEEP COMPLETE! +${result.xpAwarded} XP`);
    } else if (result.newlyCompleted.length) {
      const first = result.newlyCompleted[0];
      ArcadeOS.toast?.(`DAILY QUEST // ${first.title.toUpperCase()} (+${first.xp} XP)`);
    }

    return result;
  }

  // Deduplicate rapid game:start + game:started pairs for the same game launch
  const lastStartAt = new Map();
  function handleGameStart(event) {
    const id = String(event?.detail?.id || '').trim().toLowerCase();
    if (!GAME_IDS.includes(id)) return;
    const now = Date.now();
    const prev = lastStartAt.get(id) || 0;
    if (now - prev < 400) return;
    lastStartAt.set(id, now);
    recordEvent('game:start', event.detail);
  }

  function handleGameScore(event) {
    const id = String(event?.detail?.id || '').trim().toLowerCase();
    if (!GAME_IDS.includes(id)) return;
    recordEvent('game:score', event.detail);
  }

  bus.addEventListener('game:start', handleGameStart);
  bus.addEventListener('game:started', handleGameStart);
  bus.addEventListener('game:score', handleGameScore);

  window.addEventListener('storage', event => {
    if (event.key === `arcadeos:${STORAGE_KEY}`) {
      state = createDailyState(getLocalDateKey(), storage.get(STORAGE_KEY, null));
      syncAllViews();
    }
  });

  function renderTopbarPill() {
    if (isCoreEmbed()) return;
    const statusBar = document.querySelector('.topbar__status');
    if (!statusBar) return;
    let pill = statusBar.querySelector('[data-daily-pill]');
    if (!pill) {
      pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'daily-pill';
      pill.dataset.dailyPill = '';
      pill.dataset.open = 'challenges';
      pill.setAttribute('aria-label', 'Open Daily Challenges');
      const levelBadge = statusBar.querySelector('[data-level-badge]');
      if (levelBadge && levelBadge.nextSibling) {
        statusBar.insertBefore(pill, levelBadge.nextSibling);
      } else {
        statusBar.prepend(pill);
      }
    }
    const summary = getSummary();
    pill.classList.toggle('is-complete', summary.sweepClaimed);
    pill.title = `Daily Challenges: ${summary.completedCount}/${summary.totalCount} complete · ${summary.streak.current}-day streak`;
    pill.innerHTML = `<span class="daily-pill__icon" aria-hidden="true">⚡</span><b>${summary.completedCount}/${summary.totalCount}</b>`;
  }

  function renderChallengesMarkup() {
    const cur = ensureCurrentDay();
    const completedCount = cur.challenges.filter(ch => ch.completed).length;
    const streak = computeDailyStreak(cur.completedDates, cur.dateKey);
    const countdown = formatCountdown(msUntilNextReset());
    const overdriveActive = Boolean(ArcadeOS.cheats?.shouldBlockScore?.());
    const sweepPct = Math.round((completedCount / cur.challenges.length) * 100);

    return `
      <div class="daily-shell" data-daily-shell>
        <header class="daily-hero">
          <div class="daily-hero__main">
            <p class="eyebrow">DAILY ARCADE MISSIONS // ${escapeHtml(cur.dateKey)}</p>
            <h3>${completedCount === 3 ? 'ALL DAILY MISSIONS CLEARED' : `${3 - completedCount} MISSION${3 - completedCount === 1 ? '' : 'S'} REMAINING`}</h3>
            <p class="daily-hero__sub">Complete all 3 arcade quests before midnight to claim the <strong>+${DAILY_SWEEP_BONUS_XP} XP</strong> Daily Sweep bonus.</p>
          </div>
          <div class="daily-hero__badges">
            <div class="daily-stat-pill">
              <span>STREAK</span>
              <strong>${streak.current}D</strong>
            </div>
            <div class="daily-stat-pill">
              <span>RESET IN</span>
              <strong data-daily-countdown>${escapeHtml(countdown)}</strong>
            </div>
          </div>
        </header>

        ${overdriveActive ? `
          <div class="daily-notice" role="status">
            <strong>FAIR-PLAY GUARD ACTIVE:</strong> Disable NIMO Overdrive modifiers to record Daily Challenge progress.
          </div>
        ` : ''}

        <section class="daily-sweep ${cur.sweepClaimed ? 'is-claimed' : ''}" aria-label="Daily sweep bonus">
          <div class="daily-sweep__head">
            <span><strong>DAILY SWEEP BONUS</strong> · +${DAILY_SWEEP_BONUS_XP} XP</span>
            <em>${cur.sweepClaimed ? 'CLAIMED' : `${completedCount} / ${cur.challenges.length}`}</em>
          </div>
          <div class="daily-progress-track" role="progressbar" aria-valuenow="${completedCount}" aria-valuemin="0" aria-valuemax="${cur.challenges.length}">
            <i style="width:${sweepPct}%"></i>
          </div>
        </section>

        <section class="daily-list" aria-label="Today's challenges">
          ${cur.challenges.map(ch => {
            const pct = Math.max(0, Math.min(100, Math.round((ch.progress / Math.max(1, ch.target)) * 100)));
            const launchTarget = ch.gameId || 'library';
            const launchLabel = ch.gameId ? `PLAY ${ch.gameName.toUpperCase()}` : 'OPEN GAMES';
            return `
              <article class="daily-card ${ch.completed ? 'is-complete' : ''}" data-challenge-id="${escapeHtml(ch.id)}">
                <div class="daily-card__icon" aria-hidden="true">${escapeHtml(ch.icon)}</div>
                <div class="daily-card__body">
                  <div class="daily-card__top">
                    <strong>${escapeHtml(ch.title)}</strong>
                    <span class="daily-card__xp">${ch.completed ? '✓ DONE' : `+${ch.xp} XP`}</span>
                  </div>
                  <p>${escapeHtml(ch.description)}</p>
                  <div class="daily-card__meter">
                    <div class="daily-progress-track">
                      <i style="width:${pct}%"></i>
                    </div>
                    <small>${ch.progress} / ${ch.target} ${escapeHtml(ch.unit)}</small>
                  </div>
                </div>
                <div class="daily-card__actions">
                  <button type="button" class="daily-launch-btn" data-challenge-launch="${escapeHtml(launchTarget)}">${escapeHtml(launchLabel)}</button>
                </div>
              </article>
            `;
          }).join('')}
        </section>

        <footer class="daily-footer">
          <div><span>TOTAL CLEARED</span><strong>${cur.totalCompleted}</strong></div>
          <div><span>DAILY SWEEPS</span><strong>${cur.totalSweeps}</strong></div>
          <div><span>BEST STREAK</span><strong>${streak.longest}D</strong></div>
        </footer>
      </div>
    `;
  }

  function syncWindowView() {
    const host = document.querySelector('.os-window[data-app="challenges"] .window-content');
    if (host) host.innerHTML = renderChallengesMarkup();
  }

  function syncAllViews() {
    renderTopbarPill();
    syncWindowView();
  }

  function tickCountdown() {
    if (document.hidden) return;
    const today = getLocalDateKey();
    if (state.dateKey !== today) {
      ensureCurrentDay();
      return;
    }
    const el = document.querySelector('.os-window[data-app="challenges"] [data-daily-countdown]');
    if (el) el.textContent = formatCountdown(msUntilNextReset());
  }

  let countdownTimer = null;
  function syncCountdownTimer() {
    const win = document.querySelector('.os-window[data-app="challenges"]');
    const visible = Boolean(win && win.isConnected && !win.classList.contains('is-min') && !document.hidden);
    if (visible && !countdownTimer) {
      countdownTimer = window.setInterval(tickCountdown, 1000);
    } else if (!visible && countdownTimer) {
      window.clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  document.addEventListener('click', event => {
    const launchBtn = event.target.closest('[data-challenge-launch]');
    if (!launchBtn) return;
    const targetApp = launchBtn.dataset.challengeLaunch;
    if (targetApp) ArcadeOS.openApp?.(targetApp);
  });

  bus.addEventListener('app:opened', event => {
    if (event.detail?.id === 'challenges') {
      syncAllViews();
      syncCountdownTimer();
    }
  });
  bus.addEventListener('app:closed', event => {
    if (event.detail?.id === 'challenges') syncCountdownTimer();
  });
  bus.addEventListener('window:state', syncCountdownTimer);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) ensureCurrentDay();
    syncCountdownTimer();
  });
  window.addEventListener('pagehide', () => {
    if (countdownTimer) {
      window.clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }, { once: true });

  registerApp({
    id: 'challenges',
    icon: '⚡',
    title: 'DAILY CHALLENGES',
    name: 'Daily Challenges',
    category: 'games',
    permissions: ['storage', 'audio'],
    description: 'Daily arcade quests, XP bonuses, and play streaks',
    render: () => renderChallengesMarkup()
  });

  renderTopbarPill();

  const api = Object.freeze({
    getState: () => ensureCurrentDay(),
    getChallenges: () => ensureCurrentDay().challenges.map(ch => ({ ...ch })),
    getStreak: () => computeDailyStreak(ensureCurrentDay().completedDates, ensureCurrentDay().dateKey),
    getSummary,
    recordEvent,
    open: () => ArcadeOS.openApp?.('challenges'),
    reset: () => {
      state = createDailyState(getLocalDateKey(), null);
      persistAndBroadcast();
      return state;
    }
  });

  ArcadeOS.dailyChallenges = api;
  ArcadeOS.services = ArcadeOS.services || {};
  ArcadeOS.services.dailyChallenges = api;
  ArcadeOS.dailyChallengesInstalled = true;
}
