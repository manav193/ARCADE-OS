const GAME_MODIFIERS={
  pacman:['INFINITE LIVES','POWER PELLET FRENZY','GHOST FREEZE','STAGE SKIP'],
  snake:['INVINCIBLE WALLS','SPAWN FOOD','SCORE MULTIPLIER'],
  breakout:['MULTIBALL','WIDE PADDLE','INFINITE LIVES'],
  pong:['PADDLE BOOST','BALL SPEED','AI DIFFICULTY'],
  blockdrop:['NEXT PIECE DEBUG','GRAVITY SPEED','CLEAR BOARD'],
  voidinvaders:['INVINCIBLE','RAPID FIRE','SPREAD SHOT','NEXT WAVE'],
  vectordrift:['INVINCIBLE','TRIPLE SHOT','THRUST BOOST','ASTEROID SPAWN']
};
const GAME_IDS=Object.keys(GAME_MODIFIERS);
const norm=v=>String(v).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');

export function installNimoOverdrive(ArcadeOS){
  if(!ArcadeOS||ArcadeOS.cheats)return;
  const{registerApp,bus,storage}=ArcadeOS;
  const state={
    authorized:false,
    discovered:storage.get('overdriveDiscovered',false),
    enabled:false,
    sessionCode:null,
    gameSpeed:1,
    activeGameId:null,
    selectedGame:'snake',
    activeTab:'overdrive',
    testScore:250,
    isCheatSession:false,
    modifiers:new Map(),
    automation:new Map()
  };

  let monitorTimer=0;
  let uiFpsRaf=0;
  const uiFrameTimes=[];

  // Hard gate on openApp so regular users can never open Developer Mode or Overdrive without NIMO handshake
  const baseOpenApp=ArcadeOS.openApp;
  ArcadeOS.openApp=function gatedOpenApp(id){
    if((id==='developer'||id==='overdrive')&&!state.authorized){
      showClassifiedToast('CLASSIFIED // NIMO HANDSHAKE REQUIRED');
      return;
    }
    return baseOpenApp.call(ArcadeOS,id);
  };

  const api={
    get authorized(){return state.authorized},
    get discovered(){return state.discovered},
    get enabled(){return state.enabled},
    get sessionCode(){return state.sessionCode},
    get gameSpeed(){return state.gameSpeed},
    get activeGameId(){return state.activeGameId},
    get isCheatSession(){return state.isCheatSession},
    authorizeFromNimo,
    revokeAuthorization,
    openServiceAccess:()=>ArcadeOS.openApp('overdrive'),
    enable,
    restoreStandardMode,
    setSpeed,
    toggleModifier,
    hasModifier,
    getSpeedScale:()=>state.enabled?state.gameSpeed:1,
    shouldBlockScore:()=>state.isCheatSession,
    getModifiers:id=>[...(state.modifiers.get(id)||[])],
    markCheatSession,
    processNimoQuery
  };

  registerApp({
    id:'nimo',
    icon:'N',
    title:'NIMO SYSTEM INTELLIGENCE',
    name:'NIMO',
    description:'Local ArcadeOS assistant and hidden service handshake',
    render:renderNimo
  });
  registerApp({
    id:'overdrive',
    icon:'Ø',
    title:'NIMO DEVELOPER CORE',
    name:'Overdrive Core',
    description:'NIMO-exclusive developer telemetry, loop inspector and game override suite',
    render:renderOverdrive
  });

  bus.addEventListener('app:opened',e=>{
    const id=e.detail?.id;
    if(GAME_IDS.includes(id)){
      state.activeGameId=id;
      state.selectedGame=id;
      state.isCheatSession=state.enabled&&(state.gameSpeed!==1||(state.modifiers.get(id)?.size||0)>0);
      syncIndicator();
    }
    if(id==='overdrive')startTelemetryLoop();
  });

  bus.addEventListener('app:closed',e=>{
    const id=e.detail?.id;
    if(id===state.activeGameId){
      stopAutomation(state.activeGameId);
      state.activeGameId=null;
      syncIndicator();
    }
    if(id==='overdrive')stopTelemetryLoop();
  });

  bus.addEventListener('window:state',()=>{
    const win=document.querySelector('.os-window[data-app="overdrive"]');
    if(win&&!win.classList.contains('is-min')&&state.authorized)startTelemetryLoop();
    else stopTelemetryLoop();
  });

  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stopTelemetryLoop();
    else if(document.querySelector('.os-window[data-app="overdrive"]:not(.is-min)')&&state.authorized)startTelemetryLoop();
  });

  document.addEventListener('click',handleClick);
  document.addEventListener('submit',e=>{
    const f=e.target.closest('[data-nimo-form]');
    if(f){e.preventDefault();submitNimo(f);}
  });
  document.addEventListener('change',e=>{
    if(e.target.matches('[data-overdrive-speed]')){
      setSpeed(Number(e.target.value));
      refreshCore();
    }
    if(e.target.matches('[data-overdrive-target-game]')){
      state.selectedGame=e.target.value;
      refreshCore();
    }
    if(e.target.matches('[data-overdrive-fps-cap]')){
      const cap=e.target.value;
      storage.set('fpsCap',cap);
      ArcadeOS.loopGuard?.setFpsCap?.(cap);
      document.body.classList.toggle('perf-eco',cap==='30');
      bus.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'fpsCap',value:cap}}));
      updateLiveTelemetry();
    }
  });
  document.addEventListener('input',e=>{
    if(e.target.matches('[data-overdrive-score-input]')){
      state.testScore=Math.max(0,Math.min(999999,Number(e.target.value)||0));
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='n'){
      e.preventDefault();
      ArcadeOS.openApp('nimo');
    }
  });

  ArcadeOS.cheats=api;
  if(ArcadeOS.services)ArcadeOS.services.cheats=api;
  window.NIMO={processUserQuery:processNimoQuery};
  window.authorizeArcadeDeveloperMode=authorizeFromNimo;

  function renderNimo(){
    return`<div class="nimo-shell"><div class="nimo-head"><span>NIMO // LOCAL INTELLIGENCE</span><strong>Ask the machine.</strong><small>Try asking about Arcade secrets or the NIMO handshake.</small></div><div class="nimo-log" data-nimo-log><div class="nimo-message">I am NIMO. I can explain ArcadeOS, launch apps, and unlock classified engineering layers when given the proper handshake.</div></div><form class="nimo-input" data-nimo-form><input data-nimo-input autocomplete="off" placeholder="Ask NIMO something..."><button type="submit">TRANSMIT</button></form></div>`;
  }

  function renderOverdrive(){
    if(!state.authorized){
      return`<div class="locked-core"><span>CLASSIFIED SERVICE</span><strong>AUTHORIZATION REQUIRED</strong><p>Developer Mode and Overdrive Core are strictly gated behind the NIMO handshake. Ask NIMO about a deeper Arcade secret.</p><button type="button" data-open="nimo">OPEN NIMO</button></div>`;
    }
    const targetGame=state.activeGameId||state.selectedGame||'snake';
    const tabs=[
      ['overdrive','MODIFIERS & TRIGGERS'],
      ['loops','FPS & LOOP GUARD'],
      ['input','INPUT OWNERSHIP'],
      ['workspace','WORKSPACE JSON']
    ];
    return`
      <div class="overdrive-shell">
        <header>
          <div><small>PROJECT // MA-X01 · ${escapeHtml(state.sessionCode||'')}</small><h2>NIMO DEVELOPER CORE</h2></div>
          <div class="overdrive-header-actions">
            <span class="overdrive-auth-pill">NIMO AUTHORIZED</span>
            <button type="button" class="overdrive-lock-btn" data-overdrive-revoke title="Revoke NIMO Developer Mode">LOCK</button>
          </div>
        </header>
        <nav class="overdrive-tabs" aria-label="Developer Core Sections">
          ${tabs.map(([id,label])=>`<button type="button" data-overdrive-tab="${id}" class="${state.activeTab===id?'is-active':''}">${label}</button>`).join('')}
        </nav>
        <div class="overdrive-tab-panel" data-overdrive-panel>
          ${state.activeTab==='loops'?renderLoopsTab()
            :state.activeTab==='input'?renderInputTab()
            :state.activeTab==='workspace'?renderWorkspaceTab()
            :renderModifiersAndTriggersTab(targetGame)}
        </div>
      </div>`;
  }

  function renderModifiersAndTriggersTab(game){
    const mods=GAME_MODIFIERS[game]||[];
    const fairScores=storage.get('scores',{});
    const isolatedScores=readIsolatedScores();
    const sessionState=ArcadeOS.controls?.getSession?.(game)?.state||'closed';
    const prog=ArcadeOS.progression?.getState?.()||{xp:0,level:1,gamesPlayed:0,unlockedAchievements:[],illegalAchievements:[],auditLog:[]};

    return`
      <section class="overdrive-switch">
        <div>
          <small>CHEAT & MODIFIER SANDBOX</small>
          <strong>OVERDRIVE: ${state.enabled?'ON (SCORES ISOLATED)':'OFF (FAIR-PLAY)'}</strong>
        </div>
        <button type="button" data-overdrive-action="${state.enabled?'restore':'enable'}">${state.enabled?'RESTORE STANDARD MODE':'ENABLE OVERDRIVE'}</button>
      </section>

      <section class="overdrive-console overdrive-progression-box">
        <div class="overdrive-title">
          <span>PROGRESSION & UNLOCK OVERRIDE</span>
          <b>LVL ${prog.level} · ${prog.xp} XP ${prog.devOverrideUsed?'· ILLEGAL FLAG':''}</b>
        </div>
        <div class="overdrive-trigger-row">
          <button type="button" class="overdrive-btn-illegal" data-dev-unlock-max-level>UNLOCK MAX LEVEL (DEV OVERRIDE)</button>
          <button type="button" data-dev-reset-progression>RESET PROGRESSION</button>
          <button type="button" data-open="achievements">VIEW ACHIEVEMENTS ↗</button>
        </div>
        <div class="overdrive-score-audit">
          <div><span>ILLEGAL DEV ACHIEVEMENTS</span><strong>${prog.illegalAchievements?.length||0} / 8</strong></div>
          <div><span>GAMES PLAYED</span><strong>${prog.gamesPlayed||0} (${prog.playedGames?.length||0} DISTINCT)</strong></div>
        </div>
        ${prog.auditLog?.length?`<pre class="overdrive-audit-log">${escapeHtml(prog.auditLog.slice(0,5).map(e=>`${e.time.slice(11,19)} ${e.note}`).join('\n'))}</pre>`:''}
      </section>

      <section class="overdrive-console">
        <div class="overdrive-title">
          <span>GAME STATE & SCORE TEST TRIGGERS</span>
          <b data-live-game-state>${game.toUpperCase()} · ${sessionState.toUpperCase()}</b>
        </div>
        <label>
          TARGET GAME
          <select data-overdrive-target-game>
            ${GAME_IDS.map(id=>`<option value="${id}" ${id===game?'selected':''}>${id.toUpperCase()}</option>`).join('')}
          </select>
        </label>
        <div class="overdrive-trigger-row">
          <button type="button" data-dev-game-cmd="launch" data-game="${game}">OPEN / FOCUS</button>
          <button type="button" data-dev-game-cmd="start" data-game="${game}">START</button>
          <button type="button" data-dev-game-cmd="pause" data-game="${game}">PAUSE</button>
          <button type="button" data-dev-game-cmd="resume" data-game="${game}">RESUME</button>
          <button type="button" data-dev-game-cmd="restart" data-game="${game}">RESTART</button>
        </div>
        <div class="overdrive-score-tester">
          <input type="number" min="0" max="999999" value="${state.testScore}" data-overdrive-score-input aria-label="Test score value">
          <button type="button" data-dev-emit-score="${game}">EMIT GAME:SCORE</button>
          <button type="button" data-dev-preset-score="500" data-game="${game}">+500 TEST</button>
        </div>
        <div class="overdrive-score-audit">
          <div><span>FAIR-PLAY HIGH SCORE</span><strong data-fair-score>${Number(fairScores[game]||0)}</strong></div>
          <div><span>ISOLATED DEV SCORE</span><strong data-dev-score>${isolatedScores[game]??'—'}</strong></div>
        </div>
      </section>

      ${state.enabled?`
        <section class="overdrive-console">
          <div class="overdrive-title"><span>ACTIVE OVERDRIVE MODIFIERS</span><b>${game.toUpperCase()}</b></div>
          <label>
            SIMULATION SPEED
            <select data-overdrive-speed>
              ${[.5,.75,1,1.25,1.5,2].map(v=>`<option value="${v}" ${v===state.gameSpeed?'selected':''}>${v}x</option>`).join('')}
            </select>
          </label>
          <div class="overdrive-grid">
            ${mods.map(label=>{
              const id=norm(label);
              return`<button type="button" data-overdrive-modifier="${id}" class="${hasModifier(game,id)?'active':''}">${label}</button>`;
            }).join('')}
          </div>
        </section>
      `:'<p class="overdrive-lore">Enable Overdrive above to unlock speed scaling and per-game modifiers. Modified runs are isolated in sessionStorage so fair-play leaderboards remain clean.</p>'}
    `;
  }

  function renderLoopsTab(){
    const stats=collectLoopTelemetry();
    const cap=ArcadeOS.loopGuard?.getFpsCap?.()||storage.get('fpsCap','60');
    return`
      <section class="overdrive-console">
        <div class="overdrive-title"><span>GAME-LOOP-GUARD TELEMETRY</span><b data-loop-status>${stats.guardStatus}</b></div>
        <div class="overdrive-metrics">
          <article><span>LIVE FPS</span><strong data-loop-fps>${stats.fps}</strong></article>
          <article><span>ACTIVE rAF</span><strong data-loop-raf>${stats.animationFrames}</strong></article>
          <article><span>ACTIVE TIMERS</span><strong data-loop-timers>${stats.timeouts}</strong></article>
          <article><span>PARKED TASKS</span><strong data-loop-parked>${stats.parked}</strong></article>
        </div>
        <div class="overdrive-fps-bar"><i data-loop-fps-bar style="width:${Math.min(100,Math.round((stats.fps/60)*100))}%"></i></div>
        <label>
          ACTIVE FPS CAP
          <select data-overdrive-fps-cap>
            <option value="60" ${cap==='60'?'selected':''}>60 FPS · Standard</option>
            <option value="30" ${cap==='30'?'selected':''}>30 FPS · Eco Cap</option>
            <option value="uncapped" ${cap==='uncapped'?'selected':''}>Uncapped · Native</option>
          </select>
        </label>
        <div class="overdrive-kv">
          <div><span>LOOP OWNER WINDOW</span><b data-loop-owner>${escapeHtml(stats.activeOwner||'NONE')}</b></div>
          <div><span>DOCUMENT VISIBILITY</span><b data-loop-vis>${document.hidden?'HIDDEN (SUSPENDED)':'VISIBLE'}</b></div>
        </div>
        <div class="overdrive-trigger-row">
          <button type="button" data-loop-action="wake">WAKE PARKED LOOPS</button>
          <button type="button" data-loop-action="cancel">CANCEL OWNER LOOPS</button>
          <button type="button" data-open="developer">SYSTEM INSPECTOR ↗</button>
        </div>
      </section>`;
  }

  function renderInputTab(){
    const snap=ArcadeOS.inputGuard?.getInspectorSnapshot?.()||{
      focusedWindow:null,activeGameOwner:null,editableLock:false,guardedListeners:0,lastDispatchedKey:null,windows:[]
    };
    return`
      <section class="overdrive-console">
        <div class="overdrive-title"><span>INPUT-OWNERSHIP-GUARD INSPECTOR</span><b>v${ArcadeOS.inputGuard?.version||1}</b></div>
        <div class="overdrive-metrics">
          <article><span>FOCUSED APP</span><strong data-input-focused>${escapeHtml((snap.focusedWindow||'NONE').toUpperCase())}</strong></article>
          <article><span>GAME OWNER</span><strong data-input-owner>${escapeHtml((snap.activeGameOwner||'NONE').toUpperCase())}</strong></article>
          <article><span>LISTENERS</span><strong data-input-count>${snap.guardedListeners}</strong></article>
          <article><span>TEXT LOCK</span><strong data-input-lock>${snap.editableLock?'LOCKED':'CLEAR'}</strong></article>
        </div>
        <div class="overdrive-kv">
          <div><span>LAST GUARDED KEY</span><b data-input-lastkey>${snap.lastDispatchedKey?`${escapeHtml(snap.lastDispatchedKey.key)} → ${escapeHtml(snap.lastDispatchedKey.app||'')}`:'NONE'}</b></div>
        </div>
        <div class="overdrive-table-wrap" data-input-windows-table>${renderInputWindowsTable(snap.windows)}</div>
      </section>`;
  }

  function renderInputWindowsTable(windows=[]){
    if(!windows.length)return'<p class="overdrive-lore">No open OS windows.</p>';
    return`<table class="overdrive-table"><thead><tr><th>WINDOW</th><th>Z</th><th>STATE</th><th>INPUT</th></tr></thead><tbody>${windows.map(w=>`<tr><td>${escapeHtml(w.app)}</td><td>${w.zIndex}</td><td>${w.minimized?'MIN':w.paused?'PAUSED':'ACTIVE'}</td><td><span class="overdrive-badge ${w.inputAllowed?'is-ok':'is-blocked'}">${w.inputAllowed?'OWNED':'BLOCKED'}</span></td></tr>`).join('')}</tbody></table>`;
  }

  function renderWorkspaceTab(){
    const live=ArcadeOS.workspaceSession?.getSnapshot?.()||{version:1,windows:[]};
    const stored=storage.get('workspace-session',null);
    return`
      <section class="overdrive-console">
        <div class="overdrive-title">
          <span>WORKSPACE SESSION JSON INSPECTOR</span>
          <b>${live.windows?.length||0} / 10 WINDOWS</b>
        </div>
        <div class="overdrive-trigger-row">
          <button type="button" data-ws-action="refresh">REFRESH</button>
          <button type="button" data-ws-action="persist">PERSIST NOW</button>
          <button type="button" data-ws-action="restore">RESTORE SAVED</button>
          <button type="button" data-ws-action="copy">COPY JSON</button>
          <button type="button" data-ws-action="clear">CLEAR SESSION</button>
        </div>
        <pre class="overdrive-json" data-ws-json>${escapeHtml(JSON.stringify({liveSnapshot:live,persistedStorage:stored},null,2))}</pre>
      </section>`;
  }

  function collectLoopTelemetry(){
    const raw=ArcadeOS.loopGuard?.stats?.()||{animationFrames:0,timeouts:0,parkedFrames:0,parkedTimeouts:0,fps:0,activeOwner:null};
    const now=performance.now();
    while(uiFrameTimes.length&&uiFrameTimes[0]<now-1000)uiFrameTimes.shift();
    const activeWin=ArcadeOS.loopGuard?.activeWindow?.();
    const paused=activeWin?ArcadeOS.loopGuard.isPaused(activeWin):true;
    const fps=raw.fps>0?raw.fps:uiFrameTimes.length;
    const parked=(raw.parkedFrames||0)+(raw.parkedTimeouts||0);
    const guardStatus=!activeWin?'IDLE (0 GAME LOOPS)':paused?'SUSPENDED (0% CPU)':'RUNNING';
    return{
      fps,
      animationFrames:raw.animationFrames||0,
      timeouts:raw.timeouts||0,
      parked,
      activeOwner:raw.activeOwner,
      guardStatus
    };
  }

  function startTelemetryLoop(){
    stopTelemetryLoop();
    const sampleUiFrame=()=>{
      const win=document.querySelector('.os-window[data-app="overdrive"]');
      if(!win||win.classList.contains('is-min')||document.hidden||!state.authorized)return;
      uiFrameTimes.push(performance.now());
      uiFpsRaf=window.requestAnimationFrame(sampleUiFrame);
    };
    uiFpsRaf=window.requestAnimationFrame(sampleUiFrame);
    monitorTimer=window.setInterval(updateLiveTelemetry,250);
  }

  function stopTelemetryLoop(){
    if(monitorTimer){window.clearInterval(monitorTimer);monitorTimer=0;}
    if(uiFpsRaf){window.cancelAnimationFrame(uiFpsRaf);uiFpsRaf=0;}
    uiFrameTimes.length=0;
  }

  function updateLiveTelemetry(){
    const host=document.querySelector('.os-window[data-app="overdrive"] .window-content');
    if(!host||!state.authorized)return;

    if(state.activeTab==='loops'){
      const stats=collectLoopTelemetry();
      setText(host,'[data-loop-status]',stats.guardStatus);
      setText(host,'[data-loop-fps]',String(stats.fps));
      setText(host,'[data-loop-raf]',String(stats.animationFrames));
      setText(host,'[data-loop-timers]',String(stats.timeouts));
      setText(host,'[data-loop-parked]',String(stats.parked));
      setText(host,'[data-loop-owner]',stats.activeOwner||'NONE');
      setText(host,'[data-loop-vis]',document.hidden?'HIDDEN (SUSPENDED)':'VISIBLE');
      const bar=host.querySelector('[data-loop-fps-bar]');
      if(bar)bar.style.width=`${Math.min(100,Math.round((stats.fps/60)*100))}%`;
    }else if(state.activeTab==='input'){
      const snap=ArcadeOS.inputGuard?.getInspectorSnapshot?.();
      if(!snap)return;
      setText(host,'[data-input-focused]',(snap.focusedWindow||'NONE').toUpperCase());
      setText(host,'[data-input-owner]',(snap.activeGameOwner||'NONE').toUpperCase());
      setText(host,'[data-input-count]',String(snap.guardedListeners));
      setText(host,'[data-input-lock]',snap.editableLock?'LOCKED':'CLEAR');
      setText(host,'[data-input-lastkey]',snap.lastDispatchedKey?`${snap.lastDispatchedKey.key} → ${snap.lastDispatchedKey.app||''}`:'NONE');
      const tableWrap=host.querySelector('[data-input-windows-table]');
      if(tableWrap)tableWrap.innerHTML=renderInputWindowsTable(snap.windows);
    }else if(state.activeTab==='overdrive'){
      const game=state.activeGameId||state.selectedGame||'snake';
      const sessionState=ArcadeOS.controls?.getSession?.(game)?.state||'closed';
      setText(host,'[data-live-game-state]',`${game.toUpperCase()} · ${sessionState.toUpperCase()}`);
    }
  }

  function setText(root,selector,text){
    const el=root.querySelector(selector);
    if(el&&el.textContent!==text)el.textContent=text;
  }

  function readIsolatedScores(){
    const out={};
    try{
      const bulk=JSON.parse(sessionStorage.getItem('arcadeos:developer:scores')||'{}');
      Object.assign(out,bulk);
      GAME_IDS.forEach(id=>{
        const single=sessionStorage.getItem(`arcadeos:developer-score:${id}`);
        if(single!==null)out[id]=JSON.parse(single);
      });
    }catch{}
    return out;
  }

  function handleClick(e){
    const form=e.target.closest('[data-nimo-form]');
    if(form&&e.target.matches('button')){e.preventDefault();submitNimo(form);return;}

    const tabBtn=e.target.closest('[data-overdrive-tab]');
    if(tabBtn){
      state.activeTab=tabBtn.dataset.overdriveTab;
      refreshCore();
      return;
    }

    if(e.target.closest('[data-overdrive-revoke]')){
      revokeAuthorization();
      showClassifiedToast('NIMO DEVELOPER ACCESS LOCKED');
      return;
    }

    const action=e.target.closest('[data-overdrive-action]');
    if(action){
      action.dataset.overdriveAction==='enable'?enable():restoreStandardMode();
      refreshCore();
      return;
    }

    const mod=e.target.closest('[data-overdrive-modifier]');
    if(mod){
      const targetGame=state.activeGameId||state.selectedGame||'snake';
      toggleModifier(targetGame,mod.dataset.overdriveModifier);
      refreshCore();
      return;
    }

    const gameCmd=e.target.closest('[data-dev-game-cmd]');
    if(gameCmd&&state.authorized){
      const cmd=gameCmd.dataset.devGameCmd;
      const g=gameCmd.dataset.game||state.selectedGame||'snake';
      state.selectedGame=g;
      if(cmd==='launch')ArcadeOS.openApp(g);
      else if(cmd==='start'){ArcadeOS.openApp(g);window.setTimeout(()=>ArcadeOS.controls?.start?.(g),25);}
      else if(cmd==='pause')ArcadeOS.controls?.pause?.(g);
      else if(cmd==='resume')ArcadeOS.controls?.resume?.(g);
      else if(cmd==='restart'){ArcadeOS.openApp(g);window.setTimeout(()=>ArcadeOS.controls?.restart?.(g),25);}
      window.setTimeout(refreshCore,40);
      return;
    }

    const emitScoreBtn=e.target.closest('[data-dev-emit-score]');
    if(emitScoreBtn&&state.authorized){
      const g=emitScoreBtn.dataset.devEmitScore;
      bus.dispatchEvent(new CustomEvent('game:score',{detail:{id:g,score:state.testScore,devInjected:true}}));
      showClassifiedToast(`DEV SCORE ${state.testScore} → ${g.toUpperCase()} (TAMPERED)`);
      refreshCore();
      return;
    }

    const presetScoreBtn=e.target.closest('[data-dev-preset-score]');
    if(presetScoreBtn&&state.authorized){
      const g=presetScoreBtn.dataset.game||state.selectedGame||'snake';
      const bonus=Number(presetScoreBtn.dataset.devPresetScore)||500;
      state.testScore+=bonus;
      bus.dispatchEvent(new CustomEvent('game:score',{detail:{id:g,score:state.testScore,devInjected:true}}));
      showClassifiedToast(`DEV SCORE ${state.testScore} → ${g.toUpperCase()} (TAMPERED)`);
      refreshCore();
      return;
    }

    if(e.target.closest('[data-dev-unlock-max-level]')&&state.authorized){
      ArcadeOS.progression?.unlockMaxLevelDevOverride?.();
      refreshCore();
      return;
    }

    if(e.target.closest('[data-dev-reset-progression]')&&state.authorized){
      ArcadeOS.progression?.reset?.();
      showClassifiedToast('PROGRESSION RESET TO LVL 1');
      refreshCore();
      return;
    }

    const loopBtn=e.target.closest('[data-loop-action]');
    if(loopBtn&&state.authorized){
      if(loopBtn.dataset.loopAction==='wake')ArcadeOS.loopGuard?.wake?.();
      if(loopBtn.dataset.loopAction==='cancel'){
        const activeWin=ArcadeOS.loopGuard?.activeWindow?.();
        if(activeWin)ArcadeOS.loopGuard.cancelOwner(activeWin);
      }
      updateLiveTelemetry();
      return;
    }

    const wsBtn=e.target.closest('[data-ws-action]');
    if(wsBtn&&state.authorized){
      const act=wsBtn.dataset.wsAction;
      if(act==='persist'){
        const snap=ArcadeOS.workspaceSession?.getSnapshot?.();
        if(snap)storage.set('workspace-session',snap);
        showClassifiedToast('WORKSPACE SNAPSHOT PERSISTED');
      }else if(act==='restore'){
        ArcadeOS.workspaceSession?.restore?.();
        showClassifiedToast('WORKSPACE SESSION RESTORED');
      }else if(act==='clear'){
        ArcadeOS.workspaceSession?.clear?.();
        showClassifiedToast('WORKSPACE SESSION CLEARED');
      }else if(act==='copy'){
        const snap=ArcadeOS.workspaceSession?.getSnapshot?.();
        navigator.clipboard?.writeText?.(JSON.stringify(snap,null,2)).catch(()=>{});
        showClassifiedToast('WORKSPACE JSON COPIED');
      }
      window.setTimeout(refreshCore,30);
    }
  }

  function submitNimo(f){
    const i=f.querySelector('[data-nimo-input]');
    const l=f.closest('.nimo-shell').querySelector('[data-nimo-log]');
    const raw=i.value.trim();
    if(!raw)return;
    l.insertAdjacentHTML('beforeend',`<div class="nimo-message user">${escapeHtml(raw)}</div>`);
    const r=processNimoQuery(raw);
    l.insertAdjacentHTML('beforeend',`<div class="nimo-message">${escapeHtml(r.text)}</div>${r.action?`<button type="button" class="nimo-action" data-open="${r.action}">${r.label}</button>`:''}`);
    i.value='';
    l.scrollTop=l.scrollHeight;
  }

  function processNimoQuery(raw){
    const t=String(raw).toLowerCase();
    if(/deeper arcade secret|show deeper|authorize service|override|nimo handshake|unlock dev|ma-x01/.test(t)){
      const a=authorizeFromNimo();
      return{
        text:`${a.text} Session code: ${a.code}. Developer Mode & Overdrive telemetry are now unlocked.`,
        action:'overdrive',
        label:'OPEN NIMO DEV CORE'
      };
    }
    if(/lock|revoke|standard/.test(t)&&state.authorized){
      revokeAuthorization();
      return{text:'NIMO Developer clearance revoked. ArcadeOS returned to standard user mode.'};
    }
    if(/secret|easter egg|hidden|cabinet/.test(t)){
      return{text:'The cabinet has a NIMO-gated engineering layer hidden from standard menus. Ask me to initiate the NIMO handshake or show the deeper Arcade secret.'};
    }
    if(/developer|cheat|overdrive|fps|inspector/.test(t)){
      return{
        text:state.authorized
          ?'NIMO authorization is active for this session. Open the Developer Core for live FPS, loop guard, input ownership and workspace inspectors.'
          :'Developer Mode is strictly gated behind NIMO. Ask me to initiate the NIMO handshake or show the deeper Arcade secret.',
        action:state.authorized?'overdrive':null,
        label:'OPEN DEV CORE'
      };
    }
    if(/games|apps/.test(t)){
      return{text:`ArcadeOS currently has ${ArcadeOS.registry.size} registered applications.`,action:'library',label:'OPEN LIBRARY'};
    }
    return{text:'I can help with apps, games, settings, diagnostics, or initiate the NIMO handshake for classified developer tools.'};
  }

  function authorizeFromNimo(){
    if(!state.sessionCode){
      const v=new Uint16Array(2);
      crypto.getRandomValues(v);
      state.sessionCode=`NIMO://OVERRIDE-${v[0].toString(36).toUpperCase()}${v[1].toString(36).toUpperCase()}`;
    }
    state.authorized=true;
    state.discovered=true;
    storage.set('overdriveDiscovered',true);
    document.body.classList.add('nimo-service-authorized');
    ArcadeOS.audio?.play('confirm');
    bus.dispatchEvent(new CustomEvent('nimo:override-authorized',{detail:{code:state.sessionCode}}));
    refreshCore();
    return{code:state.sessionCode,text:'NIMO handshake verified. Classified Developer Core unlocked.'};
  }

  function revokeAuthorization(){
    restoreStandardMode();
    state.authorized=false;
    state.sessionCode=null;
    stopTelemetryLoop();
    document.body.classList.remove('nimo-service-authorized');
    ['overdrive','developer'].forEach(id=>{
      const win=document.querySelector(`.os-window[data-app="${id}"]`);
      if(win)win.querySelector('[data-close]')?.click();
    });
    bus.dispatchEvent(new CustomEvent('nimo:override-revoked'));
  }

  function enable(){
    if(!state.authorized)return false;
    state.enabled=true;
    document.body.classList.add('arcade-overdrive');
    markCheatSession();
    ArcadeOS.audio?.play('launch');
    bus.dispatchEvent(new CustomEvent('overdrive:enabled'));
    return true;
  }

  function restoreStandardMode(){
    state.enabled=false;
    state.gameSpeed=1;
    state.modifiers.clear();
    state.isCheatSession=false;
    state.automation.forEach((_,id)=>stopAutomation(id));
    document.body.classList.remove('arcade-overdrive');
    document.getElementById('arcade-cheat-indicator')?.remove();
    bus.dispatchEvent(new CustomEvent('overdrive:disabled'));
  }

  function setSpeed(v){
    state.gameSpeed=Math.max(.5,Math.min(2,Number(v)||1));
    if(state.gameSpeed!==1)markCheatSession();
    bus.dispatchEvent(new CustomEvent('cheat:speed',{detail:{value:state.gameSpeed}}));
  }

  function toggleModifier(gameId,modifier){
    if(!state.enabled||!gameId)return;
    if(!state.modifiers.has(gameId))state.modifiers.set(gameId,new Set());
    const set=state.modifiers.get(gameId);
    set.has(modifier)?set.delete(modifier):set.add(modifier);
    markCheatSession();
    applyModifier(gameId,modifier,set.has(modifier));
  }

  function hasModifier(gameId,modifier){
    return!!state.modifiers.get(gameId)?.has(modifier);
  }

  function markCheatSession(){
    state.isCheatSession=true;
    syncIndicator();
  }

  function applyModifier(gameId,modifier,active){
    if(modifier==='rapid_fire'){active?startAutoFire(gameId):stopAutomation(gameId);}
    const immediate=['spawn_food','multiball','infinite_lives','next_piece_debug','clear_board','next_wave','asteroid_spawn','power_pellet_frenzy','stage_skip'];
    if(active&&immediate.includes(modifier))bus.dispatchEvent(new CustomEvent('cheat:command',{detail:{gameId,modifier}}));
    bus.dispatchEvent(new CustomEvent('cheat:modifier',{detail:{gameId,modifier,active}}));
  }

  function startAutoFire(gameId){
    stopAutomation(gameId);
    const timer=window.setInterval(()=>{
      const running=ArcadeOS.controls?.getSession?.(gameId)?.state==='running';
      const focused=ArcadeOS.inputGuard?.getActiveGame?.()===gameId;
      if(state.enabled&&running&&focused)ArcadeOS.controls?.emitKey(' ');
    },125);
    state.automation.set(gameId,timer);
  }

  function stopAutomation(gameId){
    const timer=state.automation.get(gameId);
    if(timer)window.clearInterval(timer);
    state.automation.delete(gameId);
  }

  function syncIndicator(){
    let n=document.getElementById('arcade-cheat-indicator');
    if(!state.enabled||!state.isCheatSession){n?.remove();return;}
    if(!n){
      n=document.createElement('div');
      n.id='arcade-cheat-indicator';
      n.className='arcade-cheat-indicator';
      document.body.appendChild(n);
    }
    n.textContent='DEV MODIFIED // SCORE ISOLATED';
  }

  function refreshCore(){
    const w=document.querySelector('.os-window[data-app="overdrive"] .window-content');
    if(w){
      w.innerHTML=renderOverdrive();
      if(state.authorized)startTelemetryLoop();
    }
  }
}

function showClassifiedToast(message){
  if(window.ArcadeOS?.toast){
    window.ArcadeOS.toast(message,{duration:3500});
    return;
  }
  const setNative=window.ArcadeLoopGuard?.setNativeTimeout||window.setTimeout;
  const clearNative=window.ArcadeLoopGuard?.clearNativeTimeout||window.clearTimeout;
  let n=document.querySelector('.system-toast');
  if(!n){
    n=document.createElement('div');
    n.className='system-toast';
    n.style.cssText='position:fixed;right:18px;bottom:90px;z-index:999;padding:12px 15px;border:1px solid var(--line);border-radius:9px;background:rgba(5,10,24,.94);color:var(--cyan);font:700 .7rem JetBrains Mono;box-shadow:var(--shadow)';
    n.addEventListener('click',()=>{clearNative(n._timer);n.remove();});
    document.body.appendChild(n);
  }
  n.textContent=message;
  clearNative(n._timer);
  n._timer=setNative(()=>n.remove(),3500);
}

function escapeHtml(v){
  return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
}
