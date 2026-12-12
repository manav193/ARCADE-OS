const GAME_IDS=['snake','breakout','pong','blockdrop','voidinvaders','vectordrift'];

export function installArcadeExpansion(ArcadeOS){
  if(!ArcadeOS||ArcadeOS.arcadeExpansionInstalled)return;
  const{registerApp,bus,storage,registry}=ArcadeOS;
  const audio=createSoundEngine(storage,ArcadeOS);

  registerApp({id:'blockdrop',icon:'▦',title:'BLOCK // DROP',name:'Block Drop',description:'Falling-block puzzle with local high scores',render:()=>gameShell('blockdrop','LINES','ARROWS / WASD · SPACE')});
  registerApp({id:'voidinvaders',icon:'⌁',title:'VOID INVADERS',name:'Void Invaders',description:'Defend the grid from a descending formation',render:()=>gameShell('voidinvaders','SCORE','ARROWS / A-D · SPACE')});
  registerApp({id:'vectordrift',icon:'△',title:'VECTOR DRIFT',name:'Vector Drift',description:'Survive an endless vector asteroid field',render:()=>gameShell('vectordrift','SCORE','ARROWS / WASD · SPACE')});
  registerApp({id:'stats',icon:'▥',title:'SYSTEM STATS',name:'Stats',description:'Application usage, game scores and runtime activity',render:()=>renderStats(storage,registry)});
  registerApp({id:'sound',icon:'♫',title:'SOUND ENGINE',name:'Sound Engine',description:'Audio preference, test tones and live sound status',render:()=>renderSoundPanel(storage,audio)});
  registerApp({id:'services',icon:'◇',title:'SERVICE ACCESS',name:'Service Access',description:'Developer-facing runtime service catalog',render:()=>renderServices(ArcadeOS,audio)});

  bus.addEventListener('app:opened',e=>{
    const id=e.detail?.id;
    recordUsage(storage,id);
    window.setTimeout(()=>{
      const w=document.querySelector(`.os-window[data-app="${id}"]`);
      if(!w)return;
      startExpansionGame(w,id,audio,bus);
    },0);
  });
  bus.addEventListener('app:closed',e=>{
    const id=e.detail?.id;
    if(['blockdrop','voidinvaders','vectordrift'].includes(id)){
      const w=document.querySelector(`.os-window[data-app="${id}"]`);
      if(w)window.ArcadeOS?.loopGuard?.cancelOwner?.(w);
    }
  });
  bus.addEventListener('game:score',e=>{
    saveScore(storage,e.detail);
    refreshStatsWindow(storage,registry);
  });

  document.addEventListener('click',e=>handleClick(e,ArcadeOS,audio));
  document.addEventListener('change',e=>{
    if(e.target.matches('[data-sound-enabled]')){
      const enabled=e.target.checked;
      storage.set('sfxEnabled',enabled);
      if(enabled)storage.set('sound',true);
      audio.setEnabled(enabled);
      if(enabled)audio.play('confirm');
      bus.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'sfxEnabled',value:enabled}}));
    }
  });

  ArcadeOS.audio=audio;
  ArcadeOS.services={
    ...(ArcadeOS.services||{}),
    registry,
    bus,
    storage,
    audio,
    getRuntimeSnapshot:()=>runtimeSnapshot(ArcadeOS),
    exportState:()=>exportState(storage)
  };
  ArcadeOS.arcadeExpansionInstalled=true;
}

function startExpansionGame(w,id,audio,bus){
  if(!w||!['blockdrop','voidinvaders','vectordrift'].includes(id))return;
  w._cleanup?.();
  window.ArcadeOS?.loopGuard?.cancelOwner?.(w);
  const runInit=()=>{
    if(id==='blockdrop')initBlockDrop(w,audio,bus);
    if(id==='voidinvaders')initVoidInvaders(w,audio,bus);
    if(id==='vectordrift')initVectorDrift(w,audio,bus);
  };
  const wrapInput=fn=>window.ArcadeOS?.inputGuard?.withOwner?window.ArcadeOS.inputGuard.withOwner(w,fn):fn();
  const wrapLoop=fn=>window.ArcadeOS?.loopGuard?.withOwner?window.ArcadeOS.loopGuard.withOwner(w,fn):fn();
  wrapLoop(()=>wrapInput(runInit));
}

function gameShell(id,label,controls){
  return`<div class="exp-game"><canvas width="480" height="480" data-exp-game="${id}"></canvas><div class="exp-game__meta"><span>${label} <b data-exp-score>0</b></span><span>${controls}</span><button type="button" class="primary" data-exp-restart="${id}">RESTART</button></div></div>`;
}

function handleClick(e,os,audio){
  const r=e.target.closest('[data-exp-restart]');
  if(r){
    const w=r.closest('.os-window'),id=r.dataset.expRestart;
    startExpansionGame(w,id,audio,os.bus);
  }
  if(e.target.closest('[data-sound-test]'))audio.play('confirm');
  if(e.target.closest('[data-sound-mute]')){
    os.storage.set('sfxEnabled',false);
    audio.setEnabled(false);
    os.bus.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'sfxEnabled',value:false}}));
  }
  if(e.target.closest('[data-refresh-stats]')){
    const host=e.target.closest('.window-content');
    if(host)host.innerHTML=renderStats(os.storage,os.registry);
  }
  if(e.target.closest('[data-export-state]'))downloadJSON('arcadeos-state.json',exportState(os.storage));
}

function refreshStatsWindow(storage,registry){
  const host=document.querySelector('.os-window[data-app="stats"] .window-content');
  if(host)host.innerHTML=renderStats(storage,registry);
}

const cheat=(id,m)=>window.ArcadeOS?.cheats?.enabled&&window.ArcadeOS.cheats.hasModifier(id,m);
const speed=()=>window.ArcadeOS?.cheats?.getSpeedScale?.()||1;

function renderStats(s,r){
  const u=s.get('usage',{});
  const sc=s.get('scores',{});
  const total=Object.values(u).reduce((a,b)=>a+Number(b||0),0);
  const scoredCount=Object.values(sc).filter(v=>Number(v)>0).length;
  return`<div class="stats-shell"><div class="metric-grid"><article><span>INSTALLED APPS</span><strong>${r.size}</strong></article><article><span>APP LAUNCHES</span><strong>${total}</strong></article><article><span>SESSIONS</span><strong>${s.get('sessions',1)}</strong></article><article><span>HIGH SCORES</span><strong>${scoredCount}</strong></article></div><div class="stats-columns"><section><div class="panel-heading"><strong>APP ACTIVITY</strong><button type="button" data-refresh-stats>REFRESH</button></div>${Object.entries(u).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([id,n])=>`<div class="stat-row"><span>${escapeHtml(id)}</span><i style="--value:${Math.min(100,n*12)}%"></i><b>${n}</b></div>`).join('')||'<p>No activity recorded yet.</p>'}</section><section><div class="panel-heading"><strong>GAME RECORDS</strong></div>${GAME_IDS.map(id=>`<div class="score-row"><span>${id.toUpperCase()}</span><b>${sc[id]||0}</b></div>`).join('')}</section></div></div>`;
}

function renderSoundPanel(s,a){
  const enabled=s.get('sfxEnabled',s.get('sound',true));
  return`<div class="sound-panel"><div class="system-panel__hero"><span>WEB AUDIO SERVICE</span><strong>Sound Engine</strong><small>Shared Web Audio chiptune oscillator synthesizer.</small></div><div class="settings-list"><div class="setting"><div><strong>Chiptune SFX</strong><small>Enable interface and arcade game tones</small></div><label class="switch"><input type="checkbox" data-sound-enabled ${enabled?'checked':''}><span></span></label></div><div class="setting"><div><strong>Audio context</strong><small>${a.supported?'Shared Web Audio context ready':'Unavailable'}</small></div><span class="service-state">${a.supported?'READY':'UNAVAILABLE'}</span></div><div class="setting"><div><strong>Test output</strong><small>Trigger synthesized chiptune confirmation chord</small></div><button type="button" data-sound-test>TEST SFX</button></div></div></div>`;
}

function renderServices(os,a){
  const nimoAuth=Boolean(os.cheats?.authorized);
  return`<div class="services-shell"><div class="system-panel__hero"><span>DEVELOPER INTERFACE</span><strong>Service Access</strong><small>Stable public runtime services.</small></div><div class="service-grid">${[['ArcadeOS.registry',os.registry.size+' apps'],['ArcadeOS.bus','ACTIVE'],['ArcadeOS.storage','READY'],['ArcadeOS.audio',a.supported?'READY':'UNAVAILABLE'],['ArcadeOS.loopGuard','ACTIVE'],['ArcadeOS.cheats',nimoAuth?(os.cheats?.enabled?'OVERDRIVE':'AUTHORIZED'):'NIMO GATED']].map(([n,st])=>`<article><span>${st}</span><strong>${n}</strong></article>`).join('')}</div><div class="developer-actions"><button type="button" data-export-state>EXPORT STATE</button>${nimoAuth?'<button type="button" data-open="overdrive">OPEN DEV CORE</button>':''}<button type="button" data-open="nimo">OPEN NIMO</button></div><pre class="runtime-block">${escapeHtml(JSON.stringify(runtimeSnapshot(os),null,2))}</pre></div>`;
}

function resolveMasterGain(storage){
  const stored=storage.get('masterVolume',null);
  if(typeof stored==='number'&&Number.isFinite(stored))return Math.max(0,Math.min(1,stored/100));
  const legacy=Number(storage.get('musicVolume',0.16));
  return Math.max(0,Math.min(1,legacy/0.4));
}

function createSoundEngine(storage,ArcadeOS){
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  const supported=Boolean(AudioContextClass);
  let enabledOverride=null;
  let volumeOverride=null;

  function getContext(){
    if(!supported)return null;
    if(typeof ArcadeOS?.getAudioContext==='function')return ArcadeOS.getAudioContext();
    if(!window.__arcadeSharedAudioCtx||window.__arcadeSharedAudioCtx.state==='closed'){
      window.__arcadeSharedAudioCtx=new AudioContextClass();
    }
    return window.__arcadeSharedAudioCtx;
  }

  function isSfxEnabled(){
    const sfxFlag=storage.get('sfxEnabled',null);
    if(typeof sfxFlag==='boolean')return sfxFlag;
    if(enabledOverride!==null)return enabledOverride;
    return Boolean(storage.get('sound',true));
  }

  function currentVolume(){
    const pct=storage.get('masterVolume',null);
    if(typeof pct==='number'&&Number.isFinite(pct))return Math.max(0,Math.min(1,pct/100));
    if(volumeOverride!==null)return volumeOverride;
    return resolveMasterGain(storage);
  }

  function scheduleTone(ctx,f=440,d=.08,t='square',g=.12,delay=0,endFreq=null){
    const vol=currentVolume();
    if(vol<=0.001)return;
    const peak=Math.max(0.0005,Math.min(0.32,g*vol));
    const start=ctx.currentTime+0.004+delay;
    const osc=ctx.createOscillator();
    const amp=ctx.createGain();
    osc.type=t;
    osc.frequency.setValueAtTime(f,start);
    if(endFreq&&endFreq>0){
      osc.frequency.exponentialRampToValueAtTime(endFreq,start+d);
    }
    amp.gain.setValueAtTime(0.0001,start);
    amp.gain.linearRampToValueAtTime(peak,start+0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001,start+d);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start+d+0.02);
  }

  const PATCHES={
    click:[[740,.032,'square',.075,0,920]],
    blip:[[680,.038,'square',.085,0,880]],
    select:[[523.25,.045,'square',.095,0],[783.99,.055,'triangle',.105,.038]],
    menu:[[523.25,.045,'square',.095,0],[783.99,.06,'triangle',.105,.04]],
    launch:[[329.63,.055,'square',.11,0],[493.88,.06,'square',.11,.048],[659.25,.09,'triangle',.13,.096]],
    confirm:[[523.25,.06,'square',.12,0],[659.25,.065,'square',.12,.055],[1046.5,.11,'triangle',.14,.11]],
    score:[[987.77,.055,'square',.135,0],[1318.51,.11,'square',.145,.05]],
    lineclear:[[523.25,.055,'square',.13,0],[659.25,.055,'square',.13,.05],[783.99,.06,'square',.135,.10],[1046.5,.13,'square',.15,.155]],
    hit:[[280,.05,'square',.125,0,125]],
    gameover:[[392,.085,'square',.13,0],[329.63,.085,'square',.13,.08],[261.63,.095,'sawtooth',.125,.16],[196,.18,'sawtooth',.13,.25]]
  };

  async function play(name='confirm',options={}){
    if(!supported)return false;
    if(!options.force&&!isSfxEnabled())return false;
    const vol=currentVolume();
    if(vol<=0.001)return false;
    const ctx=getContext();
    if(!ctx)return false;
    if(ctx.state==='suspended'){
      try{await ctx.resume();}catch{return false;}
    }
    const notes=PATCHES[name]||PATCHES.confirm;
    notes.forEach(args=>scheduleTone(ctx,...args));
    return true;
  }

  return{
    supported,
    get context(){return getContext()},
    get enabled(){return isSfxEnabled()},
    get volume(){return currentVolume()},
    setEnabled:v=>{enabledOverride=Boolean(v);},
    setVolume:v=>{volumeOverride=Math.max(0,Math.min(1,Number(v)||0));},
    unlock:async()=>{
      const ctx=getContext();
      if(ctx&&ctx.state==='suspended'){try{await ctx.resume();}catch{}}
      return ctx;
    },
    play
  };
}

function initBlockDrop(w,audio,bus){
  const c=w.querySelector('[data-exp-game="blockdrop"]');if(!c)return;
  const scoreNode=w.querySelector('[data-exp-score]');
  if(scoreNode)scoreNode.textContent='0';
  const x=c.getContext('2d'),cols=10,rows=20,size=24,ox=120;
  const shapes=[[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[1,0],[1,0],[1,1]],[[0,1],[0,1],[1,1]],[[1,1,0],[0,1,1]],[[0,1,1],[1,1,0]]];
  let board=Array.from({length:rows},()=>Array(cols).fill(0));
  let piece=create(),lines=0,run=true,last=performance.now(),raf=0;

  function create(force=null){
    const shape=(force==='I'?shapes[0]:shapes[Math.floor(Math.random()*shapes.length)]).map(row=>[...row]);
    return{shape,x:Math.floor((cols-shape[0].length)/2),y:0};
  }
  function collide(dx=0,dy=0,s=piece.shape){
    return s.some((r,y)=>r.some((v,z)=>v&&(piece.x+z+dx<0||piece.x+z+dx>=cols||piece.y+y+dy>=rows||board[piece.y+y+dy]?.[piece.x+z+dx])));
  }
  function merge(){
    piece.shape.forEach((r,y)=>r.forEach((v,z)=>{if(v&&piece.y+y>=0&&piece.y+y<rows)board[piece.y+y][piece.x+z]=1}));
    let cleared=0;
    for(let y=rows-1;y>=0;y--){
      if(board[y].every(Boolean)){
        board.splice(y,1);
        board.unshift(Array(cols).fill(0));
        lines++;
        cleared++;
        y++;
      }
    }
    if(cleared)audio.play('lineclear');else audio.play('blip');
    if(scoreNode)scoreNode.textContent=String(lines);
    piece=create();
    if(collide()){run=false;finish();}
  }
  function move(d){if(!collide(d)){piece.x+=d;audio.play('click');draw();}}
  function drop(){if(!collide(0,1))piece.y++;else merge();}
  function hardDrop(){
    while(!collide(0,1))piece.y++;
    merge();
    last=performance.now();
    draw();
  }
  function rotate(){
    const r=piece.shape[0].map((_,i)=>piece.shape.map(q=>q[i]).reverse());
    for(const kick of[0,-1,1,-2,2]){
      if(!collide(kick,0,r)){
        piece.x+=kick;
        piece.shape=r;
        audio.play('select');
        draw();
        return;
      }
    }
  }
  function ghostOffset(){
    let dy=0;
    while(!collide(0,dy+1))dy++;
    return dy;
  }

  const key=e=>{
    if(!run)return;
    const k=e.key;
    const low=k.toLowerCase();
    if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp',' '].includes(k)||['a','d','s','w'].includes(low))e.preventDefault();
    if(k==='ArrowLeft'||low==='a')move(-1);
    else if(k==='ArrowRight'||low==='d')move(1);
    else if(k==='ArrowDown'||low==='s'){drop();last=performance.now();draw();}
    else if(k==='ArrowUp'||low==='w')rotate();
    else if(k===' ')hardDrop();
  };
  window.addEventListener('keydown',key);

  const onResumed=()=>{last=performance.now()};
  bus.addEventListener('game:resumed',onResumed);

  const cmd=e=>{
    if(e.detail?.gameId!=='blockdrop')return;
    if(e.detail.modifier==='clear_board'){board=board.map(r=>r.map(()=>0));audio.play('lineclear');draw();}
    if(e.detail.modifier==='next_piece_debug'){piece=create('I');draw();}
  };
  bus.addEventListener('cheat:command',cmd);

  function frame(t){
    if(!run)return;
    const interval=(cheat('blockdrop','gravity_speed')?180:Math.max(190,520-lines*8))/speed();
    if(t-last>interval*4)last=t;
    if(t-last>interval){drop();last=t;}
    if(!run)return;
    draw();
    raf=requestAnimationFrame(frame);
  }
  function draw(){
    x.fillStyle='#02050c';x.fillRect(0,0,480,480);
    x.strokeStyle='rgba(103,232,249,.16)';
    x.strokeRect(ox-1,0,cols*size+2,rows*size);
    for(let y=0;y<rows;y++)for(let z=0;z<cols;z++)cell(z,y,board[y][z]?'#67e8f9':'rgba(103,232,249,.035)');
    const gy=ghostOffset();
    if(gy>0){
      piece.shape.forEach((r,y)=>r.forEach((v,z)=>v&&cell(piece.x+z,piece.y+y+gy,'rgba(167,139,250,.18)')));
    }
    piece.shape.forEach((r,y)=>r.forEach((v,z)=>v&&cell(piece.x+z,piece.y+y,'#a78bfa')));
  }
  function cell(a,b,col){x.fillStyle=col;x.fillRect(ox+a*size+1,b*size+1,size-2,size-2)}
  function finish(){
    draw();
    audio.play('gameover');
    bus.dispatchEvent(new CustomEvent('game:score',{detail:{id:'blockdrop',score:lines}}));
    notify(`GAME OVER // LINES ${lines}`);
  }
  draw();
  raf=requestAnimationFrame(frame);
  w._cleanup=()=>{
    run=false;
    cancelAnimationFrame(raf);
    window.ArcadeOS?.loopGuard?.cancelOwner?.(w);
    window.removeEventListener('keydown',key);
    bus.removeEventListener('game:resumed',onResumed);
    bus.removeEventListener('cheat:command',cmd);
  };
}

function initVoidInvaders(w,audio,bus){
  const c=w.querySelector('[data-exp-game="voidinvaders"]');if(!c)return;
  const scoreNode=w.querySelector('[data-exp-score]');
  if(scoreNode)scoreNode.textContent='0';
  const x=c.getContext('2d');
  let player=220,shots=[],enemyShots=[],score=0,run=true,dir=1,lastShot=0,raf=0,wave=1,enemies=spawn();
  const held={left:false,right:false,fire:false};

  function spawn(){
    return Array.from({length:30},(_,i)=>({x:55+i%6*68,y:52+Math.floor(i/6)*36,a:true}));
  }
  function fire(){
    if(!run)return;
    const spread=cheat('voidinvaders','spread_shot'),rapid=cheat('voidinvaders','rapid_fire'),now=performance.now();
    if(now-lastShot<(rapid?75:185))return;
    [-1,0,1].filter(v=>spread||v===0).forEach(v=>shots.push({x:player+19,y:418,vx:v*1.4}));
    lastShot=now;
    audio.play('hit');
  }

  const down=e=>{
    if(!run)return;
    const low=e.key.toLowerCase();
    if(e.key==='ArrowLeft'||low==='a'){e.preventDefault();held.left=true;if(!e.repeat)player=Math.max(8,player-8);}
    if(e.key==='ArrowRight'||low==='d'){e.preventDefault();held.right=true;if(!e.repeat)player=Math.min(430,player+8);}
    if(e.key===' '||e.key==='ArrowUp'||low==='w'){e.preventDefault();held.fire=true;fire();}
  };
  const up=e=>{
    const low=e.key.toLowerCase();
    if(e.key==='ArrowLeft'||low==='a')held.left=false;
    if(e.key==='ArrowRight'||low==='d')held.right=false;
    if(e.key===' '||e.key==='ArrowUp'||low==='w')held.fire=false;
  };
  const clearKeys=()=>{held.left=false;held.right=false;held.fire=false;};
  window.addEventListener('keydown',down);
  window.addEventListener('keyup',up);
  bus.addEventListener('game:paused',clearKeys);

  const cmd=e=>{
    if(e.detail?.gameId==='voidinvaders'&&e.detail.modifier==='next_wave'){
      wave++;enemies=spawn();enemyShots=[];audio.play('lineclear');
    }
  };
  bus.addEventListener('cheat:command',cmd);

  function frame(){
    if(!run)return;
    const sc=speed();
    if(held.left)player=Math.max(8,player-4.6*sc);
    if(held.right)player=Math.min(430,player+4.6*sc);
    if(held.fire)fire();

    let edge=false;
    const marchSpeed=(0.45+Math.min(0.6,(wave-1)*0.08))*sc;
    enemies.filter(e=>e.a).forEach(e=>{
      e.x+=dir*marchSpeed;
      if(e.x<12||e.x>440)edge=true;
    });
    if(edge){
      dir*=-1;
      enemies.forEach(e=>{e.x=Math.max(12,Math.min(440,e.x));e.y+=12;});
    }
    shots.forEach(s=>{s.y-=6.2*sc;s.x+=s.vx*sc;});
    enemyShots.forEach(s=>s.y+=3.6*sc);
    if(Math.random()<(.022+Math.min(.02,(wave-1)*.004))*sc){
      const live=enemies.filter(e=>e.a),e=live[Math.floor(Math.random()*live.length)];
      if(e)enemyShots.push({x:e.x+14,y:e.y+16});
    }
    for(const s of shots){
      for(const e of enemies){
        if(e.a&&s.y>0&&s.x>=e.x-4&&s.x<=e.x+32&&s.y>=e.y-4&&s.y<=e.y+20){
          e.a=false;s.y=-20;score+=10;audio.play('score');break;
        }
      }
    }
    shots=shots.filter(s=>s.y>-10);
    enemyShots=enemyShots.filter(s=>s.y<490);
    const hit=enemyShots.some(s=>s.y>416&&s.y<450&&Math.abs(s.x-(player+21))<22)||enemies.some(e=>e.a&&e.y>394);
    if(hit&&!cheat('voidinvaders','invincible')){
      run=false;
      draw();
      end(false);
      return;
    }
    if(enemies.every(e=>!e.a)){
      wave++;
      score+=50;
      enemies=spawn();
      enemyShots=[];
      audio.play('lineclear');
      notify(`WAVE ${wave} // FORMATION INBOUND`);
    }
    if(scoreNode)scoreNode.textContent=String(score);
    draw();
    raf=requestAnimationFrame(frame);
  }
  function end(win){
    audio.play(win?'confirm':'gameover');
    bus.dispatchEvent(new CustomEvent('game:score',{detail:{id:'voidinvaders',score}}));
    notify(`${win?'SECTOR CLEARED':'GAME OVER'} // SCORE ${score}`);
  }
  function draw(){
    x.fillStyle='#02050c';x.fillRect(0,0,480,480);
    x.fillStyle='rgba(103,232,249,.45)';
    x.font='700 11px JetBrains Mono, monospace';
    x.fillText(`WAVE ${wave}`,16,24);
    x.fillStyle='#67e8f9';x.fillRect(player,438,42,9);
    x.beginPath();x.moveTo(player+21,420);x.lineTo(player+6,438);x.lineTo(player+36,438);x.fill();
    enemies.forEach(e=>{if(e.a){x.fillStyle='#a78bfa';x.fillRect(e.x,e.y,28,16);}});
    x.fillStyle='#facc15';shots.forEach(s=>x.fillRect(s.x,s.y,3,11));
    x.fillStyle='#fb7185';enemyShots.forEach(s=>x.fillRect(s.x,s.y,3,9));
  }
  draw();
  raf=requestAnimationFrame(frame);
  w._cleanup=()=>{
    run=false;
    cancelAnimationFrame(raf);
    window.ArcadeOS?.loopGuard?.cancelOwner?.(w);
    window.removeEventListener('keydown',down);
    window.removeEventListener('keyup',up);
    bus.removeEventListener('game:paused',clearKeys);
    bus.removeEventListener('cheat:command',cmd);
  };
}

function initVectorDrift(w,audio,bus){
  const c=w.querySelector('[data-exp-game="vectordrift"]');if(!c)return;
  const scoreNode=w.querySelector('[data-exp-score]');
  if(scoreNode)scoreNode.textContent='0';
  const x=c.getContext('2d');
  let ship={x:240,y:240,a:-Math.PI/2,vx:0,vy:0,lastShot:0},keys={},shots=[],rocks=[],score=0,run=true,lastRock=performance.now(),raf=0;

  const down=e=>{
    if(!run)return;
    const k=e.key.toLowerCase();
    if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d',' '].includes(k))e.preventDefault();
    keys[k]=true;
  };
  const up=e=>{keys[e.key.toLowerCase()]=false;};
  const clearKeys=()=>{keys={};};
  const onResumed=()=>{lastRock=performance.now();};

  window.addEventListener('keydown',down);
  window.addEventListener('keyup',up);
  bus.addEventListener('game:paused',clearKeys);
  bus.addEventListener('game:resumed',onResumed);

  const cmd=e=>{
    if(e.detail?.gameId==='vectordrift'&&e.detail.modifier==='asteroid_spawn'){
      rocks.push(spawnRock(ship));
    }
  };
  bus.addEventListener('cheat:command',cmd);

  function spawnRock(target){
    for(let attempt=0;attempt<8;attempt++){
      const edge=Math.floor(Math.random()*4);
      const rx=edge===0?0:edge===1?480:Math.random()*480;
      const ry=edge===2?0:edge===3?480:Math.random()*480;
      if(Math.hypot(rx-target.x,ry-target.y)>105||attempt===7){
        return{x:rx,y:ry,vx:(Math.random()-.5)*2.8||0.9,vy:(Math.random()-.5)*2.8||0.9,r:12+Math.random()*18};
      }
    }
    return{x:0,y:0,vx:1.4,vy:1.2,r:16};
  }

  function fire(t){
    const triple=cheat('vectordrift','triple_shot'),angles=triple?[-.18,0,.18]:[0];
    angles.forEach(o=>shots.push({x:ship.x,y:ship.y,vx:Math.cos(ship.a+o)*6.4,vy:Math.sin(ship.a+o)*6.4,ttl:72}));
    ship.lastShot=t;
    audio.play('hit');
  }

  function frame(t){
    if(!run)return;
    const sc=speed(),boost=cheat('vectordrift','thrust_boost')?2:1;
    if(keys.arrowleft||keys.a)ship.a-=.065*sc;
    if(keys.arrowright||keys.d)ship.a+=.065*sc;
    if(keys.arrowup||keys.w){
      ship.vx=Math.max(-5.5,Math.min(5.5,ship.vx+Math.cos(ship.a)*.13*boost*sc));
      ship.vy=Math.max(-5.5,Math.min(5.5,ship.vy+Math.sin(ship.a)*.13*boost*sc));
    }
    if(keys.arrowdown||keys.s){
      ship.vx*=.94;
      ship.vy*=.94;
    }
    if((keys[' ']||keys.space)&&(!ship.lastShot||t-ship.lastShot>190/(cheat('vectordrift','rapid_fire')?2:1)))fire(t);

    ship.x=(ship.x+ship.vx*sc+480)%480;
    ship.y=(ship.y+ship.vy*sc+480)%480;
    ship.vx*=.992;ship.vy*=.992;

    if(t-lastRock>2800)lastRock=t;
    if(t-lastRock>720/sc&&rocks.length<18){
      rocks.push(spawnRock(ship));
      lastRock=t;
    }

    shots.forEach(s=>{s.x+=s.vx*sc;s.y+=s.vy*sc;s.ttl--;});
    rocks.forEach(r=>{r.x=(r.x+r.vx*sc+480)%480;r.y=(r.y+r.vy*sc+480)%480;});

    for(const s of shots){
      for(const r of rocks){
        if(!r.dead&&!s.dead&&Math.hypot(s.x-r.x,s.y-r.y)<r.r+2){
          r.dead=true;s.dead=true;score+=5;audio.play('score');
          break;
        }
      }
    }
    rocks=rocks.filter(r=>!r.dead);
    shots=shots.filter(s=>!s.dead&&s.ttl>0&&s.x>=0&&s.x<=480&&s.y>=0&&s.y<=480);

    if(rocks.some(r=>Math.hypot(ship.x-r.x,ship.y-r.y)<r.r+8)&&!cheat('vectordrift','invincible')){
      run=false;
      draw();
      audio.play('gameover');
      bus.dispatchEvent(new CustomEvent('game:score',{detail:{id:'vectordrift',score}}));
      notify(`DRIFT TERMINATED // SCORE ${score}`);
      return;
    }
    if(scoreNode)scoreNode.textContent=String(score);
    draw();
    raf=requestAnimationFrame(frame);
  }

  function draw(){
    x.fillStyle='#02050c';x.fillRect(0,0,480,480);
    x.strokeStyle='rgba(103,232,249,.11)';
    for(let i=1;i<12;i++){x.beginPath();x.arc(240,240,i*32,0,Math.PI*2);x.stroke();}
    x.save();x.translate(ship.x,ship.y);x.rotate(ship.a);
    x.strokeStyle='#67e8f9';x.lineWidth=1.6;
    x.beginPath();x.moveTo(15,0);x.lineTo(-10,-9);x.lineTo(-5,0);x.lineTo(-10,9);x.closePath();x.stroke();
    if(keys.arrowup||keys.w){
      x.strokeStyle='#fb7185';
      x.beginPath();x.moveTo(-6,-4);x.lineTo(-14,0);x.lineTo(-6,4);x.stroke();
    }
    x.restore();
    x.fillStyle='#facc15';shots.forEach(s=>x.fillRect(s.x-2,s.y-2,4,4));
    x.strokeStyle='#a78bfa';x.lineWidth=1.4;
    rocks.forEach(r=>{x.beginPath();x.arc(r.x,r.y,r.r,0,Math.PI*2);x.stroke();});
  }
  draw();
  raf=requestAnimationFrame(frame);
  w._cleanup=()=>{
    run=false;
    cancelAnimationFrame(raf);
    window.ArcadeOS?.loopGuard?.cancelOwner?.(w);
    window.removeEventListener('keydown',down);
    window.removeEventListener('keyup',up);
    bus.removeEventListener('game:paused',clearKeys);
    bus.removeEventListener('game:resumed',onResumed);
    bus.removeEventListener('cheat:command',cmd);
  };
}

function recordUsage(s,id){if(!id)return;const u=s.get('usage',{});u[id]=(u[id]||0)+1;s.set('usage',u)}
function saveScore(s,d){
  if(!d?.id)return;
  if(window.ArcadeOS?.cheats?.shouldBlockScore?.()){
    try{sessionStorage.setItem(`arcadeos:developer-score:${d.id}`,JSON.stringify(d.score));}catch{}
    return;
  }
  const sc=s.get('scores',{});
  sc[d.id]=Math.max(Number(sc[d.id]||0),Number(d.score||0));
  s.set('scores',sc);
}
function runtimeSnapshot(os){
  return{
    version:'2.4.0',
    apps:os.registry.size,
    openWindows:document.querySelectorAll('.os-window').length,
    online:navigator.onLine,
    embedded:Boolean(os.embed?.isEmbedded),
    coreEmbed:Boolean(os.embed?.isCoreEmbed),
    viewport:[innerWidth,innerHeight],
    audio:os.audio?.supported||false,
    fpsCap:os.loopGuard?.getFpsCap?.()||'60',
    overdrive:os.cheats?.enabled||false,
    timestamp:new Date().toISOString()
  };
}
function exportState(s){
  const d={};
  Object.keys(localStorage).filter(k=>k.startsWith('arcadeos:')).forEach(k=>d[k]=localStorage.getItem(k));
  return{format:'arcadeos-state',version:1,exportedAt:new Date().toISOString(),data:d};
}
function downloadJSON(n,d){
  const b=new Blob([JSON.stringify(d,null,2)],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');
  a.href=u;a.download=n;a.click();
  window.setTimeout(()=>URL.revokeObjectURL(u),0);
}
function notify(t){
  let n=document.querySelector('.exp-toast');
  if(!n){n=document.createElement('div');n.className='exp-toast';document.body.appendChild(n);}
  n.textContent=t;
  window.clearTimeout(n._timer);
  n._timer=window.setTimeout(()=>n.remove(),2600);
}
function escapeHtml(v){
  return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
}
