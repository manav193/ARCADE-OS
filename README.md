# ArcadeOS

**Live Deployment:** [https://arcade-os-one.vercel.app](https://arcade-os-one.vercel.app)  
**Headless Core Embed Mode:** `https://arcade-os-one.vercel.app/?embed=core&skin=classic-retro` (supports `&app=<id>` and `&autostart=1`)

**ArcadeOS** is a standalone, zero-framework modular browser operating system by **Manav Agarwal**. It operates both as an interactive desktop environment (with draggable/clamped windows, persistent workspace sessions, Web Audio chiptune synthesis, and player progression) and as a headless game & settings runtime embedded cleanly inside `MY-PORTFOLIO` via an origin-validated `postMessage` bridge.

---

## Feature Matrix

### Built-in Arcade Games (7)
All games run inside HTML5 `<canvas>` containers protected by `game-loop-guard.js` (0% CPU suspension on blur, minimize, or hidden tab) and `input-ownership-guard.js` (focused window keyboard isolation), with `WASD`/Arrow controls, `Escape` pause/resume, and responsive mobile `.touch-dpad` + canvas swipe gestures:

1. **Maze Chomp (`pacman`)** — Classic symmetric maze chase with wrap-around tunnels, dots, flashing Power Pellets, bonus cherries, 4 AI ghosts (`Blinky`, `Pinky`, `Inky`, `Clyde`) with `Scatter`/`Chase`/`Frightened`/`Eaten` states, 3 lives, and custom Web Audio chiptune SFX.
2. **Neon Snake (`snake`)** — Grid-based arcade snake with 2-step input turn buffering and safe food spawning.
3. **Block Drop (`blockdrop`)** — Falling-block puzzle with wall-kick rotation, ghost landing preview, hard-drop (`Space`), and line-clear waves.
4. **Neon Breakout (`breakout`)** — Multi-wave paddle-and-brick arcade game with pointer/keyboard control and angle-based bounce physics.
5. **Neon Pong (`pong`)** — 3-life rally mode against system AI with HUD life pips and dynamic deflection.
6. **Void Invaders (`voidinvaders`)** — Descending enemy formation shooter with multi-wave escalation.
7. **Vector Drift (`vectordrift`)** — Endless wrap-around vector asteroid field with thruster momentum and braking.

### System & Utility Apps
- **App Library (`library`)** — Category-filtered catalog (`All`, `Games`, `Tools`, `System`, `Dev`, `NIMO`) with search, capability inspection, and sandboxed extension management (`sandbox="allow-scripts"` without `allow-same-origin`).
- **System Settings (`settings`)** — Persistent `localStorage` configuration for Master Volume (`0–100%`), independent Chiptune SFX (`TEST SFX`) and Background Music toggles, CRT/Scanline overlay, Reduce Motion, FPS/Performance Cap (`60 FPS`, `30 FPS · Eco`, `Uncapped`), theme accent presets, UI cabinet skins, JSON export/import, and **Reset Workspace & High Scores**.
- **Cyber Calc (`calc`)** — Built-in scientific expression calculator with a zero-`eval` recursive-descent math parser, delegated keypad clicks, focused physical keyboard support, answer chaining, and Web Audio feedback.
- **Retro Canvas (`pixel-art`)** — Sandboxed 16×16 neon pixel drawing pad with color palette and isolated `postMessage` storage.
- **Music Mixer (`music`)** — Procedural Web Audio synthesizer generating unique per-game chiptune loops and Pac-Man/arcade SFX.
- **Terminal (`terminal`)** — Command-line shell (`help`, `apps`, `about`, `date`, `theme`, `clear`, `open <app>`).
- **System Stats (`stats`)** & **Diagnostics (`diagnostics`)** — Live usage telemetry, high-score records, browser capability checks, and quick access to Achievements.
- **Notes (`notes`)**, **Cabinet Customizer (`customizer`)**, **Sound Engine (`sound`)**, and **Service Access (`services`)**.

### Switchable UI Skins & Progression System
- **Persistent XP & Levels (`arcadeos:progression`):** Awards `+15 XP` once per game session start (`game:start`) and `50 + Math.floor(score / 10)` XP on round completion (`game:score`), computing `level = Math.floor(xp / 250) + 1`, updating the topbar `LVL` progress badge, and emitting `ARCADE_PROGRESSION_EVENT` to `MY-PORTFOLIO`.
- **Achievements (`achievements`):**
  - *Public:* **First Quarter**, **Maze Runner**, **Block Architect**, **Arcade Explorer**, and **Veteran Player**.
  - *Hidden (shown as `??? · Secret Achievement` until unlocked):* **Root Access Granted** (unlock NIMO Developer Mode), **Ghost Hunter** (eat all 4 frightened ghosts on one Power Pellet in Pac-Man), and **Overdrive Pilot** (score points with an Overdrive modifier active).
- **Unlockable UI Skins:**
  - **Neon Cyber (`neon`)** — Default sleek dark glass and cyan neon aesthetic.
  - **Classic 80s CRT (`classic-retro`)** — Default-unlocked pure-black (`#07080c`) and dark slate (`#10131c`) 1980s cabinet skin with CRT phosphor green (`#39ff14`), sky blue (`#38bdf8`), silver pixel borders (`#d1d5db`), and topbar `1UP · HI` marquee.
  - **GameBoy DMG (`dmg-handheld`)** — Unlocks at **Level 3** (olive dot-matrix LCD aesthetic).
  - **Synthwave Gold (`synth-gold`)** — Unlocks at **Level 5** (deep indigo and electric gold aesthetic).
  - **NIMO Matrix (`nimo-matrix`)** — Unlocks via hidden achievement **Root Access Granted** (pitch-black and neon-emerald terminal aesthetic).

### NIMO-Exclusive Developer Mode (`nimo-overdrive.js`)
Strictly gated behind the NIMO intelligence handshake (`NIMO` assistant query, `Ctrl+Shift+N`, or `ARCADE_NIMO_AUTH` `postMessage`) so normal user menus keep developer tools hidden:
- **Live Telemetry & Inspectors:** Real-time FPS & `game-loop-guard` monitor, `input-ownership-guard` listener inspector, and `workspace-session` JSON inspector.
- **Game State & Score Triggers:** Open, start, pause, resume, restart, or inject test scores with fair-play score isolation (`cheat-score-guard.js` isolates tampered/Overdrive scores in `sessionStorage`).
- **Unlock Max Level Override:** **Unlock Max Level (Dev Override)** jumps to `LVL 99` (`24,500 XP`), unlocks all skins and achievements, and stamps dev-granted achievements with `ILLEGAL // DEV OVERRIDE` in the Achievements view and audit log alongside a **Reset Progression** control.

---

## Portfolio Embed Bridge (`postMessage`)

When embedded inside `MY-PORTFOLIO` (`window.self !== window.top` or `?embed=core`), ArcadeOS validates parent origins and exposes bidirectional messaging:
- `ARCADE_READY` / `ARCADE_APP_LAUNCHED` — Lifecycle & initial state handshake.
- `ARCADE_LAUNCH_APP` — Launch any game or Settings panel full-bleed inside `?embed=core`.
- `ARCADE_SYNC_THEME` — Synchronize `uiSkin` (`neon`, `classic-retro`, etc.), accent themes, CRT scanlines, and reduced motion.
- `ARCADE_NIMO_AUTH` — Authorize or revoke NIMO Developer Mode clearance.
- `ARCADE_SCORE_EVENT` & `ARCADE_PROGRESSION_EVENT` — Stream real-time scores, high-score flags, XP, levels, and achievement/skin unlocks.

---

## Run Locally & Verify

No build step is required. Serve the static directory with any HTTP server:

```bash
npx serve .
```

Run the verification suite (Node `>= 20`):

```bash
npm test
# or individually:
node scripts/check-syntax.mjs
node scripts/check-contracts.mjs
node scripts/check-ecosystem.mjs
node scripts/check-workspace-session.mjs
```

---

## Architecture

```text
index.html                  Desktop shell, GTM tag (GTM-TDHLQZ3Z), and module bootstrap
styles.css                  Core desktop, clamped windows, 5 UI skins, and ?embed=core styles
app.js                      Registry, event bus, progression engine, embed bridge, and base games
system-apps.js / .css       Settings, Achievements, Developer Mode, Diagnostics, and Customizer
arcade-expansion.js / .css  Pac-Man (Maze Chomp), Block Drop, Void Invaders, Vector Drift, Stats, Sound
arcade-music.js / .css      Shared Web Audio synthesizer, per-game chiptune loops, and Pac-Man SFX
app-ecosystem.js / .css     Manifest validator, permissions, Cyber Calc, Retro Canvas, and App Library
game-controls.js / .css     Unified pause/resume overlays, mobile touch D-pad/swipes, and audio HUD
game-animations.js / .css   Per-game visual layers and reactive effects
nimo-overdrive.js / .css    NIMO assistant, gated Overdrive Core, telemetry monitors, and dev overrides
navigation-shell.js / .css  Grouped command rail, search, favorites, and keyboard shortcuts
window-state-sync.js        Viewport window clamping, focus tracking, and ARIA synchronization
workspace-session.js / .css Persistent window geometry and session restoration
input-ownership-guard.js    Focused-window keyboard ownership isolation
game-loop-guard.js          rAF/timer suspension guard, FPS capper, and native toast timer bridge
cheat-score-guard.js        Fair-play high-score isolation and tampered-score flagging
vercel.json                 CSP frame-ancestors embed headers and static security policy
```

## Author

**Manav Agarwal** — Creative Frontend Developer & UI/UX Designer
