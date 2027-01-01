# ArcadeOS

> A zero-framework modular browser operating system featuring **7 built-in arcade games**, draggable clamped windows, procedural Web Audio chiptunes, and player progression — playable standalone or embedded inside the interactive **3D arcade cabinet** on [**manavagarwal.me**](https://manavagarwal.me).

[![Live App](https://img.shields.io/badge/Live%20App-arcade--os--one.vercel.app-00f0ff?style=for-the-badge&logo=vercel&logoColor=white)](https://arcade-os-one.vercel.app)
[![3D Arcade Cabinet](https://img.shields.io/badge/3D%20Cabinet-manavagarwal.me-7c3aed?style=for-the-badge)](https://manavagarwal.me)
[![Version](https://img.shields.io/badge/Version-2.4.0-10b981?style=for-the-badge)](package.json)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero%20Frameworks-f59e0b?style=for-the-badge)](#tech-stack)

---

## Live Links

- **Standalone Browser OS:** [https://arcade-os-one.vercel.app](https://arcade-os-one.vercel.app)
- **3D Arcade Cabinet (Portfolio Integration):** [https://manavagarwal.me](https://manavagarwal.me)
- **Headless Core Embed Mode:** `https://arcade-os-one.vercel.app/?embed=core&skin=classic-retro`  
  Supports query parameters `&app=<id>`, `&autostart=1`, `&skin=<skinId>`, `&theme=<accent>`, and `&bg=transparent|panel`.

---

## Screenshots

### Neon Cyber Desktop (Default OS Shell)
![ArcadeOS Neon Cyber Desktop](docs/screenshots/desktop-neon.png)
*Standalone browser desktop with grouped command rail, topbar XP/level badge, 80s Cabinet skin toggle, desktop shortcuts, and bottom dock.*

### Classic 80s Retro Cabinet Skin & Maze Chomp Gameplay
![ArcadeOS Classic 80s CRT Cabinet Skin with Maze Chomp](docs/screenshots/retro-cabinet-pacman.png)
*Switchable 1980s CRT cabinet skin (`classic-retro`) with phosphor scanlines, `1UP · HI` topbar marquee, live **Maze Chomp (Pac-Man)** session, and achievement toast notifications.*

### Multi-Window Workspace & App Ecosystem
![ArcadeOS Multi-Window Workspace with App Library and Cyber Calc](docs/screenshots/workspace-apps.png)
*Draggable, viewport-clamped windows showcasing the category-filtered **App Library** (24 built-in apps & sandboxed extension support) alongside **Cyber Calc**.*

---

## Features

### 7 Built-in Arcade Games
All 7 games run on HTML5 `<canvas>` and are protected by `game-loop-guard.js` (0% CPU suspension on blur, minimize, or hidden tab + configurable FPS capper) and `input-ownership-guard.js` (focused-window keyboard isolation), with `WASD`/Arrow controls, `Escape` pause/resume, and responsive mobile `.touch-dpad` + canvas swipe gestures.

| # | Game | App ID | Controls | Highlights |
| :- | :--- | :--- | :--- | :--- |
| 1 | **Maze Chomp** | `pacman` | Arrows / `WASD` / Swipe | Symmetric maze, wrap-around tunnels, Power Pellets, bonus cherries, 4 AI ghosts (`Blinky`, `Pinky`, `Inky`, `Clyde`) with `Scatter`/`Chase`/`Frightened`/`Eaten` states, 3 lives, and custom Web Audio SFX |
| 2 | **Neon Snake** | `snake` | Arrows / `WASD` / Swipe | Grid-based arcade snake with 2-step input turn buffering and safe food spawning |
| 3 | **Block Drop** | `blockdrop` | Arrows / `WASD` / `Space` | Falling-block puzzle with wall-kick rotation, ghost landing preview, hard-drop, and line-clear waves |
| 4 | **Neon Breakout** | `breakout` | Left / Right / Pointer | Multi-wave paddle-and-brick arcade game with angle-based bounce physics |
| 5 | **Neon Pong** | `pong` | Up / Down / Pointer | 3-life rally mode against system AI with HUD life pips and dynamic deflection |
| 6 | **Void Invaders** | `voidinvaders` | Arrows / `WASD` / `Space` | Descending enemy formation shooter with multi-wave escalation |
| 7 | **Vector Drift** | `vectordrift` | Arrows / `WASD` | Endless wrap-around vector asteroid field with thruster momentum and braking |

### Browser OS & Utility Apps
- **Window Manager & Persistent Workspace (`window-state-sync.js`, `workspace-session.js`):** Draggable, viewport-clamped windows with minimize/maximize controls, focus-aware document titles, ARIA `inert` isolation, and automatic debounced workspace session restore.
- **Command Rail & Quick Navigation (`navigation-shell.js`):** Searchable sidebar with pinned favorites, recent apps, categorized game/tool launchers, and keyboard shortcuts.
- **App Library (`library`):** Category-filtered catalog (`All`, `Games`, `Tools`, `System`, `Dev`, `NIMO`) with search, capability inspection, and origin-isolated sandboxed extension support (`<iframe sandbox="allow-scripts">` without `allow-same-origin`). See [App Developer SDK (`docs/APP-SDK.md`)](docs/APP-SDK.md).
- **System Settings (`settings`):** Persistent `localStorage` configuration for Master Volume (`0–100%`), independent Chiptune SFX (`TEST SFX`) and Background Music toggles, CRT/Scanline overlay, Reduce Motion, FPS/Performance Cap (`60 FPS`, `30 FPS · Eco`, `Uncapped`), theme accent presets, UI cabinet skins, JSON export/import, and **Reset Workspace & High Scores**.
- **Cyber Calc (`calc`):** Scientific expression calculator built on a zero-`eval` recursive-descent math parser, physical keyboard support, answer chaining, and Web Audio feedback.
- **Retro Canvas (`pixel-art`):** Sandboxed 16×16 neon pixel drawing pad with color palette and isolated `postMessage` storage.
- **Music Mixer (`music`):** Procedural Web Audio synthesizer generating unique per-game chiptune loops and arcade SFX.
- **Terminal (`terminal`):** Interactive CLI shell (`help`, `apps`, `about`, `date`, `theme`, `clear`, `open <app>`).
- **System Stats (`stats`), Diagnostics (`diagnostics`), Notes (`notes`), Cabinet Customizer (`customizer`), Sound Engine (`sound`), and Service Access (`services`).**

### 5 Switchable UI Skins & Progression System
- **Persistent XP & Levels (`arcadeos:progression`):** Awards `+15 XP` per game session start (`game:start`) and `50 + Math.floor(score / 10)` XP on round completion (`game:score`), computing `level = Math.floor(xp / 250) + 1`, updating the topbar `LVL` badge, and emitting `ARCADE_PROGRESSION_EVENT` to [manavagarwal.me](https://manavagarwal.me).
- **Achievements (`achievements`):**
  - **Public (5):** *First Quarter*, *Maze Runner*, *Block Architect*, *Arcade Explorer*, and *Veteran Player*.
  - **Hidden (3 — shown as `??? · Secret Achievement` until unlocked):** *Root Access Granted* (unlock NIMO Developer Mode), *Ghost Hunter* (eat all 4 frightened ghosts on a single Power Pellet in Maze Chomp), and *Overdrive Pilot* (score points with an Overdrive modifier active).
- **Unlockable UI Skins (5):**
  - **Neon Cyber (`neon`)** — Default sleek dark glass and cyan neon aesthetic.
  - **Classic 80s CRT (`classic-retro`)** — Unlocked by default; pure-black (`#07080c`) and dark slate (`#10131c`) 1980s cabinet theme with CRT phosphor green (`#39ff14`), sky blue (`#38bdf8`), silver pixel borders (`#d1d5db`), and topbar `1UP · HI` marquee.
  - **GameBoy DMG (`dmg-handheld`)** — Unlocks at **Level 3** (olive dot-matrix LCD palette).
  - **Synthwave Gold (`synth-gold`)** — Unlocks at **Level 5** (deep indigo and electric gold palette).
  - **NIMO Matrix (`nimo-matrix`)** — Unlocks via hidden achievement *Root Access Granted* (pitch-black and neon-emerald terminal palette).

### NIMO-Exclusive Developer Mode (`nimo-overdrive.js`)
Strictly gated behind the NIMO intelligence handshake (`NIMO` assistant query, `Ctrl+Shift+N`, or `ARCADE_NIMO_AUTH` `postMessage`) so normal user menus keep developer tools hidden:
- **Live Telemetry & Inspectors:** Real-time FPS and `game-loop-guard` monitor, `input-ownership-guard` listener inspector, and `workspace-session` JSON inspector.
- **Game State & Score Triggers:** Open, start, pause, resume, restart, or inject test scores with fair-play isolation (`cheat-score-guard.js` isolates tampered/Overdrive scores in `sessionStorage`).
- **Unlock Max Level Override:** Jumps to `LVL 99` (`24,500 XP`), unlocks all skins and achievements, and stamps dev-granted achievements with `ILLEGAL // DEV OVERRIDE` alongside a **Reset Progression** control.

---

## Tech Stack

| Layer | Technologies & Implementation |
| :--- | :--- |
| **Core Runtime** | Vanilla JavaScript (ES Modules), HTML5, CSS3 Custom Properties — **zero frameworks, zero bundler, zero runtime dependencies** |
| **Graphics & Game Engine** | HTML5 `<canvas>` 2D API, guarded `requestAnimationFrame` & timer suspension (`game-loop-guard.js`), focused-window input routing (`input-ownership-guard.js`) |
| **Audio Synthesis** | Procedural Web Audio API (`arcade-music.js`) for per-game chiptune loops, Pac-Man SFX, and UI feedback |
| **Persistence & Isolation** | `localStorage` & `sessionStorage` namespaced state, `MutationObserver` debounced session snapshots, opaque-origin `<iframe sandbox="allow-scripts">` extension runtime |
| **3D Cabinet Portfolio Bridge** | Origin-validated `window.postMessage` protocol + headless `?embed=core` mode powering the 3D arcade cabinet screen on [manavagarwal.me](https://manavagarwal.me) |
| **Typography & Analytics** | Google Fonts (`Inter`, `JetBrains Mono`, `Press Start 2P`), Google Tag Manager |
| **Testing & CI** | Node.js `>= 20` contract, syntax, workspace, and ecosystem verification suite (`npm test` — 123 ecosystem tests) automated via GitHub Actions |
| **Deployment & Security** | Vercel static hosting with `vercel.json` headers (`Content-Security-Policy` `frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) |

---

## 3D Arcade Cabinet & Portfolio Bridge (`manavagarwal.me`)

ArcadeOS is directly connected to [**manavagarwal.me**](https://manavagarwal.me), where it renders inside an interactive **3D arcade cabinet** via headless core embed mode (`?embed=core&skin=classic-retro`). When embedded (`window.self !== window.top` or `?embed=core`), ArcadeOS validates parent origins and exposes a bidirectional `postMessage` bridge:

| Message Event | Direction | Purpose |
| :--- | :--- | :--- |
| `ARCADE_READY` / `ARCADE_APP_LAUNCHED` | ArcadeOS → Portfolio | Lifecycle handshake, initial progression/skin state, and launch confirmation |
| `ARCADE_LAUNCH_APP` | Portfolio → ArcadeOS | Launch any of the 7 games or Settings full-bleed inside `?embed=core` |
| `ARCADE_SYNC_THEME` | Bidirectional | Synchronize `uiSkin` (`neon`, `classic-retro`, etc.), accent themes, CRT scanlines, and reduced motion |
| `ARCADE_NIMO_AUTH` | Bidirectional | Authorize or revoke NIMO Developer Mode clearance |
| `ARCADE_SCORE_EVENT` | ArcadeOS → Portfolio | Stream real-time scores, fair-play status, and high-score flags |
| `ARCADE_PROGRESSION_EVENT` | ArcadeOS → Portfolio | Stream XP gains, level-ups, and achievement/skin unlocks |

---

## Run Locally & Verify

No build step or `npm install` is required. Serve the static directory with any HTTP server:

```bash
npx serve .
# or with Python:
python3 -m http.server 4173
```

Run the full verification suite (requires Node.js `>= 20`):

```bash
npm test

# Or run checks individually:
node scripts/check-syntax.mjs
node scripts/check-contracts.mjs
node scripts/check-workspace-session.mjs
node scripts/check-ecosystem.mjs
```

---

## Architecture

```text
index.html                    Desktop shell, GTM tag, and ES module bootstrap
styles.css                    Core desktop, clamped windows, 5 UI skins, and ?embed=core styles
app.js                        Registry, event bus, progression engine, portfolio embed bridge, and base games
system-apps.js / .css         Settings, Achievements, Developer Mode, Diagnostics, and Customizer
arcade-expansion.js / .css    Maze Chomp (Pac-Man), Block Drop, Void Invaders, Vector Drift, Stats, Sound
arcade-music.js / .css        Shared Web Audio synthesizer, per-game chiptune loops, and arcade SFX
app-ecosystem.js / .css       Manifest validator, permissions, Cyber Calc, Retro Canvas, and App Library
game-controls.js / .css       Unified pause/resume overlays, mobile touch D-pad/swipes, and audio HUD
game-animations.js / .css     Per-game visual layers and reactive effects
nimo-overdrive.js / .css      NIMO assistant, gated Overdrive Core, telemetry monitors, and dev overrides
navigation-shell.js / .css    Grouped command rail, search, favorites, and keyboard shortcuts
window-state-sync.js          Viewport window clamping, focus tracking, and ARIA synchronization
workspace-session.js / .css   Persistent window geometry and session restoration
input-ownership-guard.js      Focused-window keyboard ownership isolation
game-loop-guard.js            rAF/timer suspension guard, FPS capper, and native toast timer bridge
cheat-score-guard.js          Fair-play high-score isolation and tampered-score flagging
vercel.json                   CSP frame-ancestors embed headers and static security policy
docs/APP-SDK.md               Sandboxed extension manifest schema and client RPC bridge docs
docs/CPU-ISOLATION-ASSESSMENT.md  Same-origin renderer thread & extension isolation assessment
docs/screenshots/             README showcase screenshots
```

---

## Author

**Manav Agarwal** — Creative Frontend Developer & UI/UX Designer  
Portfolio & 3D Arcade Cabinet: [**manavagarwal.me**](https://manavagarwal.me) · Live ArcadeOS: [**arcade-os-one.vercel.app**](https://arcade-os-one.vercel.app)
