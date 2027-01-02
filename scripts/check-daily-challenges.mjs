import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import {
  DAILY_SWEEP_BONUS_XP,
  GAME_IDS,
  getLocalDateKey,
  generateDailyChallenges,
  createDailyState,
  applyEventToDailyState,
  computeDailyStreak,
  msUntilNextReset,
  formatCountdown
} from '../daily-challenges.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFile(resolve(root, path), 'utf8');

const [html, js, css, nav] = await Promise.all([
  read('index.html'),
  read('daily-challenges.js'),
  read('daily-challenges.css'),
  read('navigation-shell.js')
]);

const checks = [
  ['daily challenges stylesheet loaded', html.includes('daily-challenges.css')],
  ['daily challenges module imported', html.includes('./daily-challenges.js')],
  ['daily challenges installer called', html.includes('installDailyChallenges(window.ArcadeOS)')],
  ['installer runs after app ecosystem', html.indexOf('installDailyChallenges(window.ArcadeOS)') > html.indexOf('installAppEcosystem(window.ArcadeOS)')],
  ['installer runs after arcade music', html.indexOf('installDailyChallenges(window.ArcadeOS)') > html.indexOf('installArcadeMusic(window.ArcadeOS)')],
  ['duplicate install guard present', js.includes('dailyChallengesInstalled')],
  ['registers challenges app', js.includes("id: 'challenges'")],
  ['command rail includes challenges shortcut', nav.includes("'challenges'")],
  ['exposes public dailyChallenges service', js.includes('ArcadeOS.dailyChallenges = api') && js.includes('ArcadeOS.services.dailyChallenges = api')],
  ['respects core embed mode', js.includes('embed-core-mode') && css.includes('body.embed-core-mode .daily-pill')],
  ['enforces fair-play guard against Overdrive/cheated scores', js.includes('ArcadeOS.cheats?.shouldBlockScore?.()') && js.includes('fairPlay === false')],
  ['awards XP through ProgressionService', js.includes('ArcadeOS.progression?.grant?.(')],
  ['cleans up countdown timer on pagehide', js.includes("window.addEventListener('pagehide'")],
  ['supports classic-retro skin styling', css.includes('[data-ui-skin="classic-retro"]')],
  ['supports reduce-motion preference', css.includes('body.reduce-motion')],
  ['mobile layout protected', css.includes('@media (max-width: 720px)')],
  ['private project not referenced', !`${html}\n${js}\n${css}`.toLowerCase().includes('selfyy')]
];

// Unit tests for pure Daily Challenges logic
const dateKey = getLocalDateKey(new Date(2027, 0, 5));
const day1A = generateDailyChallenges('2027-01-05');
const day1B = generateDailyChallenges('2027-01-05');
const daySignatures = new Set();
for (let d = 1; d <= 14; d++) {
  const key = `2027-01-${String(d).padStart(2, '0')}`;
  daySignatures.add(generateDailyChallenges(key).map(c => `${c.id}:${c.target}`).join('|'));
}

checks.push(
  ['getLocalDateKey formats YYYY-MM-DD', dateKey === '2027-01-05'],
  ['generateDailyChallenges is deterministic for same date', JSON.stringify(day1A) === JSON.stringify(day1B)],
  ['generateDailyChallenges varies across dates', daySignatures.size >= 10],
  ['generateDailyChallenges returns 3 quests', day1A.length === 3],
  ['first two quests target two distinct valid arcade games',
    day1A[0].kind === 'score' &&
    day1A[1].kind === 'score' &&
    GAME_IDS.includes(day1A[0].gameId) &&
    GAME_IDS.includes(day1A[1].gameId) &&
    day1A[0].gameId !== day1A[1].gameId
  ],
  ['third quest is a meta variety or runs challenge', day1A[2].kind === 'variety' || day1A[2].kind === 'runs']
);

// Fair-play blocking test
let st = createDailyState('2027-01-05');
const blocked = applyEventToDailyState(st, {
  type: 'game:score',
  gameId: st.challenges[0].gameId,
  score: st.challenges[0].target + 100,
  fairPlay: false
}, '2027-01-05');
checks.push(
  ['fair-play false blocks progress and XP', blocked.blockedByFairPlay === true && blocked.xpAwarded === 0 && blocked.state.challenges[0].completed === false]
);

// Partial progress, completion, idempotency, and Daily Sweep bonus
const q0 = st.challenges[0];
const q1 = st.challenges[1];
const q2 = st.challenges[2];

const stepPartial = applyEventToDailyState(st, {
  type: 'game:score',
  gameId: q0.gameId,
  score: Math.max(1, q0.target - 1)
}, '2027-01-05');
checks.push(
  ['partial score updates progress without completing', stepPartial.state.challenges[0].progress === Math.max(1, q0.target - 1) && !stepPartial.state.challenges[0].completed && stepPartial.xpAwarded === 0]
);

const stepComplete0 = applyEventToDailyState(stepPartial.state, {
  type: 'game:score',
  gameId: q0.gameId,
  score: q0.target + 20
}, '2027-01-05');
checks.push(
  ['reaching target completes quest and awards exact XP', stepComplete0.state.challenges[0].completed && stepComplete0.xpAwarded === q0.xp && stepComplete0.newlyCompleted.length === 1 && stepComplete0.state.totalCompleted === 1]
);

const stepRepeat0 = applyEventToDailyState(stepComplete0.state, {
  type: 'game:score',
  gameId: q0.gameId,
  score: q0.target + 50
}, '2027-01-05');
checks.push(
  ['repeat score on completed quest does not double-award XP', stepRepeat0.xpAwarded === 0 && stepRepeat0.newlyCompleted.length === 0 && stepRepeat0.state.totalCompleted === 1]
);

// Complete quest 1 and meta quest 2 to trigger Daily Sweep
let cur = stepRepeat0.state;
const stepComplete1 = applyEventToDailyState(cur, {
  type: 'game:score',
  gameId: q1.gameId,
  score: q1.target
}, '2027-01-05');
cur = stepComplete1.state;

let sweepResult = stepComplete1;
if (!cur.challenges[2].completed) {
  const extraGames = GAME_IDS.filter(id => id !== q0.gameId && id !== q1.gameId);
  for (let i = 0; i < q2.target + 2 && !cur.challenges[2].completed; i++) {
    sweepResult = applyEventToDailyState(cur, {
      type: 'game:start',
      gameId: extraGames[i % extraGames.length]
    }, '2027-01-05');
    cur = sweepResult.state;
  }
}

checks.push(
  ['completing all 3 quests triggers Daily Sweep bonus', cur.sweepClaimed === true && cur.totalSweeps === 1 && sweepResult.sweepJustCompleted === true && sweepResult.xpAwarded >= DAILY_SWEEP_BONUS_XP]
);

// Next day rollover preserves lifetime stats and resets daily quests
const nextDayState = createDailyState('2027-01-06', cur);
checks.push(
  ['next day rollover resets daily progress while preserving history',
    nextDayState.dateKey === '2027-01-06' &&
    nextDayState.sweepClaimed === false &&
    nextDayState.challenges.every(c => c.progress === 0 && !c.completed) &&
    nextDayState.totalCompleted === 3 &&
    nextDayState.totalSweeps === 1 &&
    nextDayState.completedDates.includes('2027-01-05')
  ]
);

// Streak calculations
const streakEmpty = computeDailyStreak([], '2027-01-05');
const streakToday = computeDailyStreak(['2027-01-03', '2027-01-04', '2027-01-05'], '2027-01-05');
const streakYesterday = computeDailyStreak(['2027-01-03', '2027-01-04'], '2027-01-05');
const streakBroken = computeDailyStreak(['2027-01-01', '2027-01-02', '2027-01-03'], '2027-01-05');

checks.push(
  ['empty history yields zero streak', streakEmpty.current === 0 && streakEmpty.longest === 0],
  ['consecutive days through today compute active streak', streakToday.current === 3 && streakToday.longest === 3],
  ['streak remains active through yesterday before midnight', streakYesterday.current === 2 && streakYesterday.longest === 2],
  ['gap resets current streak while preserving longest', streakBroken.current === 0 && streakBroken.longest === 3],
  ['formatCountdown formats HH:MM:SS cleanly', formatCountdown(0) === '00:00:00' && formatCountdown(3661000) === '01:01:01'],
  ['msUntilNextReset returns bounded positive milliseconds', (() => {
    const ms = msUntilNextReset(new Date(2027, 0, 5, 12, 0, 0));
    return ms > 0 && ms <= 86400000;
  })()]
);

const failed = checks.filter(([, ok]) => !ok);
for (const [label, ok] of checks) console.log(`${ok ? '✓' : '✗'} ${label}`);
if (failed.length) {
  console.error(`\n${failed.length} daily-challenges check(s) failed.`);
  process.exit(1);
}
console.log(`\n${checks.length} daily-challenges checks passed.`);
