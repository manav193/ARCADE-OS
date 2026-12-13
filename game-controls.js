const GAME_IDS=['snake','breakout','pong','blockdrop','voidinvaders','vectordrift','pacman'];
const GAME_META={
  pacman:{title:'MAZE CHOMP',controls:'Swipe or use D-pad / WASD / Arrows'},
  snake:{title:'NEON SNAKE',controls:'Swipe or use D-pad / WASD / Arrows'},
  breakout:{title:'NEON BREAKOUT',controls:'Hold Left / Right or drag on canvas'},
  pong:{title:'NEON PONG',controls:'Hold Up / Down or drag on canvas'},
  blockdrop:{title:'BLOCK // DROP',controls:'Move, rotate (▲) and hard-drop (ACTION)'},
  voidinvaders:{title:'VOID INVADERS',controls:'Move Left / Right and fire (ACTION)'},
  vectordrift:{title:'VECTOR DRIFT',controls:'Steer (◀ ▶), thrust (▲) and fire (ACTION)'}
};
const REPEAT_KEYS=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ']);

export function installGameControls(ArcadeOS){
  if(!ArcadeOS||ArcadeOS.controls)return;
  const {bus,storage}=ArcadeOS;
  const sessions=new Map();
  const heldTouches=new Map();
  let isProgrammaticRestart=false;

  const api={
    isGame:id=>GAME_IDS.includes(id),
    getSession:id=>sessions.get(id)||null,
    pause:id=>pauseGame(id),
    resume:id=>resumeGame(id),
    start:id=>startGame(id),
    restart:id=>restartGame(id),
    emitKey:key=>emitKey(key)
  };

  bus.addEventListener('app:opened',event=>{
    const id=event.detail?.id;if(!GAME_IDS.includes(id))return;
    setTimeout(()=>prepareGame(id),12);
  });
  bus.addEventListener('app:closed',event=>{
    const id=event.detail?.id;if(!GAME_IDS.includes(id))return;
    releaseAllTouches();
    sessions.delete(id);
    updateHud();
  });
  bus.addEventListener('game:score',event=>{
    const id=event.detail?.id;
    if(GAME_IDS.includes(id)){
      releaseAllTouches();
      const session=sessions.get(id);
      if(session){
        session.state='ended';
        session.win?.classList.add('is-paused');
      }
      updateOverlay(id,'ended',event.detail?.score);
      updateHud();
    }
  });
  bus.addEventListener('window:state',event=>{
    const focused=event.detail?.focusedApp||null;
    sessions.forEach(session=>{
      if(session.state!=='running')return;
      if(!session.win?.isConnected||session.win.classList.contains('is-min')||(focused&&focused!==session.id)){
        pauseGame(session.id);
      }
    });
  });
  bus.addEventListener('settings:changed',event=>{
    if(['sound','masterVolume','musicVolume','sfxEnabled','musicEnabled'].includes(event.detail?.key)){
      syncAudioHud(ArcadeOS);
    }
  });

  window.addEventListener('blur',()=>{
    releaseAllTouches();
    sessions.forEach(session=>{
      if(session.state==='running')pauseGame(session.id);
    });
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      releaseAllTouches();
      sessions.forEach(session=>{
        if(session.state==='running')pauseGame(session.id);
      });
    }
  });

  document.addEventListener('click',event=>{
    const start=event.target.closest('[data-game-start]');
    if(start){blurControl(start);startGame(start.dataset.gameStart);return;}
    const pause=event.target.closest('[data-game-pause]');
    if(pause){blurControl(pause);pauseGame(pause.dataset.gamePause);return;}
    const resume=event.target.closest('[data-game-resume]');
    if(resume){blurControl(resume);resumeGame(resume.dataset.gameResume);return;}
    const restart=event.target.closest('[data-game-control-restart]');
    if(restart){blurControl(restart);restartGame(restart.dataset.gameControlRestart);return;}

    const inlineRestart=event.target.closest('[data-restart-game],[data-exp-restart]');
    if(inlineRestart&&!isProgrammaticRestart){
      blurControl(inlineRestart);
      const id=inlineRestart.dataset.restartGame||inlineRestart.dataset.expRestart;
      const session=sessions.get(id);
      if(session){
        session.state='running';
        session.win.classList.remove('is-paused');
        hideOverlay(session.win);
        ArcadeOS.loopGuard?.wake?.();
        ArcadeOS.animations?.reset?.(id);
        ArcadeOS.animations?.resume?.(id);
        updateHud();
      }
      return;
    }

    if(event.target.closest('[data-audio-hud-toggle]'))document.querySelector('[data-audio-hud]')?.classList.toggle('is-open');
    if(event.target.closest('[data-audio-master-toggle]'))toggleMasterAudio();
  });

  document.addEventListener('pointerdown',event=>{
    const keyBtn=event.target.closest('[data-touch-key]');
    if(keyBtn){
      event.preventDefault();
      const win=keyBtn.closest('.os-window');
      const id=win?.dataset.app;
      const session=id?sessions.get(id):null;
      if(!session||session.state!=='running')return;
      startTouchHold(event.pointerId,keyBtn,keyBtn.dataset.touchKey,id);
      return;
    }
    const canvas=event.target.closest('canvas[data-game],canvas[data-exp-game]');
    if(canvas&&event.pointerType==='touch'){
      bindCanvasGesture(event,canvas,sessions);
    }
  });

  const endPointer=event=>{
    if(heldTouches.has(event.pointerId))stopTouchHold(event.pointerId);
  };
  window.addEventListener('pointerup',endPointer);
  window.addEventListener('pointercancel',endPointer);

  document.addEventListener('input',event=>{
    if(!event.target.matches('[data-global-volume]'))return;
    const pct=Math.max(0,Math.min(100,Number(event.target.value)||0));
    const musicGain=(pct/100)*0.4;
    storage.set('masterVolume',pct);
    storage.set('musicVolume',musicGain);
    ArcadeOS.music?.setVolume(musicGain);
    ArcadeOS.audio?.setVolume?.(pct/100);
    const label=document.querySelector('[data-global-volume-value]');
    if(label)label.textContent=`${pct}%`;
    const settingsSlider=document.querySelector('[data-setting-volume]');
    if(settingsSlider)settingsSlider.value=String(pct);
    const settingsLabel=document.querySelector('[data-setting-volume-value]');
    if(settingsLabel)settingsLabel.textContent=`${pct}%`;
  });

  document.addEventListener('keydown',event=>{
    const editable=event.target instanceof Element&&Boolean(event.target.closest('input,textarea,select,[contenteditable="true"]'));
    if(editable)return;

    if(event.key==='Escape'){
      if(document.body.classList.contains('rail-open-mobile'))return;
      const focusedId=ArcadeOS.windowState?.focusedApp||ArcadeOS.inputGuard?.getActiveWindow?.()?.dataset.app;
      const targetSession=(focusedId&&sessions.get(focusedId))||[...sessions.values()].find(item=>item.state==='running')||null;
      if(!targetSession)return;
      if(targetSession.state==='running'){
        event.preventDefault();
        pauseGame(targetSession.id);
      }else if(targetSession.state==='paused'){
        event.preventDefault();
        resumeGame(targetSession.id);
      }
      return;
    }

    if(event.key===' '&&event.target instanceof Element&&event.target.closest('.os-window button')){
      const win=event.target.closest('.os-window');
      const session=win?sessions.get(win.dataset.app):null;
      if(session?.state==='running'){
        event.preventDefault();
        event.target.blur?.();
      }
    }
  });

  document.addEventListener('keyup',event=>{
    if(event.key===' '&&event.target instanceof Element&&event.target.closest('.os-window button')){
      const win=event.target.closest('.os-window');
      const session=win?sessions.get(win.dataset.app):null;
      if(session?.state==='running')event.preventDefault();
    }
  });

  createAudioHud(ArcadeOS);
  ArcadeOS.controls=api;
  if(ArcadeOS.services)ArcadeOS.services.controls=api;

  function prepareGame(id){
    const win=document.querySelector(`.os-window[data-app="${id}"]`);if(!win)return;
    win.classList.add('is-paused');
    ArcadeOS.music?.stop(id);
    ArcadeOS.animations?.pause?.(id);
    const session={id,win,state:'ready',initialized:true};
    sessions.set(id,session);
    injectControls(win,id);
    updateOverlay(id,'ready');
    updateHud();
  }

  function startGame(id){
    const session=sessions.get(id);if(!session||!session.win?.isConnected)return;
    releaseAllTouches();
    session.state='running';
    session.win.classList.remove('is-paused');
    hideOverlay(session.win);
    triggerRestart(session.win,id);
    ArcadeOS.loopGuard?.wake?.();
    ArcadeOS.music?.play(id);
    ArcadeOS.animations?.reset?.(id);
    ArcadeOS.animations?.resume?.(id);
    if(!session.startXpAwarded){
      session.startXpAwarded=true;
      ArcadeOS.progression?.recordStart?.(id,session);
    }
    bus.dispatchEvent(new CustomEvent('game:start',{detail:{id}}));
    bus.dispatchEvent(new CustomEvent('game:started',{detail:{id}}));
    window.dispatchEvent(new CustomEvent('game:start',{detail:{id}}));
    updateHud();
  }

  function pauseGame(id){
    const session=sessions.get(id);if(!session||session.state!=='running')return;
    releaseAllTouches();
    session.state='paused';
    session.win.classList.add('is-paused');
    bus.dispatchEvent(new CustomEvent('game:paused',{detail:{id}}));
    ArcadeOS.music?.stop(id,true);
    ArcadeOS.animations?.pause?.(id);
    updateOverlay(id,'paused');
    updateHud();
  }

  function resumeGame(id){
    const session=sessions.get(id);if(!session||!session.win?.isConnected)return;
    if(session.state!=='paused')return startGame(id);
    releaseAllTouches();
    session.state='running';
    session.win.classList.remove('is-paused');
    hideOverlay(session.win);
    ArcadeOS.loopGuard?.wake?.();
    bus.dispatchEvent(new CustomEvent('game:resumed',{detail:{id}}));
    ArcadeOS.music?.play(id);
    ArcadeOS.animations?.resume?.(id);
    updateHud();
  }

  function restartGame(id){
    const session=sessions.get(id);if(!session||!session.win?.isConnected)return;
    releaseAllTouches();
    session.state='running';
    session.win.classList.remove('is-paused');
    hideOverlay(session.win);
    triggerRestart(session.win,id);
    ArcadeOS.loopGuard?.wake?.();
    ArcadeOS.music?.play(id);
    ArcadeOS.animations?.reset?.(id);
    ArcadeOS.animations?.resume?.(id);
    if(!session.startXpAwarded){
      session.startXpAwarded=true;
      ArcadeOS.progression?.recordStart?.(id,session);
      bus.dispatchEvent(new CustomEvent('game:start',{detail:{id}}));
    }
    bus.dispatchEvent(new CustomEvent('game:restarted',{detail:{id}}));
    updateHud();
  }

  function triggerRestart(win,id){
    const selector=`[data-restart-game="${id}"],[data-exp-restart="${id}"]`;
    const button=win.querySelector(selector);
    if(button){
      isProgrammaticRestart=true;
      try{button.click();}finally{isProgrammaticRestart=false;}
    }
  }

  function startTouchHold(pointerId,btn,key,gameId){
    stopTouchHold(pointerId);
    btn.classList.add('is-pressed');
    try{btn.setPointerCapture(pointerId);}catch{}
    dispatchKey('keydown',key);
    let repeatTimer=0;
    const discreteGame=gameId==='snake'||gameId==='blockdrop';
    if(discreteGame&&REPEAT_KEYS.has(key)&&key!==' '){
      repeatTimer=window.setInterval(()=>{
        const s=sessions.get(gameId);
        if(!s||s.state!=='running'){stopTouchHold(pointerId);return;}
        dispatchKey('keydown',key);
      },135);
    }
    heldTouches.set(pointerId,{btn,key,repeatTimer});
  }

  function stopTouchHold(pointerId){
    const entry=heldTouches.get(pointerId);
    if(!entry)return;
    if(entry.repeatTimer)window.clearInterval(entry.repeatTimer);
    entry.btn.classList.remove('is-pressed');
    dispatchKey('keyup',entry.key);
    heldTouches.delete(pointerId);
  }

  function releaseAllTouches(){
    for(const pointerId of [...heldTouches.keys()])stopTouchHold(pointerId);
  }
}

function bindCanvasGesture(startEvent,canvas,sessions){
  const win=canvas.closest('.os-window');
  const id=win?.dataset.app;
  const session=id?sessions.get(id):null;
  if(!session||session.state!=='running')return;

  const pid=startEvent.pointerId;
  let startX=startEvent.clientX;
  let startY=startEvent.clientY;
  let moved=false;

  const onMove=e=>{
    if(e.pointerId!==pid)return;
    const dx=e.clientX-startX;
    const dy=e.clientY-startY;
    const threshold=22;
    if(Math.abs(dx)<threshold&&Math.abs(dy)<threshold)return;
    e.preventDefault();
    moved=true;
    if(Math.abs(dx)>=Math.abs(dy)){
      emitKey(dx>0?'ArrowRight':'ArrowLeft');
    }else{
      emitKey(dy>0?'ArrowDown':'ArrowUp');
    }
    startX=e.clientX;
    startY=e.clientY;
  };
  const onEnd=e=>{
    if(e.pointerId!==pid)return;
    window.removeEventListener('pointermove',onMove);
    window.removeEventListener('pointerup',onEnd);
    window.removeEventListener('pointercancel',onEnd);
    if(!moved&&(id==='voidinvaders'||id==='vectordrift'||id==='blockdrop')){
      emitKey(id==='blockdrop'?'ArrowUp':' ');
    }
  };
  window.addEventListener('pointermove',onMove,{passive:false});
  window.addEventListener('pointerup',onEnd);
  window.addEventListener('pointercancel',onEnd);
}

function blurControl(el){
  if(el&&typeof el.blur==='function')el.blur();
}

function injectControls(win,id){
  const host=win.querySelector('.window-content');if(!host||host.querySelector('[data-game-control-layer]'))return;
  const layer=document.createElement('div');layer.className='game-control-layer';layer.dataset.gameControlLayer=id;
  layer.innerHTML=`<button type="button" class="game-pause-button" data-game-pause="${id}" aria-label="Pause game" title="Pause (Esc)">Ⅱ</button><div class="game-start-overlay" data-game-overlay="${id}"></div><div class="mobile-controls" aria-label="Touch controls"><div class="touch-dpad"><button type="button" data-touch-key="ArrowUp" aria-label="Up">▲</button><button type="button" data-touch-key="ArrowLeft" aria-label="Left">◀</button><button type="button" data-touch-key="ArrowDown" aria-label="Down">▼</button><button type="button" data-touch-key="ArrowRight" aria-label="Right">▶</button></div><button type="button" class="touch-action" data-touch-key=" " aria-label="Action">ACTION</button></div>`;
  host.appendChild(layer);
}

function updateOverlay(id,state,score=null){
  const win=document.querySelector(`.os-window[data-app="${id}"]`);const overlay=win?.querySelector(`[data-game-overlay="${id}"]`);if(!overlay)return;
  const meta=GAME_META[id]||{title:id.toUpperCase(),controls:'Use keyboard or touch controls'};
  overlay.classList.add('is-visible');
  if(state==='ready'){
    overlay.innerHTML=`<span>ARCADEOS GAME SESSION</span><strong>${meta.title}</strong><small>${meta.controls}</small><button type="button" class="primary" data-game-start="${id}">START GAME</button>`;
  }else if(state==='paused'){
    overlay.innerHTML=`<span>SESSION HALTED</span><strong>PAUSED</strong><small>Game state preserved. Press Esc or Resume to continue.</small><div><button type="button" class="primary" data-game-resume="${id}">RESUME ROUND</button><button type="button" data-game-control-restart="${id}">RESTART</button></div>`;
  }else if(state==='ended'){
    const scoreLine=score!==null&&score!==undefined?`FINAL SCORE: ${score} · `:'';
    overlay.innerHTML=`<span>SESSION COMPLETE</span><strong>GAME OVER</strong><small>${scoreLine}Run the game again and beat your record.</small><button type="button" class="primary" data-game-control-restart="${id}">PLAY AGAIN</button>`;
  }
}

function hideOverlay(win){win.querySelector('[data-game-overlay]')?.classList.remove('is-visible')}

function dispatchKey(type,key){
  window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true,cancelable:true}));
}

function emitKey(key){
  dispatchKey('keydown',key);
  window.setTimeout(()=>dispatchKey('keyup',key),45);
}

function resolveMasterPercent(storage){
  const stored=storage.get('masterVolume',null);
  if(typeof stored==='number'&&Number.isFinite(stored))return Math.max(0,Math.min(100,Math.round(stored)));
  const legacyMusic=storage.get('musicVolume',0.16);
  return Math.max(0,Math.min(100,Math.round((Number(legacyMusic)/0.4)*100)));
}

function createAudioHud(ArcadeOS){
  if(document.querySelector('[data-audio-hud]'))return;
  const volume=resolveMasterPercent(ArcadeOS.storage);
  const hud=document.createElement('aside');hud.className='audio-hud';hud.dataset.audioHud='';
  const anyAudio=Boolean(ArcadeOS.storage.get('sfxEnabled',ArcadeOS.storage.get('sound',true))||ArcadeOS.storage.get('musicEnabled',true));
  hud.innerHTML=`<button type="button" class="audio-hud__trigger" data-audio-hud-toggle aria-label="Open audio controls">♫</button><div class="audio-hud__panel"><div><strong>GLOBAL AUDIO</strong><span data-global-volume-value>${volume}%</span></div><input type="range" min="0" max="100" value="${volume}" data-global-volume><button type="button" data-audio-master-toggle>${anyAudio?'MUTE ALL':'ENABLE AUDIO'}</button><small data-game-session-status>NO ACTIVE GAME</small></div>`;
  document.body.appendChild(hud);
}

function syncAudioHud(ArcadeOS){
  const volume=resolveMasterPercent(ArcadeOS.storage);
  const slider=document.querySelector('[data-global-volume]');
  if(slider)slider.value=String(volume);
  const label=document.querySelector('[data-global-volume-value]');
  if(label)label.textContent=`${volume}%`;
  const anyAudio=Boolean(ArcadeOS.storage.get('sfxEnabled',ArcadeOS.storage.get('sound',true))||ArcadeOS.storage.get('musicEnabled',true));
  const button=document.querySelector('[data-audio-master-toggle]');
  if(button)button.textContent=anyAudio?'MUTE ALL':'ENABLE AUDIO';
}

function toggleMasterAudio(){
  const os=window.ArcadeOS;if(!os)return;
  const currentlyOn=Boolean(os.storage.get('sfxEnabled',os.storage.get('sound',true))||os.storage.get('musicEnabled',true));
  const next=!currentlyOn;
  os.storage.set('sound',next);
  os.storage.set('sfxEnabled',next);
  os.storage.set('musicEnabled',next);
  os.audio?.setEnabled(next);
  os.music?.setEnabled(next);
  if(!next)os.music?.stop();
  else os.audio?.play('confirm');
  os.bus?.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'sound',value:next}}));
  syncAudioHud(os);
}

function updateHud(){
  const os=window.ArcadeOS;const label=document.querySelector('[data-game-session-status]');if(!os||!label)return;
  const windows=[...document.querySelectorAll('.os-window')].filter(win=>GAME_IDS.includes(win.dataset.app));
  label.textContent=windows.length?`${windows.length} GAME SESSION${windows.length>1?'S':''} OPEN`:'NO ACTIVE GAME';
}
