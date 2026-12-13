const AppRegistry=new Map(),SystemBus=new EventTarget();
const THEME_CLASSES=['theme-violet','theme-amber','theme-emerald','theme-crimson'];
const THEME_CYCLE=['',...THEME_CLASSES];
const GAME_LIST=['snake','breakout','pong','blockdrop','voidinvaders','vectordrift','pacman'];
const APP_ALIASES={neonsnake:'snake',neonbreakout:'breakout',neonpong:'pong',invaders:'voidinvaders',drift:'vectordrift',mazechomp:'pacman','pac-man':'pacman',pac:'pacman',config:'settings',calculator:'calc',cybercalc:'calc'};

const isIframe=(()=>{try{return window.self!==window.top}catch{return true}})();
const urlParams=new URLSearchParams(window.location.search);
let isCoreEmbed=urlParams.get('embed')==='core';
const initialEmbedApp=(urlParams.get('app')||urlParams.get('game')||'').trim().toLowerCase();
const initialAutoStart=['1','true','yes'].includes((urlParams.get('autostart')||'').trim().toLowerCase());
const initialEmbedBg=(urlParams.get('bg')||'transparent').trim().toLowerCase();
const initialUrlTheme=urlParams.get('theme');
const initialUrlSkin=urlParams.get('skin')||urlParams.get('uiSkin');
const hasUrlSkinOverride=initialUrlSkin!==null;
const isEmbedded=isIframe||isCoreEmbed;

/* --- Unified Shared Web Audio Context & Global First-Gesture Unlocker --- */
function getSharedAudioContext(){
  const Ctx=window.AudioContext||window.webkitAudioContext;
  if(!Ctx)return null;
  if(!window.__arcadeSharedAudioCtx||window.__arcadeSharedAudioCtx.state==='closed'){
    window.__arcadeSharedAudioCtx=new Ctx();
  }
  return window.__arcadeSharedAudioCtx;
}

async function unlockSharedAudioContext(){
  const ctx=getSharedAudioContext();
  if(!ctx)return null;
  if(ctx.state==='suspended'){
    try{await ctx.resume();}catch{}
  }
  return ctx;
}

const onFirstUserGesture=()=>{
  const ctx=getSharedAudioContext();
  if(ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{});
};
window.addEventListener('pointerdown',onFirstUserGesture,{capture:true,passive:true});
window.addEventListener('keydown',onFirstUserGesture,{capture:true,passive:true});
window.addEventListener('touchstart',onFirstUserGesture,{capture:true,passive:true});

const Storage={
  get(k,f=null){try{const v=localStorage.getItem(`arcadeos:${k}`);return v==null?f:JSON.parse(v)}catch{return f}},
  set(k,v){try{localStorage.setItem(`arcadeos:${k}`,JSON.stringify(v))}catch{}},
  clear(){Object.keys(localStorage).filter(k=>k.startsWith('arcadeos:')).forEach(k=>localStorage.removeItem(k))}
};

function registerApp(app){
  if(!app?.id||!app?.title||typeof app.render!=='function')throw Error('Invalid ArcadeOS app');
  AppRegistry.set(app.id,app);
}

const appCard=a=>`<button class="app-card" data-open="${a.id}"><b>${a.icon||'◈'}</b><strong>${a.name||a.title}</strong><span>${a.description||''}</span></button>`;

registerApp({id:'library',icon:'▦',title:'APP LIBRARY',name:'App Library',description:'Installed ArcadeOS applications',render:()=>`<div class="app-grid">${[...AppRegistry.values()].filter(a=>a.id!=='library').map(appCard).join('')}</div>`});
registerApp({id:'terminal',icon:'>_',title:'TERMINAL',name:'Terminal',description:'Command-line system console',render:()=>`<div class="terminal" data-terminal-output><div data-terminal-banner>ArcadeOS shell v2.4\nType <strong>help</strong> to see commands.\n\n</div><span>guest@arcade:~$</span> <input class="terminal-input" data-terminal-input autofocus></div>`});
registerApp({id:'notes',icon:'✦',title:'NOTES',name:'Notes',description:'Persistent local scratchpad',render:()=>`<textarea class="notes" data-notes placeholder="Write something...">${escapeHtml(Storage.get('notes',''))}</textarea>`});
registerApp({id:'settings',icon:'⚙',title:'SYSTEM CONFIG',name:'System Config',description:'Theme, motion and local data controls',render:()=>`<div class="settings-list"><div class="setting"><div><strong>Visual theme</strong><small>Cycle system accent palette</small></div><button data-cycle-theme>CYCLE</button></div><div class="setting"><div><strong>Local data</strong><small>Clear ArcadeOS preferences and notes</small></div><button data-clear-storage>CLEAR</button></div><div class="setting"><div><strong>Motion</strong><small>Toggle interface animation</small></div><button data-toggle-motion>TOGGLE</button></div></div>`});
registerApp({id:'about',icon:'A',title:'ABOUT ARCADEOS',name:'About ArcadeOS',description:'Architecture and migration status',render:()=>`<div class="about"><p class="eyebrow">SYSTEM BUILD 2.4</p><h2>A browser becomes an arcade operating system.</h2><p>ArcadeOS is an independent browser desktop by <strong>Manav Agarwal</strong>.</p><p>Architecture: <code>registry · events · native modules · local persistence</code></p></div>`});

['snake','breakout','pong'].forEach((id,i)=>registerApp({
  id,
  icon:['◉','▤','↔'][i],
  title:['NEON SNAKE','NEON BREAKOUT','NEON PONG'][i],
  name:['Neon Snake','Neon Breakout','Neon Pong'][i],
  description:['Grid-based keyboard arcade game','Paddle-and-brick arcade game','Play against the system AI'][i],
  render:()=>gameShell(id,i===2?'PLAYER':'SCORE',i===0?'ARROWS / WASD':i===1?'LEFT / RIGHT':'UP / DOWN')
}));

function gameShell(id,label,controls){
  return `<div class="snake-wrap"><canvas class="snake-board" width="420" height="420" data-game="${id}"></canvas><div class="snake-meta"><span>${label} <b data-score>0</b></span><span>${controls}</span><button type="button" class="primary" data-restart-game="${id}">RESTART</button></div></div>`;
}

const layer=document.querySelector('[data-window-layer]'),template=document.querySelector('#window-template');
let topZ=40,cascadeIndex=0,lastClickSfxAt=0;

function activateCoreEmbedMode(bgMode=initialEmbedBg){
  isCoreEmbed=true;
  document.documentElement.classList.add('embed-core-html');
  document.body.classList.add('is-embedded','embed-core-mode');
  document.body.dataset.embedded='true';
  document.body.dataset.embedMode='core';
  document.body.dataset.embedBg=bgMode==='solid'||bgMode==='panel'?'panel':'transparent';
  document.querySelector('[data-boot]')?.classList.add('is-done');
}

if(isCoreEmbed)activateCoreEmbedMode(initialEmbedBg);

window.addEventListener('DOMContentLoaded',()=>{
  if(isEmbedded){
    document.body.classList.add('is-embedded');
    document.body.dataset.embedded='true';
  }
  if(isCoreEmbed){
    activateCoreEmbedMode(initialEmbedBg);
  }else{
    const bootDelay=isEmbedded||!Storage.get('showBoot',true)?120:900;
    const t=window.setTimeout(()=>document.querySelector('[data-boot]')?.classList.add('is-done'),bootDelay);
    window.addEventListener('pagehide',()=>window.clearTimeout(t),{once:true});
  }
  updateClock();
  syncTopbarSkinControls();
  syncTopbarProgression();
  const clockTimer=window.setInterval(()=>{if(!document.hidden&&!isCoreEmbed)updateClock();},10000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!isCoreEmbed)updateClock();});
  window.addEventListener('pagehide',()=>window.clearInterval(clockTimer),{once:true});
  document.addEventListener('click',handleClick);
  SystemBus.dispatchEvent(new CustomEvent('system:ready'));
  scheduleEmbedReady();
});

function handleClick(e){
  if(e.isTrusted){
    const clickedBtn=e.target.closest('button');
    if(clickedBtn&&!clickedBtn.matches('[data-open],[data-rail-open],[data-sound-test],[data-setting-test-sfx],[data-touch-key],[data-calc-key]')){
      const now=performance.now();
      if(now-lastClickSfxAt>40){
        lastClickSfxAt=now;
        window.ArcadeOS?.audio?.play('click');
      }
    }
  }

  const skinToggle=e.target.closest('[data-toggle-skin]');
  if(skinToggle){
    const unlocked=getUnlockedSkins();
    const current=getCurrentUiSkin();
    const idx=unlocked.indexOf(current);
    const nextSkin=unlocked[(idx+1)%unlocked.length]||'neon';
    applyUiSkin(nextSkin,true);
    window.ArcadeOS?.audio?.play('select');
    SystemBus.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'uiSkin',value:nextSkin}}));
    const meta=SKIN_CATALOG.find(s=>s.id===nextSkin);
    toast(`UI SKIN // ${(meta?.name||nextSkin).toUpperCase()}`);
    return;
  }

  const o=e.target.closest('[data-open]');
  if(o){(window.ArcadeOS?.openApp||openApp)(o.dataset.open);return;}
  const w=e.target.closest('.os-window');
  if(!w)return;
  if(e.target.closest('[data-close]'))return destroyWindow(w);
  if(e.target.closest('[data-minimize]'))w.classList.add('is-min');
  if(e.target.closest('[data-maximize]')){
    w.classList.toggle('is-max');
    if(!w.classList.contains('is-max'))positionWindowSafely(w);
  }
  if(e.target.closest('[data-cycle-theme]'))cycleTheme();
  if(e.target.closest('[data-clear-storage]')){Storage.clear();toast('LOCAL DATA CLEARED');}
  if(e.target.closest('[data-toggle-motion]')){
    document.body.classList.toggle('reduce-motion');
    Storage.set('reduceMotion',document.body.classList.contains('reduce-motion'));
    toast('MOTION MODE UPDATED');
  }
  const r=e.target.closest('[data-restart-game]');
  if(r)startGame(w,r.dataset.restartGame);
}

function getSafeWindowBounds(winWidth=0,winHeight=0){
  const vw=window.innerWidth;
  const vh=window.innerHeight;
  if(isCoreEmbed||document.body.classList.contains('embed-core-mode')){
    return{minLeft:0,maxLeft:0,minTop:0,maxTop:0,topbarHeight:0,dockHeight:0,vw,vh};
  }
  const topbar=document.querySelector('.topbar');
  const topbarHeight=topbar&&getComputedStyle(topbar).display!=='none'?(Math.round(topbar.getBoundingClientRect().height)||54):0;
  const minTop=topbarHeight+8;

  const rail=document.querySelector('[data-command-rail]');
  const railWidth=rail&&vw>860&&getComputedStyle(rail).display!=='none'?Math.round(rail.getBoundingClientRect().width):0;
  const minLeft=railWidth+8;

  const dock=document.querySelector('.dock');
  const dockRect=dock&&getComputedStyle(dock).display!=='none'?dock.getBoundingClientRect():null;
  const dockHeight=dockRect&&dockRect.height>0?Math.max(0,vh-Math.round(dockRect.top)):0;

  const maxLeft=Math.max(minLeft,vw-winWidth-8);
  const fitAboveDock=vh-winHeight-dockHeight-8;
  const titleBarLimit=vh-64;
  const maxTop=Math.max(minTop,Math.min(titleBarLimit,Math.max(minTop,fitAboveDock)));
  return{minLeft,maxLeft,minTop,maxTop,titleBarLimit:Math.max(minTop,titleBarLimit),topbarHeight,dockHeight,vw,vh};
}

function positionWindowSafely(win,preferredLeft=null,preferredTop=null){
  if(!win||!win.isConnected||isCoreEmbed||document.body.classList.contains('embed-core-mode')||win.classList.contains('is-max'))return;
  win.style.transform='none';
  const rect=win.getBoundingClientRect();
  const w=Math.round(rect.width||win.offsetWidth||320);
  const h=Math.round(rect.height||win.offsetHeight||240);
  const b=getSafeWindowBounds(w,h);

  const availW=Math.max(0,b.vw-b.minLeft-8);
  const availH=Math.max(0,b.vh-b.minTop-b.dockHeight-8);
  const baseLeft=b.minLeft+Math.max(0,Math.round((availW-w)/2));
  const baseTop=b.minTop+Math.max(0,Math.round((availH-h)/2));

  const targetLeft=preferredLeft!==null?preferredLeft:baseLeft;
  const targetTop=preferredTop!==null?preferredTop:baseTop;

  const clampedLeft=Math.round(Math.max(b.minLeft,Math.min(targetLeft,b.maxLeft)));
  const clampedTop=Math.round(Math.max(b.minTop,Math.min(targetTop,b.maxTop)));

  win.style.left=`${clampedLeft}px`;
  win.style.top=`${clampedTop}px`;
}

function openApp(id){
  const resolvedId=APP_ALIASES[id]||id;
  if((resolvedId==='developer'||resolvedId==='overdrive')&&!window.ArcadeOS?.cheats?.authorized){
    toast('CLASSIFIED // NIMO HANDSHAKE REQUIRED');
    return;
  }
  const app=AppRegistry.get(resolvedId);
  if(!app)return;

  if(isCoreEmbed||document.body.classList.contains('embed-core-mode')){
    layer.querySelectorAll('.os-window[data-app]').forEach(other=>{
      if(other.dataset.app!==resolvedId)destroyWindow(other);
    });
  }

  const ex=layer.querySelector(`[data-app="${resolvedId}"]`);
  if(ex){
    ex.classList.remove('is-min');
    positionWindowSafely(ex,parseFloat(ex.style.left)||null,parseFloat(ex.style.top)||null);
    window.ArcadeOS?.audio?.play('select');
    return focusWindow(ex);
  }

  const n=template.content.firstElementChild.cloneNode(true);
  n.dataset.app=resolvedId;
  n.querySelector('.window-title').textContent=app.title;
  n.querySelector('.window-content').innerHTML=app.render();
  layer.appendChild(n);

  if(!isCoreEmbed&&!document.body.classList.contains('embed-core-mode')){
    const rect=n.getBoundingClientRect();
    const w=Math.round(rect.width||n.offsetWidth||320);
    const h=Math.round(rect.height||n.offsetHeight||240);
    const b=getSafeWindowBounds(w,h);
    const mobileView=b.vw<=760;
    const step=mobileView?0:(cascadeIndex++%5);
    const availW=Math.max(0,b.vw-b.minLeft-8);
    const availH=Math.max(0,b.vh-b.minTop-b.dockHeight-8);
    const prefLeft=b.minLeft+Math.max(0,Math.round((availW-w)/2))+(step?((step-2)*22):0);
    const prefTop=b.minTop+Math.max(0,Math.round((availH-h)/2))+(step?((step-2)*16):0);
    positionWindowSafely(n,prefLeft,prefTop);
  }

  focusWindow(n);
  enableDrag(n);
  bindApp(n,resolvedId);
  window.ArcadeOS?.audio?.play(GAME_LIST.includes(resolvedId)?'launch':'menu');
  SystemBus.dispatchEvent(new CustomEvent('app:opened',{detail:{id:resolvedId}}));
}

function bindApp(w,id){
  if(id==='notes'){
    const n=w.querySelector('[data-notes]');
    n?.addEventListener('input',()=>Storage.set('notes',n.value));
  }
  if(id==='terminal')initTerminal(w);
  if(['snake','breakout','pong'].includes(id))startGame(w,id);
}

function destroyWindow(w){
  w._cleanup?.();
  window.ArcadeOS?.loopGuard?.cancelOwner?.(w);
  w.remove();
  SystemBus.dispatchEvent(new CustomEvent('app:closed',{detail:{id:w.dataset.app}}));
}

function focusWindow(w){w.style.zIndex=String(++topZ);}

function enableDrag(w){
  const h=w.querySelector('[data-drag-handle]');
  let a=false,sx=0,sy=0,sl=0,st=0,p=null;
  h.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||w.classList.contains('is-max')||isCoreEmbed||document.body.classList.contains('embed-core-mode'))return;
    a=true;p=e.pointerId;focusWindow(w);
    try{h.setPointerCapture(p);}catch{}
    const r=w.getBoundingClientRect();
    sx=e.clientX;sy=e.clientY;sl=r.left;st=r.top;
    const b=getSafeWindowBounds(Math.round(r.width),Math.round(r.height));
    w.style.transform='none';
    w.style.left=`${Math.round(Math.max(b.minLeft,Math.min(sl,b.maxLeft)))}px`;
    w.style.top=`${Math.round(Math.max(b.minTop,Math.min(st,b.titleBarLimit)))}px`;
  });
  h.addEventListener('pointermove',e=>{
    if(!a)return;
    const b=getSafeWindowBounds(w.offsetWidth,w.offsetHeight);
    const nextLeft=Math.round(Math.max(b.minLeft,Math.min(b.maxLeft,sl+e.clientX-sx)));
    const nextTop=Math.round(Math.max(b.minTop,Math.min(b.titleBarLimit,st+e.clientY-sy)));
    w.style.left=`${nextLeft}px`;
    w.style.top=`${nextTop}px`;
  });
  const stop=()=>{
    a=false;
    if(p!=null){try{h.releasePointerCapture(p);}catch{}p=null;}
  };
  ['pointerup','pointercancel'].forEach(x=>h.addEventListener(x,stop));
  h.addEventListener('lostpointercapture',()=>a=false);
  w.addEventListener('pointerdown',()=>focusWindow(w));
}

function initTerminal(w){
  const i=w.querySelector('[data-terminal-input]'),o=w.querySelector('[data-terminal-output]');
  i?.focus();
  i?.addEventListener('keydown',e=>{
    if(e.key!=='Enter')return;
    const raw=i.value.trim();
    const cmd=raw.toLowerCase();
    if(cmd==='clear'){
      o.querySelectorAll('[data-terminal-line],[data-terminal-banner]').forEach(el=>el.remove());
      i.value='';
      return;
    }
    const line=document.createElement('div');
    line.dataset.terminalLine='';
    line.innerHTML=`<span>guest@arcade:~$</span> ${escapeHtml(raw)}<br>${runCommand(cmd)}`;
    o.insertBefore(line,i.previousElementSibling||i);
    i.value='';
    o.scrollTop=o.scrollHeight;
  });
}

function runCommand(c){
  if(c==='help')return 'Commands: help, apps, about, date, theme, clear, open &lt;app&gt;';
  if(c==='apps'){
    const auth=Boolean(window.ArcadeOS?.cheats?.authorized);
    return [...AppRegistry.keys()].filter(k=>auth||(k!=='developer'&&k!=='overdrive')).join(' · ');
  }
  if(c==='about')return 'ArcadeOS v2.4 by Manav Agarwal.';
  if(c==='date')return new Date().toString();
  if(c==='theme'){cycleTheme();return 'Theme cycled.';}
  if(c.startsWith('open ')){
    const q=c.slice(5).replace(/\s+/g,'');
    const id=APP_ALIASES[q]||q;
    if((id==='developer'||id==='overdrive')&&!window.ArcadeOS?.cheats?.authorized){
      return 'ACCESS RESTRICTED // Complete NIMO handshake first.';
    }
    if(AppRegistry.has(id)){
      (window.ArcadeOS?.openApp||openApp)(id);
      return `Launching ${escapeHtml(AppRegistry.get(id).name||id)}...`;
    }
    return `Unknown app: ${escapeHtml(q)}`;
  }
  return c?`Command not found: ${escapeHtml(c)}`:'';
}

const cheat=(id,m)=>window.ArcadeOS?.cheats?.enabled&&window.ArcadeOS.cheats.hasModifier(id,m);
const speed=()=>window.ArcadeOS?.cheats?.getSpeedScale?.()||1;
const mult=id=>cheat(id,'score_multiplier')?2:1;

function startGame(w,id){
  w._cleanup?.();
  window.ArcadeOS?.loopGuard?.cancelOwner?.(w);
  const runInit=()=>{
    if(id==='snake')initSnake(w);
    if(id==='breakout')initBreakout(w);
    if(id==='pong')initPong(w);
  };
  const wrapInput=fn=>window.ArcadeOS?.inputGuard?.withOwner?window.ArcadeOS.inputGuard.withOwner(w,fn):fn();
  const wrapLoop=fn=>window.ArcadeOS?.loopGuard?.withOwner?window.ArcadeOS.loopGuard.withOwner(w,fn):fn();
  wrapLoop(()=>wrapInput(runInit));
}

function keyboardController(map,fn){
  const h=e=>{
    const m=map[e.key.toLowerCase()]||map[e.key];
    if(m){e.preventDefault();fn(m,e);}
  };
  window.addEventListener('keydown',h);
  return()=>window.removeEventListener('keydown',h);
}

function initSnake(w){
  const c=w.querySelector('[data-game="snake"]');if(!c)return;
  const scoreEl=w.querySelector('[data-score]');
  if(scoreEl)scoreEl.textContent='0';
  const x=c.getContext('2d'),cell=21;
  let s=[{x:10,y:10},{x:9,y:10},{x:8,y:10}],d={x:1,y:0},queue=[],score=0,alive=true;
  let f=spawn(s);

  const off=keyboardController(
    {arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]},
    m=>{
      const ref=queue.length?queue[queue.length-1]:d;
      if((m[0]!==-ref.x||m[1]!==-ref.y)&&(m[0]!==ref.x||m[1]!==ref.y)&&queue.length<2){
        queue.push({x:m[0],y:m[1]});
      }
    }
  );

  let timer=0;
  const loop=()=>{
    timer=setTimeout(()=>{
      if(!alive)return;
      if(queue.length)d=queue.shift();
      let h={x:s[0].x+d.x,y:s[0].y+d.y};
      if(cheat('snake','invincible_walls'))h={x:(h.x+20)%20,y:(h.y+20)%20};
      const willGrow=f&&h.x===f.x&&h.y===f.y;
      const bodyToCheck=willGrow?s:s.slice(0,-1);
      if(h.x<0||h.y<0||h.x>=20||h.y>=20||bodyToCheck.some(p=>p.x===h.x&&p.y===h.y)){
        alive=false;
        window.ArcadeOS?.audio?.play('gameover');
        SystemBus.dispatchEvent(new CustomEvent('game:score',{detail:{id:'snake',score}}));
        toast(`GAME OVER // SCORE ${score}`);
        return;
      }
      s.unshift(h);
      if(willGrow){
        score+=mult('snake');
        window.ArcadeOS?.audio?.play('score');
        f=spawn(s);
        if(!f){
          alive=false;
          if(scoreEl)scoreEl.textContent=String(score);
          draw();
          window.ArcadeOS?.audio?.play('lineclear');
          SystemBus.dispatchEvent(new CustomEvent('game:score',{detail:{id:'snake',score}}));
          toast(`PERFECT GRID // SCORE ${score}`);
          return;
        }
      }else{
        s.pop();
      }
      if(scoreEl)scoreEl.textContent=String(score);
      draw();
      loop();
    },115/speed());
  };

  function spawn(body){
    const occupied=new Set(body.map(p=>`${p.x},${p.y}`));
    const free=[];
    for(let gx=0;gx<20;gx++)for(let gy=0;gy<20;gy++)if(!occupied.has(`${gx},${gy}`))free.push({x:gx,y:gy});
    if(!free.length)return null;
    return free[Math.floor(Math.random()*free.length)];
  }

  const cmd=e=>{
    if(e.detail?.gameId==='snake'&&e.detail.modifier==='spawn_food'){
      f={x:(s[0].x+d.x+20)%20,y:(s[0].y+d.y+20)%20};
      draw();
    }
  };
  SystemBus.addEventListener('cheat:command',cmd);

  function draw(){
    x.fillStyle='#02050c';x.fillRect(0,0,420,420);grid(x);
    if(f){x.fillStyle='#fb7185';x.fillRect(f.x*cell+4,f.y*cell+4,cell-8,cell-8);}
    s.forEach((p,i)=>{x.fillStyle=i?'#22d3ee':'#67e8f9';x.fillRect(p.x*cell+2,p.y*cell+2,cell-4,cell-4);});
  }
  draw();
  loop();
  w._cleanup=()=>{
    alive=false;
    clearTimeout(timer);
    window.ArcadeOS?.loopGuard?.cancelOwner?.(w);
    off();
    SystemBus.removeEventListener('cheat:command',cmd);
  };
}

function initBreakout(w){
  const c=w.querySelector('[data-game="breakout"]');if(!c)return;
  const scoreEl=w.querySelector('[data-score]');
  if(scoreEl)scoreEl.textContent='0';
  const x=c.getContext('2d');
  const makeBricks=()=>Array.from({length:35},(_,i)=>({x:18+i%7*57,y:40+Math.floor(i/7)*24,w:49,h:15,a:true}));
  let p=170,balls=[{x:210,y:320,vx:3.2,vy:-3.2}],bricks=makeBricks(),score=0,wave=1,run=true;
  let lives=cheat('breakout','infinite_lives')?999:2,raf=0;
  const held={left:false,right:false};

  function pw(){return cheat('breakout','wide_paddle')?120:82;}

  const down=e=>{
    const k=e.key.toLowerCase();
    if(k==='arrowleft'||k==='a'){e.preventDefault();held.left=true;if(!e.repeat)p=Math.max(0,p-10);}
    if(k==='arrowright'||k==='d'){e.preventDefault();held.right=true;if(!e.repeat)p=Math.min(420-pw(),p+10);}
  };
  const up=e=>{
    const k=e.key.toLowerCase();
    if(k==='arrowleft'||k==='a')held.left=false;
    if(k==='arrowright'||k==='d')held.right=false;
  };
  const clearKeys=()=>{held.left=false;held.right=false;};
  const onPointer=e=>{
    if(!run||w.classList.contains('is-paused'))return;
    if(e.buttons===0&&e.pointerType==='mouse')return;
    const rect=c.getBoundingClientRect();
    if(!rect.width)return;
    const relX=((e.clientX-rect.left)/rect.width)*420;
    p=Math.max(0,Math.min(420-pw(),relX-pw()/2));
  };
  window.addEventListener('keydown',down);
  window.addEventListener('keyup',up);
  c.addEventListener('pointermove',onPointer);
  SystemBus.addEventListener('game:paused',clearKeys);

  const cmd=e=>{
    if(e.detail?.gameId!=='breakout')return;
    if(e.detail.modifier==='multiball'&&e.detail.active&&balls.length<3&&balls[0]){
      balls.push({...balls[0],vx:-balls[0].vx,vy:balls[0].vy*1.05},{...balls[0],vx:balls[0].vx*.8,vy:-Math.abs(balls[0].vy)});
    }
    if(e.detail.modifier==='infinite_lives'&&e.detail.active)lives=999;
  };
  SystemBus.addEventListener('cheat:modifier',cmd);

  function frame(){
    if(!run)return;
    const sc=speed();
    if(held.left)p=Math.max(0,p-6.2*sc);
    if(held.right)p=Math.min(420-pw(),p+6.2*sc);

    for(const b of balls){
      b.x+=b.vx*sc;b.y+=b.vy*sc;
      if(b.x<7){b.x=7;b.vx=Math.abs(b.vx);window.ArcadeOS?.audio?.play('blip');}
      if(b.x>413){b.x=413;b.vx=-Math.abs(b.vx);window.ArcadeOS?.audio?.play('blip');}
      if(b.y<7){b.y=7;b.vy=Math.abs(b.vy);window.ArcadeOS?.audio?.play('blip');}
      if(b.vy>0&&b.y>386&&b.y<408&&b.x>=p-4&&b.x<=p+pw()+4){
        const ratio=(b.x-(p+pw()/2))/(pw()/2);
        b.vx=Math.max(-4.8,Math.min(4.8,ratio*4.4))||(b.vx>=0?1.6:-1.6);
        b.vy=-Math.abs(b.vy);
        b.y=386;
        window.ArcadeOS?.audio?.play('hit');
      }
      for(const q of bricks){
        if(q.a&&b.x>q.x-4&&b.x<q.x+q.w+4&&b.y>q.y-4&&b.y<q.y+q.h+4){
          q.a=false;
          b.vy*=-1;
          score+=mult('breakout');
          window.ArcadeOS?.audio?.play('score');
          break;
        }
      }
    }

    if(bricks.every(q=>!q.a)){
      wave++;
      score+=10;
      bricks=makeBricks();
      const ws=Math.min(1.42,1+(wave-1)*0.07);
      balls=[{x:Math.max(30,Math.min(390,p+pw()/2)),y:330,vx:3.2*ws,vy:-3.2*ws}];
      window.ArcadeOS?.audio?.play('lineclear');
      toast(`WAVE ${wave} // BRICKS RESTORED`);
    }

    balls=balls.filter(b=>b.y<430);
    if(!balls.length){
      if(lives>1){
        if(lives<999)lives--;
        window.ArcadeOS?.audio?.play('hit');
        balls=[{x:Math.max(30,Math.min(390,p+pw()/2)),y:330,vx:3.2,vy:-3.2}];
      }else{
        run=false;
        draw();
        window.ArcadeOS?.audio?.play('gameover');
        SystemBus.dispatchEvent(new CustomEvent('game:score',{detail:{id:'breakout',score}}));
        toast(`GAME OVER // SCORE ${score}`);
        return;
      }
    }
    if(scoreEl)scoreEl.textContent=String(score);
    draw();
    raf=requestAnimationFrame(frame);
  }

  function draw(){
    x.fillStyle='#02050c';x.fillRect(0,0,420,420);grid(x);
    x.fillStyle='rgba(103,232,249,.45)';
    x.font='700 10px JetBrains Mono, monospace';
    x.fillText(`WAVE ${wave} · BALLS ${lives>=999?'∞':lives}`,18,24);
    bricks.forEach((b,i)=>{if(b.a){x.fillStyle=['#67e8f9','#a78bfa','#fb7185'][i%3];x.fillRect(b.x,b.y,b.w,b.h);}});
    x.fillStyle='#fff';x.fillRect(p,395,pw(),8);
    x.fillStyle='#facc15';balls.forEach(b=>{x.beginPath();x.arc(b.x,b.y,6,0,Math.PI*2);x.fill();});
  }
  draw();
  raf=requestAnimationFrame(frame);
  w._cleanup=()=>{
    run=false;
    cancelAnimationFrame(raf);
    window.ArcadeOS?.loopGuard?.cancelOwner?.(w);
    window.removeEventListener('keydown',down);
    window.removeEventListener('keyup',up);
    c.removeEventListener('pointermove',onPointer);
    SystemBus.removeEventListener('game:paused',clearKeys);
    SystemBus.removeEventListener('cheat:modifier',cmd);
  };
}

function initPong(w){
  const c=w.querySelector('[data-game="pong"]');if(!c)return;
  const scoreEl=w.querySelector('[data-score]');
  if(scoreEl)scoreEl.textContent='0';
  const x=c.getContext('2d');
  let p=170,ai=170,b={x:210,y:210,vx:4,vy:2.7},score=0,lives=3,run=true,raf=0;
  const held={up:false,down:false};
  const ph=()=>cheat('pong','paddle_boost')?120:80;

  const down=e=>{
    const k=e.key.toLowerCase();
    if(k==='arrowup'||k==='w'){e.preventDefault();held.up=true;if(!e.repeat)p=Math.max(0,p-10);}
    if(k==='arrowdown'||k==='s'){e.preventDefault();held.down=true;if(!e.repeat)p=Math.min(420-ph(),p+10);}
  };
  const up=e=>{
    const k=e.key.toLowerCase();
    if(k==='arrowup'||k==='w')held.up=false;
    if(k==='arrowdown'||k==='s')held.down=false;
  };
  const clearKeys=()=>{held.up=false;held.down=false;};
  const onPointer=e=>{
    if(!run||w.classList.contains('is-paused'))return;
    if(e.buttons===0&&e.pointerType==='mouse')return;
    const rect=c.getBoundingClientRect();
    if(!rect.height)return;
    const relY=((e.clientY-rect.top)/rect.height)*420;
    p=Math.max(0,Math.min(420-ph(),relY-ph()/2));
  };
  window.addEventListener('keydown',down);
  window.addEventListener('keyup',up);
  c.addEventListener('pointermove',onPointer);
  SystemBus.addEventListener('game:paused',clearKeys);

  function reset(dir){
    const boost=cheat('pong','ball_speed')?1.45:1;
    b={x:210,y:210,vx:4*dir*boost,vy:(Math.random()>.5?1:-1)*2.7*boost};
  }

  function frame(){
    if(!run)return;
    const sc=speed();
    const moveStep=(cheat('pong','paddle_boost')?7.2:5.4)*sc;
    if(held.up)p=Math.max(0,p-moveStep);
    if(held.down)p=Math.min(420-ph(),p+moveStep);

    const ais=cheat('pong','ai_difficulty')?4.5:2.85;
    ai+=Math.sign(b.y-(ai+40))*ais*sc;
    ai=Math.max(0,Math.min(340,ai));

    b.x+=b.vx*sc;b.y+=b.vy*sc;
    if(b.y<6){b.y=6;b.vy=Math.abs(b.vy);window.ArcadeOS?.audio?.play('blip');}
    if(b.y>414){b.y=414;b.vy=-Math.abs(b.vy);window.ArcadeOS?.audio?.play('blip');}
    if(b.vx<0&&b.x<24&&b.x>8&&b.y>=p-4&&b.y<=p+ph()+4){
      const ratio=(b.y-(p+ph()/2))/(ph()/2);
      b.vx=Math.min(7.2,Math.abs(b.vx)*1.04);
      b.vy=Math.max(-5,Math.min(5,ratio*4.3))||b.vy;
      b.x=24;
      window.ArcadeOS?.audio?.play('hit');
    }
    if(b.vx>0&&b.x>396&&b.x<412&&b.y>=ai-4&&b.y<=ai+84){
      b.vx=-Math.min(7.2,Math.abs(b.vx)*1.02);
      b.x=396;
      window.ArcadeOS?.audio?.play('blip');
    }
    if(b.x>430){
      score+=mult('pong');
      window.ArcadeOS?.audio?.play('score');
      reset(-1);
    }
    if(b.x<-10){
      lives--;
      if(lives<=0){
        run=false;
        draw();
        window.ArcadeOS?.audio?.play('gameover');
        SystemBus.dispatchEvent(new CustomEvent('game:score',{detail:{id:'pong',score}}));
        toast(`GAME OVER // SCORE ${score}`);
        return;
      }
      window.ArcadeOS?.audio?.play('hit');
      reset(1);
    }
    if(scoreEl)scoreEl.textContent=String(score);
    draw();
    raf=requestAnimationFrame(frame);
  }

  function draw(){
    x.fillStyle='#02050c';x.fillRect(0,0,420,420);
    x.strokeStyle='rgba(103,232,249,.25)';x.setLineDash([8,10]);
    x.beginPath();x.moveTo(210,0);x.lineTo(210,420);x.stroke();x.setLineDash([]);
    for(let i=0;i<3;i++){
      x.fillStyle=i<lives?'#67e8f9':'rgba(103,232,249,.16)';
      x.fillRect(24+i*14,16,9,5);
    }
    x.fillStyle='#67e8f9';x.fillRect(12,p,8,ph());
    x.fillStyle='#fb7185';x.fillRect(400,ai,8,80);
    x.fillStyle='#facc15';x.beginPath();x.arc(b.x,b.y,6,0,Math.PI*2);x.fill();
  }
  draw();
  raf=requestAnimationFrame(frame);
  w._cleanup=()=>{
    run=false;
    cancelAnimationFrame(raf);
    window.ArcadeOS?.loopGuard?.cancelOwner?.(w);
    window.removeEventListener('keydown',down);
    window.removeEventListener('keyup',up);
    c.removeEventListener('pointermove',onPointer);
    SystemBus.removeEventListener('game:paused',clearKeys);
  };
}

function grid(x){
  x.strokeStyle='rgba(103,232,249,.055)';
  for(let i=0;i<=20;i++){
    x.beginPath();x.moveTo(i*21,0);x.lineTo(i*21,420);x.stroke();
    x.beginPath();x.moveTo(0,i*21);x.lineTo(420,i*21);x.stroke();
  }
}

const SKIN_CATALOG=[
  {id:'neon',name:'Neon Cyber',pill:'NEON CYBER',badge:'DEFAULT',unlockText:'Unlocked by default'},
  {id:'classic-retro',name:'Classic 80s Cabinet',pill:'80S CABINET',badge:'CRT',unlockText:'Unlocked by default'},
  {id:'dmg-handheld',name:'DMG Handheld',pill:'DMG LCD',badge:'LVL 3',unlockLevel:3,unlockText:'Reach Player Level 3'},
  {id:'synth-gold',name:'Synth Gold',pill:'SYNTH GOLD',badge:'LVL 5',unlockLevel:5,unlockText:'Reach Player Level 5'},
  {id:'nimo-matrix',name:'NIMO Matrix',pill:'NIMO MATRIX',badge:'SECRET',unlockAchievement:'root_access_granted',unlockText:'Secret: Root Access Granted'}
];

const ACHIEVEMENTS_CATALOG=[
  {id:'first_quarter',title:'First Quarter',desc:'Complete your first arcade round.',xp:50,hidden:false,icon:'◉'},
  {id:'maze_runner',title:'Maze Runner',desc:'Score 150+ points in Maze Chomp (Pac-Man).',xp:75,hidden:false,icon:'ᗧ'},
  {id:'block_architect',title:'Block Architect',desc:'Clear 3+ lines in a single Block Drop run.',xp:75,hidden:false,icon:'▦'},
  {id:'arcade_explorer',title:'Arcade Explorer',desc:'Finish rounds in 4 distinct arcade games.',xp:100,hidden:false,icon:'✦'},
  {id:'veteran_player',title:'Veteran Player',desc:'Reach Player Level 5.',xp:150,hidden:false,icon:'★'},
  {id:'root_access_granted',title:'Root Access Granted',desc:'Unlock NIMO Developer Mode via handshake.',xp:125,hidden:true,icon:'⌘',rewardSkin:'nimo-matrix'},
  {id:'ghost_hunter',title:'Ghost Hunter',desc:'Eat all 4 frightened ghosts on a single Power Pellet in Pac-Man.',xp:150,hidden:true,icon:'👻'},
  {id:'overdrive_pilot',title:'Overdrive Pilot',desc:'Score points while a NIMO Overdrive modifier is active.',xp:100,hidden:true,icon:'Ø'}
];

function nativeSetTimeout(fn,delay=0,...args){
  const impl=window.ArcadeLoopGuard?.setNativeTimeout;
  return typeof impl==='function'?impl(fn,delay,...args):window.setTimeout(fn,delay,...args);
}
function nativeClearTimeout(id){
  const impl=window.ArcadeLoopGuard?.clearNativeTimeout;
  return typeof impl==='function'?impl(id):window.clearTimeout(id);
}

function defaultProgressionState(){
  return{
    xp:0,
    level:1,
    gamesPlayed:0,
    playedGames:[],
    totalRuns:0,
    unlockedAchievements:[],
    illegalAchievements:[],
    unlockedSkins:['neon','classic-retro'],
    devOverrideUsed:false,
    auditLog:[]
  };
}

function readProgressionState(){
  const raw=Storage.get('progression',null);
  const base=defaultProgressionState();
  if(!raw||typeof raw!=='object')return base;
  const xp=Math.max(0,Math.floor(Number(raw.xp)||0));
  const unlockedAchievements=Array.isArray(raw.unlockedAchievements)?[...new Set(raw.unlockedAchievements.filter(Boolean))]:[];
  const illegalAchievements=Array.isArray(raw.illegalAchievements)?[...new Set(raw.illegalAchievements.filter(Boolean))]:[];
  const rawPlayed=Array.isArray(raw.playedGames)?raw.playedGames:(Array.isArray(raw.gamesPlayed)?raw.gamesPlayed:[]);
  const playedGames=[...new Set(rawPlayed.filter(Boolean))];
  const gamesPlayedCount=Math.max(playedGames.length,Math.floor(Number(typeof raw.gamesPlayed==='number'?raw.gamesPlayed:raw.totalRuns)||0));
  const unlockedSkins=new Set(['neon','classic-retro',...(Array.isArray(raw.unlockedSkins)?raw.unlockedSkins:[])]);
  const level=Math.floor(xp/250)+1;
  if(level>=3)unlockedSkins.add('dmg-handheld');
  if(level>=5)unlockedSkins.add('synth-gold');
  if(unlockedAchievements.includes('root_access_granted'))unlockedSkins.add('nimo-matrix');
  return{
    xp,
    level,
    gamesPlayed:gamesPlayedCount,
    playedGames,
    totalRuns:Math.max(gamesPlayedCount,Math.floor(Number(raw.totalRuns)||0)),
    unlockedAchievements,
    illegalAchievements,
    unlockedSkins:[...unlockedSkins],
    devOverrideUsed:Boolean(raw.devOverrideUsed||illegalAchievements.length>0),
    auditLog:Array.isArray(raw.auditLog)?raw.auditLog.slice(0,25):[]
  };
}

function writeProgressionState(next){
  Storage.set('progression',next);
  syncTopbarProgression(next);
  return next;
}

function syncTopbarProgression(state=readProgressionState()){
  const numEl=document.querySelector('[data-level-num]');
  const fillEl=document.querySelector('[data-level-fill]');
  const badge=document.querySelector('[data-level-badge]');
  const xpInLevel=state.xp%250;
  const pct=Math.max(0,Math.min(100,Math.round((xpInLevel/250)*100)));
  if(numEl)numEl.textContent=String(state.level);
  if(fillEl)fillEl.style.width=`${pct}%`;
  if(badge){
    badge.classList.toggle('is-dev-override',Boolean(state.devOverrideUsed));
    badge.title=`Level ${state.level} · ${state.xp} XP (${250-xpInLevel} XP to LVL ${state.level+1})${state.devOverrideUsed?' · DEV OVERRIDE':''}`;
  }
}

function showAchievementToast(achievement,options={}){
  if(!achievement)return;
  let n=document.querySelector('.achievement-toast');
  if(!n){
    n=document.createElement('div');
    n.className='achievement-toast';
    n.title='Click to dismiss';
    n.addEventListener('click',()=>{
      nativeClearTimeout(n._timer);
      n.remove();
    });
    document.body.appendChild(n);
  }
  const illegalTag=options.illegal?'<em class="achievement-toast__illegal">ILLEGAL // DEV</em>':'';
  n.innerHTML=`<span>★</span><div><small style="display:block;color:#facc15;font-size:.55rem;letter-spacing:.12em">ACHIEVEMENT UNLOCKED · +${achievement.xp} XP ${illegalTag}</small><strong>${escapeHtml(achievement.title)}</strong></div>`;
  nativeClearTimeout(n._timer);
  n._timer=nativeSetTimeout(()=>n.remove(),3500);
}

function applyMilestoneSkins(state){
  const added=[];
  const ensureSkin=id=>{
    if(!state.unlockedSkins.includes(id)){
      state.unlockedSkins.push(id);
      added.push(id);
    }
  };
  if(state.level>=3)ensureSkin('dmg-handheld');
  if(state.level>=5)ensureSkin('synth-gold');
  if(state.unlockedAchievements.includes('root_access_granted'))ensureSkin('nimo-matrix');
  return added;
}

function broadcastProgression(state,newlyUnlocked=[],newSkins=[]){
  const payload={
    xp:state.xp,
    level:state.level,
    xpInLevel:state.xp%250,
    xpToNextLevel:250-(state.xp%250),
    gamesPlayed:state.gamesPlayed,
    playedGames:[...state.playedGames],
    unlockedAchievements:[...state.unlockedAchievements],
    illegalAchievements:[...state.illegalAchievements],
    unlockedSkins:[...state.unlockedSkins],
    devOverrideUsed:Boolean(state.devOverrideUsed),
    newAchievements:newlyUnlocked.map(a=>a.id),
    newSkins
  };
  SystemBus.dispatchEvent(new CustomEvent('progression:updated',{detail:payload}));
  if(isIframe)postToPortfolio('ARCADE_PROGRESSION_EVENT',payload);
}

function grantProgression({xpGain=0,achievementIds=[],gameId=null,countRun=true,illegal=false,auditNote=null}={}){
  const state=readProgressionState();
  const prevSkins=[...state.unlockedSkins];
  const prevAchievements=[...state.unlockedAchievements];
  const prevXp=state.xp;

  if(gameId){
    if(!state.playedGames.includes(gameId))state.playedGames.push(gameId);
    if(countRun){
      state.totalRuns++;
      state.gamesPlayed=Math.max(state.gamesPlayed+1,state.playedGames.length,state.totalRuns);
    }else{
      state.gamesPlayed=Math.max(state.gamesPlayed,state.playedGames.length);
    }
  }

  state.xp+=Math.max(0,Math.floor(Number(xpGain)||0));
  state.level=Math.floor(state.xp/250)+1;

  const newlyUnlocked=[];
  const tryUnlock=id=>{
    if(state.unlockedAchievements.includes(id))return;
    const def=ACHIEVEMENTS_CATALOG.find(a=>a.id===id);
    if(!def)return;
    state.unlockedAchievements.push(id);
    if(illegal&&!state.illegalAchievements.includes(id)){
      state.illegalAchievements.push(id);
      state.devOverrideUsed=true;
    }
    state.xp+=def.xp;
    state.level=Math.floor(state.xp/250)+1;
    newlyUnlocked.push(def);
  };

  achievementIds.forEach(tryUnlock);
  if(state.playedGames.length>=4)tryUnlock('arcade_explorer');
  if(state.level>=5)tryUnlock('veteran_player');
  const newSkins=applyMilestoneSkins(state);
  if(state.level>=5&&!state.unlockedAchievements.includes('veteran_player')){
    tryUnlock('veteran_player');
    applyMilestoneSkins(state).forEach(s=>{if(!newSkins.includes(s))newSkins.push(s);});
  }

  if(auditNote){
    state.auditLog.unshift({time:new Date().toISOString(),note:String(auditNote)});
    state.auditLog.splice(25);
  }

  writeProgressionState(state);

  newlyUnlocked.forEach(def=>showAchievementToast(def,{illegal}));
  if(newSkins.length){
    const labels=newSkins.map(id=>SKIN_CATALOG.find(s=>s.id===id)?.name||id).join(', ');
    toast(`NEW SKIN UNLOCKED // ${labels.toUpperCase()}`,{duration:3500});
  }

  const changed=state.xp!==prevXp||Boolean(gameId)||newlyUnlocked.length>0||newSkins.length>0||prevAchievements.length!==state.unlockedAchievements.length||prevSkins.length!==state.unlockedSkins.length;
  if(changed)broadcastProgression(state,newlyUnlocked,newSkins);
  return state;
}

const processedScoreEvents=new WeakSet();
const processedStartEvents=new WeakSet();
const sessionStartAwarded=new WeakSet();

function recordGameStartProgression(gameId,sessionObj=null,event=null){
  if(event&&processedStartEvents.has(event))return null;
  if(event)processedStartEvents.add(event);
  if(!gameId||!GAME_LIST.includes(gameId))return null;
  if(sessionObj&&typeof sessionObj==='object'){
    if(sessionObj.startXpAwarded)return readProgressionState();
    sessionObj.startXpAwarded=true;
  }
  return grantProgression({
    xpGain:15,
    achievementIds:['first_quarter'],
    gameId,
    countRun:false,
    auditNote:`Started ${gameId} (+15 XP)`
  });
}

function recordGameScoreProgression(detail,event=null){
  if(event&&processedScoreEvents.has(event))return null;
  if(event)processedScoreEvents.add(event);
  const id=detail?.id;
  if(!id||!GAME_LIST.includes(id))return null;
  const score=Math.max(0,Number(detail?.score||0));
  const tampered=Boolean(detail?.devInjected===true||detail?.tampered===true);
  if(tampered){
    return readProgressionState();
  }
  const earnedXp=50+Math.floor(score/10);
  const toUnlock=['first_quarter'];
  if(id==='pacman'&&score>=150)toUnlock.push('maze_runner');
  if(id==='blockdrop'&&score>=3)toUnlock.push('block_architect');
  const cheats=window.ArcadeOS?.cheats;
  if(cheats?.enabled&&score>0&&((cheats.getModifiers?.(id)?.length||0)>0||cheats.gameSpeed!==1)){
    toUnlock.push('overdrive_pilot');
  }
  return grantProgression({
    xpGain:earnedXp,
    achievementIds:toUnlock,
    gameId:id,
    countRun:true,
    auditNote:`Completed ${id} · score ${score} (+${earnedXp} XP)`
  });
}

function unlockMaxLevelDevOverride(){
  const state=readProgressionState();
  const prevSkins=[...state.unlockedSkins];
  const newlyUnlocked=[];
  state.xp=Math.max(state.xp,24500);
  state.level=Math.floor(state.xp/250)+1;
  state.devOverrideUsed=true;

  for(const def of ACHIEVEMENTS_CATALOG){
    if(!state.unlockedAchievements.includes(def.id)){
      state.unlockedAchievements.push(def.id);
      if(!state.illegalAchievements.includes(def.id)){
        state.illegalAchievements.push(def.id);
      }
      newlyUnlocked.push(def);
    }
  }
  for(const skin of SKIN_CATALOG){
    if(!state.unlockedSkins.includes(skin.id)){
      state.unlockedSkins.push(skin.id);
    }
  }
  state.auditLog.unshift({
    time:new Date().toISOString(),
    note:`ILLEGAL // NIMO DEV OVERRIDE: LVL ${state.level} (${state.xp} XP), +${newlyUnlocked.length} dev achievements`
  });
  state.auditLog.splice(25);
  writeProgressionState(state);

  const newSkins=state.unlockedSkins.filter(s=>!prevSkins.includes(s));
  if(newlyUnlocked.length){
    showAchievementToast({title:`ALL ACHIEVEMENTS (${newlyUnlocked.length})`,xp:0},{illegal:true});
  }
  toast(`DEV OVERRIDE // LVL ${state.level} & ALL SKINS UNLOCKED`,{duration:3500});
  broadcastProgression(state,newlyUnlocked,newSkins);
  return state;
}

function getUnlockedSkins(){
  return readProgressionState().unlockedSkins;
}

function isSkinUnlocked(skinId){
  return getUnlockedSkins().includes(normalizeSkinId(skinId));
}

function normalizeSkinId(raw){
  const v=String(raw??'').trim().toLowerCase();
  if(v==='classic-retro'||v==='classic'||v==='retro'||v==='80s'||v==='cabinet'||v==='1980s')return 'classic-retro';
  if(v==='dmg-handheld'||v==='dmg'||v==='handheld'||v==='gameboy')return 'dmg-handheld';
  if(v==='synth-gold'||v==='synthgold'||v==='gold')return 'synth-gold';
  if(v==='nimo-matrix'||v==='matrix'||v==='nimo')return 'nimo-matrix';
  return 'neon';
}

function getCurrentUiSkin(){
  if(document.body?.dataset?.uiSkin)return normalizeSkinId(document.body.dataset.uiSkin);
  if(hasUrlSkinOverride)return normalizeSkinId(initialUrlSkin);
  return normalizeSkinId(Storage.get('uiSkin','neon'));
}

function syncTopbarSkinControls(){
  const skin=getCurrentUiSkin();
  const unlocked=getUnlockedSkins();
  const idx=unlocked.indexOf(skin);
  const nextId=unlocked[(idx+1)%unlocked.length]||'classic-retro';
  const nextMeta=SKIN_CATALOG.find(s=>s.id===nextId);
  const btn=document.querySelector('[data-toggle-skin]');
  if(btn){
    btn.textContent=nextMeta?.pill||'80S CABINET';
    btn.setAttribute('aria-pressed',String(skin!=='neon'));
    btn.title=`Switch UI Skin to ${nextMeta?.name||nextId}`;
  }
  const hiEl=document.querySelector('[data-retro-highscore]');
  if(hiEl){
    const scores=Storage.get('scores',{})||{};
    const topScore=Object.values(scores).reduce((m,n)=>Math.max(m,Number(n)||0),0);
    hiEl.textContent=String(Math.min(999999,topScore)).padStart(5,'0');
  }
}

function applyUiSkin(skinId,persist=true,options={}){
  const requested=normalizeSkinId(skinId);
  const normalized=(options.force||isSkinUnlocked(requested))?requested:'neon';
  document.body.dataset.uiSkin=normalized;
  document.body.classList.toggle('skin-classic-retro',normalized==='classic-retro');
  if(persist)Storage.set('uiSkin',normalized);
  syncTopbarSkinControls();
  const sel=document.querySelector('[data-setting-skin]');
  if(sel)sel.value=normalized;
  document.querySelectorAll('[data-skin-preset]').forEach(el=>{
    el.classList.toggle('is-active',el.dataset.skinPreset===normalized);
  });
  return normalized;
}

function normalizeThemeId(raw){
  const v=String(raw??'').trim().toLowerCase();
  if(!v||v==='cyan'||v==='default'||v==='neon'||v==='dark')return '';
  if(v==='violet'||v==='purple'||v==='theme-violet')return 'theme-violet';
  if(v==='amber'||v==='gold'||v==='orange'||v==='yellow'||v==='theme-amber')return 'theme-amber';
  if(v==='emerald'||v==='green'||v==='matrix'||v==='theme-emerald')return 'theme-emerald';
  if(v==='crimson'||v==='red'||v==='rose'||v==='overdrive'||v==='theme-crimson')return 'theme-crimson';
  return THEME_CLASSES.includes(v)?v:'';
}

function applyThemeClass(themeId,persist=true){
  const normalized=normalizeThemeId(themeId);
  document.body.classList.remove(...THEME_CLASSES);
  if(normalized)document.body.classList.add(normalized);
  if(persist)Storage.set('theme',normalized);
  return normalized;
}

function cycleTheme(){
  const current=normalizeThemeId(Storage.get('theme',''));
  const idx=THEME_CYCLE.indexOf(current);
  const next=THEME_CYCLE[(idx+1)%THEME_CYCLE.length];
  applyThemeClass(next,true);
  SystemBus.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'theme',value:next}}));
}

function updateClock(){
  const c=document.querySelector('[data-clock]');
  if(c)c.textContent=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
}

function clearGameToasts(){
  document.querySelectorAll('.system-toast, .exp-toast').forEach(node=>{
    if(node.dataset.gameToast==='true'||node.classList.contains('exp-toast')){
      nativeClearTimeout(node._timer);
      node.remove();
    }
  });
}

function toast(t,options={}){
  const isExp=options.kind==='exp';
  const selector=isExp?'.exp-toast':'.system-toast';
  let n=document.querySelector(selector);
  if(!n){
    n=document.createElement('div');
    n.className=isExp?'exp-toast':'system-toast';
    if(!isExp){
      n.style.cssText='position:fixed;right:18px;bottom:90px;z-index:999;padding:12px 15px;border:1px solid var(--line);border-radius:9px;background:rgba(5,10,24,.94);color:var(--cyan);font:700 .7rem JetBrains Mono;box-shadow:var(--shadow)';
    }
    n.title='Click to dismiss';
    n.addEventListener('click',()=>{
      nativeClearTimeout(n._timer);
      n.remove();
    });
    document.body.appendChild(n);
  }
  const text=String(t||'');
  n.dataset.gameToast=String(Boolean(options.gameToast||isExp||/GAME OVER|PERFECT GRID|DRIFT TERMINATED|SECTOR CLEARED/i.test(text)));
  n.textContent=text;
  nativeClearTimeout(n._timer);
  const duration=Math.max(1000,Number(options.duration)||3500);
  n._timer=nativeSetTimeout(()=>n.remove(),duration);
}

function escapeHtml(v){
  return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
}

/* --- Portfolio Embed, Core Mode (?embed=core) & Origin-Validated postMessage Bridge --- */
const customAllowedOrigins=new Set();
const referrerOrigin=(()=>{
  if(!document.referrer)return null;
  try{return new URL(document.referrer).origin;}catch{return null;}
})();
let validatedParentOrigin=null;
let suppressThemeEcho=false;
let suppressNimoEcho=false;
let coreBootAppMounted=false;

function isTrustedEmbedOrigin(origin){
  if(!origin||typeof origin!=='string'||origin==='null')return false;
  if(origin===window.location.origin||customAllowedOrigins.has(origin))return true;
  let parsed;
  try{parsed=new URL(origin);}catch{return false;}
  const host=parsed.hostname.toLowerCase();
  if(host==='localhost'||host==='127.0.0.1')return parsed.protocol==='http:'||parsed.protocol==='https:';
  if(parsed.protocol!=='https:')return false;
  if(referrerOrigin&&origin===referrerOrigin)return true;
  if(/\.(vercel\.app|github\.io|netlify\.app|pages\.dev)$/.test(host))return true;
  if(/(manav|portfolio|arcade|nimo)/.test(host))return true;
  return false;
}

if(referrerOrigin&&isTrustedEmbedOrigin(referrerOrigin)){
  validatedParentOrigin=referrerOrigin;
}

function postToPortfolio(type,payload={},allowHandshakeFallback=false){
  if(!isIframe||!window.parent||window.parent===window)return false;
  const targetOrigin=validatedParentOrigin||(allowHandshakeFallback?'*':null);
  if(!targetOrigin)return false;
  try{
    window.parent.postMessage({type,source:'ARCADE-OS',version:'2.4.0',timestamp:Date.now(),...payload},targetOrigin);
    return true;
  }catch{
    return false;
  }
}

function launchCoreApp(rawId,options={}){
  const clean=String(rawId||'').trim().toLowerCase();
  const resolvedId=APP_ALIASES[clean]||clean;
  if(!resolvedId||!AppRegistry.has(resolvedId))return{launched:false,appId:resolvedId||null};
  if((resolvedId==='developer'||resolvedId==='overdrive')&&!window.ArcadeOS?.cheats?.authorized){
    return{launched:false,appId:resolvedId,error:'NIMO authorization required'};
  }
  if(!options.keepChrome){
    activateCoreEmbedMode(options.bg||initialEmbedBg);
  }
  layer.querySelectorAll('.os-window[data-app]').forEach(win=>{
    if(win.dataset.app!==resolvedId)destroyWindow(win);
  });
  (window.ArcadeOS?.openApp||openApp)(resolvedId);
  if(options.autoStart&&GAME_LIST.includes(resolvedId)){
    window.setTimeout(()=>window.ArcadeOS?.controls?.start?.(resolvedId),35);
  }
  return{launched:true,appId:resolvedId,coreMode:isCoreEmbed};
}

function mountInitialCoreAppIfNeeded(){
  if(!isCoreEmbed||coreBootAppMounted||!initialEmbedApp)return;
  const target=APP_ALIASES[initialEmbedApp]||initialEmbedApp;
  if(!AppRegistry.has(target))return;
  coreBootAppMounted=true;
  launchCoreApp(target,{autoStart:initialAutoStart,bg:initialEmbedBg});
}

function buildReadyPayload(){
  const prog=readProgressionState();
  return{
    embedded:isIframe,
    coreMode:isCoreEmbed,
    activeApp:document.body.dataset.activeApp||initialEmbedApp||null,
    uiSkin:getCurrentUiSkin(),
    theme:Storage.get('theme','')||'cyan',
    nimoAuthorized:Boolean(window.ArcadeOS?.cheats?.authorized),
    overdriveEnabled:Boolean(window.ArcadeOS?.cheats?.enabled),
    progression:{xp:prog.xp,level:prog.level,unlockedAchievements:prog.unlockedAchievements,unlockedSkins:prog.unlockedSkins},
    apps:[...AppRegistry.keys()]
  };
}

function scheduleEmbedReady(){
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    mountInitialCoreAppIfNeeded();
    if(isIframe)postToPortfolio('ARCADE_READY',buildReadyPayload(),true);
  }));
}

window.addEventListener('message',event=>{
  if(!isIframe||event.source!==window.parent||event.source===window)return;
  const data=event.data;
  if(!data||typeof data!=='object'||typeof data.type!=='string')return;
  if(data.type.startsWith('arcade:sdk:'))return;
  if(!isTrustedEmbedOrigin(event.origin))return;

  validatedParentOrigin=event.origin;
  const payload=data.payload&&typeof data.payload==='object'?data.payload:data;

  if(data.type==='ARCADE_READY'||data.type==='ARCADE_PING'||data.type==='ARCADE_INIT'){
    postToPortfolio('ARCADE_READY',buildReadyPayload());
    return;
  }

  if(data.type==='ARCADE_LAUNCH_APP'){
    const targetApp=payload.appId||payload.app||payload.game||payload.id||'';
    const keepChrome=payload.mode==='desktop'||payload.keepChrome===true;
    const res=launchCoreApp(targetApp,{
      keepChrome,
      autoStart:Boolean(payload.autoStart),
      bg:payload.bg||initialEmbedBg
    });
    postToPortfolio('ARCADE_APP_LAUNCHED',res);
    return;
  }

  if(data.type==='ARCADE_SYNC_THEME'){
    suppressThemeEcho=true;
    try{
      const rawRemoteSkin=payload.uiSkin??payload.skin??(['classic-retro','retro','cabinet','dmg-handheld','synth-gold','nimo-matrix'].includes(String(payload.theme||'').toLowerCase())?payload.theme:undefined);
      if(rawRemoteSkin!==undefined){
        const nextSkin=applyUiSkin(rawRemoteSkin,false,{force:Boolean(payload.forceSkin)});
        SystemBus.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'uiSkin',value:nextSkin,remote:true}}));
      }
      if(payload.theme!==undefined&&!['classic-retro','classic','retro','80s','cabinet'].includes(String(payload.theme||'').toLowerCase())){
        const nextTheme=applyThemeClass(payload.theme,true);
        const sel=document.querySelector('[data-setting-theme]');
        if(sel)sel.value=nextTheme;
        SystemBus.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'theme',value:nextTheme,remote:true}}));
      }
      if(typeof payload.accent==='string'&&/^#[0-9a-fA-F]{3,8}$/.test(payload.accent.trim())){
        document.documentElement.style.setProperty('--cyan',payload.accent.trim());
      }
      if(typeof payload.reduceMotion==='boolean'){
        document.body.classList.toggle('reduce-motion',payload.reduceMotion);
        Storage.set('reduceMotion',payload.reduceMotion);
      }
      if(typeof payload.crtEffects==='boolean'){
        document.body.classList.toggle('crt-effects',payload.crtEffects);
        Storage.set('crtEffects',payload.crtEffects);
      }
    }finally{
      suppressThemeEcho=false;
    }
    return;
  }

  if(data.type==='ARCADE_NIMO_AUTH'){
    suppressNimoEcho=true;
    try{
      const cheats=window.ArcadeOS?.cheats;
      if(payload.authorized===false||payload.revoke===true){
        cheats?.revokeAuthorization?.();
        postToPortfolio('ARCADE_NIMO_AUTH',{authorized:false,code:null});
      }else{
        const authResult=cheats?.authorizeFromNimo?.({fromBridge:true});
        if(payload.enableOverdrive)cheats?.enable?.();
        if(payload.openOverdrive)(window.ArcadeOS?.openApp||openApp)('overdrive');
        else if(payload.openDeveloper)(window.ArcadeOS?.openApp||openApp)('developer');
        postToPortfolio('ARCADE_NIMO_AUTH',{
          authorized:Boolean(cheats?.authorized),
          code:authResult?.code||cheats?.sessionCode||null
        });
      }
    }finally{
      suppressNimoEcho=false;
    }
  }
});

SystemBus.addEventListener('game:started',e=>{
  clearGameToasts();
  const id=e.detail?.id;
  const win=id?layer.querySelector(`.os-window[data-app="${id}"]`):null;
  if(win&&!sessionStartAwarded.has(win)){
    sessionStartAwarded.add(win);
    recordGameStartProgression(id,null,e);
  }
});
SystemBus.addEventListener('game:start',e=>{
  clearGameToasts();
  const id=e.detail?.id;
  const win=id?layer.querySelector(`.os-window[data-app="${id}"]`):null;
  if(win&&!sessionStartAwarded.has(win)){
    sessionStartAwarded.add(win);
    recordGameStartProgression(id,null,e);
  }
});
SystemBus.addEventListener('game:restarted',clearGameToasts);
SystemBus.addEventListener('game:resumed',clearGameToasts);
SystemBus.addEventListener('app:closed',event=>{
  if(GAME_LIST.includes(event.detail?.id))clearGameToasts();
});

const handleScoreEvent=event=>{
  const detail=event?.detail;
  const id=detail?.id;
  const score=Math.max(0,Number(detail?.score||0));
  recordGameScoreProgression(detail,event);
  nativeSetTimeout(syncTopbarSkinControls,0);
  if(!isIframe||event?.currentTarget!==SystemBus)return;
  const fairPlay=!window.ArcadeOS?.cheats?.shouldBlockScore?.()&&detail?.devInjected!==true;
  const prevScores=Storage.get('scores',{});
  const prevBest=Number(prevScores[id]||0);
  const highScore=fairPlay?Math.max(prevBest,score):prevBest;
  postToPortfolio('ARCADE_SCORE_EVENT',{
    gameId:id,
    score,
    highScore,
    isNewHighScore:fairPlay&&score>prevBest,
    fairPlay
  });
};

SystemBus.addEventListener('game:score',handleScoreEvent);
window.addEventListener('game:score',handleScoreEvent);
window.addEventListener('game:start',e=>{
  const id=e.detail?.id;
  const win=id?layer.querySelector(`.os-window[data-app="${id}"]`):null;
  if(win&&!sessionStartAwarded.has(win)){
    sessionStartAwarded.add(win);
    recordGameStartProgression(id,null,e);
  }
});

SystemBus.addEventListener('pacman:ghost-hunter',()=>{
  grantProgression({achievementIds:['ghost_hunter']});
});

SystemBus.addEventListener('nimo:override-authorized',event=>{
  grantProgression({achievementIds:['root_access_granted']});
  if(!isIframe||suppressNimoEcho)return;
  postToPortfolio('ARCADE_NIMO_AUTH',{authorized:true,code:event.detail?.code||null});
});

SystemBus.addEventListener('settings:changed',event=>{
  syncTopbarSkinControls();
  if(!isIframe||suppressThemeEcho)return;
  if((event.detail?.key==='theme'||event.detail?.key==='uiSkin')&&!event.detail?.remote){
    postToPortfolio('ARCADE_SYNC_THEME',{
      theme:Storage.get('theme','')||'cyan',
      uiSkin:getCurrentUiSkin()
    });
  }
});

const EmbedBridge=Object.freeze({
  isEmbedded,
  get isCoreEmbed(){return isCoreEmbed},
  isTrustedOrigin:isTrustedEmbedOrigin,
  getParentOrigin:()=>validatedParentOrigin,
  allowOrigin:origin=>{if(typeof origin==='string'&&origin)customAllowedOrigins.add(origin);},
  enableCoreMode:bg=>activateCoreEmbedMode(bg),
  launchApp:(appId,opts)=>launchCoreApp(appId,opts),
  send:(type,payload={})=>postToPortfolio(type,payload),
  announceReady:()=>{
    mountInitialCoreAppIfNeeded();
    return postToPortfolio('ARCADE_READY',buildReadyPayload(),true);
  }
});

const ProgressionService=Object.freeze({
  getState:readProgressionState,
  getSkins:()=>SKIN_CATALOG.map(s=>({...s,unlocked:isSkinUnlocked(s.id)})),
  getAchievements:()=>{
    const st=readProgressionState();
    return ACHIEVEMENTS_CATALOG.map(a=>({
      ...a,
      unlocked:st.unlockedAchievements.includes(a.id),
      illegal:st.illegalAchievements.includes(a.id)
    }));
  },
  isSkinUnlocked,
  recordStart:recordGameStartProgression,
  recordScore:recordGameScoreProgression,
  unlockMaxLevelDevOverride,
  grant:grantProgression,
  syncTopbar:()=>syncTopbarProgression(),
  reset:()=>{
    const clean=writeProgressionState(defaultProgressionState());
    applyUiSkin('neon',true);
    broadcastProgression(clean,[],[]);
    return clean;
  }
});

if(localStorage.getItem('arcadeos:uiSkin')===null){
  Storage.set('uiSkin','neon');
}
const bootSkin=hasUrlSkinOverride
  ?normalizeSkinId(initialUrlSkin)
  :normalizeSkinId(Storage.get('uiSkin','neon'));
applyUiSkin(bootSkin,false,{force:hasUrlSkinOverride&&bootSkin==='classic-retro'});
applyThemeClass(initialUrlTheme!==null?initialUrlTheme:Storage.get('theme',''),false);
syncTopbarProgression();
if(Storage.get('reduceMotion',false))document.body.classList.add('reduce-motion');
if(Storage.get('crtEffects',false))document.body.classList.add('crt-effects');

window.ArcadeOS=Object.assign(window.ArcadeOS||{},{
  openApp,
  registerApp,
  registry:AppRegistry,
  bus:SystemBus,
  storage:Storage,
  toast,
  clearGameToasts,
  applyTheme:applyThemeClass,
  applySkin:applyUiSkin,
  getSkin:getCurrentUiSkin,
  progression:ProgressionService,
  getAudioContext:getSharedAudioContext,
  unlockAudio:unlockSharedAudioContext,
  positionWindowSafely,
  embed:EmbedBridge
});
