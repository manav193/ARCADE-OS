import { installGameControls } from './game-controls.js';
import { installNimoOverdrive } from './nimo-overdrive.js';
import { installCheatScoreGuard } from './cheat-score-guard.js';

const GAME_MUSIC={
  pacman:{name:'Maze Fever',bpm:138,wave:'square',bass:[48,55,60,55,50,57,62,57],lead:[72,84,79,76,84,79,76,72]},
  snake:{name:'Neon Circuit',bpm:132,wave:'square',bass:[45,45,52,45,57,52,48,43],lead:[69,72,76,72,69,67,64,67]},
  breakout:{name:'Brick Pulse',bpm:124,wave:'triangle',bass:[40,40,47,47,43,43,38,38],lead:[64,67,71,67,62,67,69,67]},
  pong:{name:'Digital Rally',bpm:142,wave:'square',bass:[38,45,38,45,41,48,41,48],lead:[74,71,69,71,76,71,69,67]},
  blockdrop:{name:'Stack Protocol',bpm:116,wave:'triangle',bass:[43,50,47,50,43,50,45,52],lead:[67,71,74,71,67,69,71,74]},
  voidinvaders:{name:'Void March',bpm:108,wave:'sawtooth',bass:[33,33,36,31,33,38,36,31],lead:[57,60,64,60,55,60,62,55]},
  vectordrift:{name:'Vector Horizon',bpm:150,wave:'triangle',bass:[36,43,48,43,38,45,50,45],lead:[72,76,79,76,74,77,81,77]}
};

export function installArcadeMusic(ArcadeOS){
  if(!ArcadeOS||ArcadeOS.music)return;
  const {bus,storage,registerApp}=ArcadeOS;
  const service=createMusicService(storage,ArcadeOS);
  ensureControlStyles();
  ensureOverdriveStyles();

  registerApp({
    id:'music',
    icon:'♪',
    title:'ARCADE MUSIC',
    name:'Music Mixer',
    description:'Per-game procedural soundtrack and volume controls',
    render:()=>renderMixer(service)
  });

  bus.addEventListener('app:closed',event=>{
    const id=event.detail?.id;
    if(GAME_MUSIC[id])service.stop(id);
  });
  bus.addEventListener('game:score',event=>{
    const id=event.detail?.id;
    if(GAME_MUSIC[id])service.stop(id,true);
  });
  bus.addEventListener('settings:changed',event=>{
    const key=event.detail?.key;
    const val=event.detail?.value;
    if(key==='masterVolume'){
      const pct=Math.max(0,Math.min(100,Number(val)||0));
      service.setMasterPercent(pct);
    }else if(key==='sfxEnabled'){
      service.setSfxEnabled(Boolean(val));
    }else if(key==='musicEnabled'){
      service.setEnabled(Boolean(val));
    }else if(key==='sound'){
      service.setSfxEnabled(Boolean(val));
      service.setEnabled(Boolean(val));
    }
    const mixerWin=document.querySelector('.os-window[data-app="music"]');
    if(mixerWin)refreshMixer(mixerWin,service);
  });

  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&service.activeGame)service.stop(service.activeGame,true);
  });

  document.addEventListener('click',event=>{
    const restart=event.target.closest('[data-restart-game],[data-exp-restart]');
    if(restart){
      const id=restart.dataset.restartGame||restart.dataset.expRestart;
      const win=restart.closest('.os-window');
      if(GAME_MUSIC[id]&&win&&!win.classList.contains('is-paused')){
        window.setTimeout(()=>service.play(id),0);
      }
    }
    if(event.target.closest('[data-music-toggle]')){
      const next=!service.enabled;
      service.setEnabled(next);
      bus.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'musicEnabled',value:next}}));
      refreshMixer(event.target.closest('.os-window'),service);
    }
    if(event.target.closest('[data-music-sfx-toggle]')){
      const next=!service.sfxEnabled;
      service.setSfxEnabled(next);
      bus.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'sfxEnabled',value:next}}));
      if(next)service.playSfx('confirm');
      refreshMixer(event.target.closest('.os-window'),service);
    }
    if(event.target.closest('[data-music-stop]')){
      service.stop();
      refreshMixer(event.target.closest('.os-window'),service);
    }
    const preview=event.target.closest('[data-music-preview]');
    if(preview){
      service.play(preview.dataset.musicPreview,true);
      refreshMixer(event.target.closest('.os-window'),service);
    }
  });

  document.addEventListener('input',event=>{
    if(!event.target.matches('[data-music-volume]'))return;
    const pct=Math.max(0,Math.min(100,Number(event.target.value)||0));
    service.setMasterPercent(pct);
    const value=event.target.closest('.setting')?.querySelector('[data-music-volume-value]');
    if(value)value.textContent=`${pct}%`;
    bus.dispatchEvent(new CustomEvent('settings:changed',{detail:{key:'masterVolume',value:pct}}));
  });

  ArcadeOS.music=service;
  if(ArcadeOS.services)ArcadeOS.services.music=service;
  installGameControls(ArcadeOS);
  installNimoOverdrive(ArcadeOS);
  installCheatScoreGuard(ArcadeOS);
  ArcadeOS.embed?.announceReady?.();
}

function createMusicService(storage,ArcadeOS){
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  let context=null,master=null,timer=null,previewTimer=null,activeGame=null,step=0;
  let enabled=storage.get('musicEnabled',true);
  let sfxEnabled=storage.get('sfxEnabled',storage.get('sound',true));
  const initialPct=(()=>{
    const storedPct=storage.get('masterVolume',null);
    if(typeof storedPct==='number'&&Number.isFinite(storedPct))return Math.max(0,Math.min(100,storedPct));
    const legacy=Number(storage.get('musicVolume',0.16));
    return Math.max(0,Math.min(100,Math.round((legacy/0.4)*100)));
  })();
  let volume=Math.max(0,Math.min(0.4,(initialPct/100)*0.4));

  if(ArcadeOS.audio){
    ArcadeOS.audio.setEnabled(Boolean(sfxEnabled));
    ArcadeOS.audio.setVolume?.(initialPct/100);
  }

  function getSharedCtx(){
    if(!AudioContextClass)return null;
    if(typeof ArcadeOS?.getAudioContext==='function')return ArcadeOS.getAudioContext();
    if(!window.__arcadeSharedAudioCtx||window.__arcadeSharedAudioCtx.state==='closed'){
      window.__arcadeSharedAudioCtx=new AudioContextClass();
    }
    return window.__arcadeSharedAudioCtx;
  }

  function ensure(){
    const shared=getSharedCtx();
    if(!shared)return null;
    if(context!==shared||!master){
      context=shared;
      master=context.createGain();
      master.gain.value=volume;
      master.connect(context.destination);
    }
    if(context.state==='suspended')context.resume().catch(()=>{});
    return context;
  }

  function note(midi,start,duration,type,gain){
    const ctx=ensure();
    if(!ctx||!master)return;
    const osc=ctx.createOscillator(),env=ctx.createGain();
    osc.type=type;
    osc.frequency.value=440*Math.pow(2,(midi-69)/12);
    env.gain.setValueAtTime(.0001,start);
    env.gain.exponentialRampToValueAtTime(gain,start+.015);
    env.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(env).connect(master);
    osc.start(start);
    osc.stop(start+duration+.03);
  }

  async function schedule(){
    if(!enabled||!activeGame||!GAME_MUSIC[activeGame]||document.hidden)return;
    const ctx=ensure();
    if(!ctx)return;
    if(ctx.state==='suspended'){
      try{await ctx.resume();}catch{return;}
    }
    if(!enabled||!activeGame||!GAME_MUSIC[activeGame])return;
    const track=GAME_MUSIC[activeGame];
    const speed=window.ArcadeOS?.cheats?.getSpeedScale?.()||1;
    const beat=(60/track.bpm)/speed;
    const now=ctx.currentTime+.025;
    const index=step%track.bass.length;
    note(track.bass[index],now,beat*.78,'triangle',.18);
    note(track.lead[index],now+beat*.5,beat*.34,track.wave,.075);
    if(index%2===0)note(track.bass[index]+12,now,beat*.12,'square',.025);
    step++;
  }

  function play(gameId,preview=false){
    if(!GAME_MUSIC[gameId])return;
    window.clearInterval(timer);
    window.clearTimeout(previewTimer);
    activeGame=gameId;
    step=0;
    if(!enabled||volume<=0.0005)return;
    const ctx=ensure();
    if(master&&ctx){
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(volume,ctx.currentTime,.02);
    }
    schedule();
    const speed=window.ArcadeOS?.cheats?.getSpeedScale?.()||1;
    timer=window.setInterval(schedule,((60/GAME_MUSIC[gameId].bpm)*1000)/speed);
    if(preview){
      previewTimer=window.setTimeout(()=>{if(activeGame===gameId)stop(gameId,true);},8000);
    }
    storage.set('lastMusicTrack',gameId);
  }

  function stop(gameId=null,fade=false){
    if(gameId&&activeGame!==gameId)return;
    window.clearInterval(timer);
    window.clearTimeout(previewTimer);
    timer=null;
    previewTimer=null;
    if(fade&&master&&context){
      const now=context.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(master.gain.value,.0001),now);
      master.gain.exponentialRampToValueAtTime(.0001,now+.26);
      window.setTimeout(()=>{if(master)master.gain.value=volume;},300);
    }
    activeGame=null;
  }

  function setEnabled(value){
    enabled=Boolean(value);
    storage.set('musicEnabled',enabled);
    if(!enabled)stop();
  }

  function setSfxEnabled(value){
    sfxEnabled=Boolean(value);
    storage.set('sfxEnabled',sfxEnabled);
    ArcadeOS.audio?.setEnabled(sfxEnabled);
  }

  function setVolume(value){
    volume=Math.max(0,Math.min(1,Number(value)||0));
    storage.set('musicVolume',volume);
    if(master&&context)master.gain.setTargetAtTime(volume,context.currentTime,.03);
  }

  function setMasterPercent(pct){
    const clamped=Math.max(0,Math.min(100,Math.round(Number(pct)||0)));
    storage.set('masterVolume',clamped);
    setVolume((clamped/100)*0.4);
    ArcadeOS.audio?.setVolume?.(clamped/100);
  }

  function getMasterPercent(){
    const s=storage.get('masterVolume',null);
    if(typeof s==='number'&&Number.isFinite(s))return Math.max(0,Math.min(100,Math.round(s)));
    return Math.max(0,Math.min(100,Math.round((volume/0.4)*100)));
  }

  let wakaToggle=0;

  async function playPacSfx(kind='waka'){
    const sfxAllowed=storage.get('sfxEnabled',storage.get('sound',true));
    const pct=getMasterPercent();
    if(!sfxAllowed||pct<=0)return false;
    const ctx=getSharedCtx();
    if(!ctx)return false;
    if(ctx.state==='suspended'){
      try{await ctx.resume();}catch{return false;}
    }
    const volScale=Math.max(0.05,Math.min(1,pct/100));
    const sweep=(f1,f2,dur,wave='triangle',gain=0.13,delay=0)=>{
      const t0=ctx.currentTime+0.004+delay;
      const osc=ctx.createOscillator();
      const amp=ctx.createGain();
      osc.type=wave;
      osc.frequency.setValueAtTime(f1,t0);
      if(f2&&f2!==f1)osc.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t0+dur);
      amp.gain.setValueAtTime(0.0001,t0);
      amp.gain.linearRampToValueAtTime(Math.min(0.3,gain*volScale),t0+0.008);
      amp.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
      osc.connect(amp).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0+dur+0.02);
    };

    if(kind==='waka'){
      wakaToggle^=1;
      if(wakaToggle)sweep(250,440,0.055,'triangle',0.14,0);
      else sweep(440,250,0.055,'triangle',0.14,0);
      return true;
    }
    if(kind==='power'){
      sweep(300,660,0.09,'square',0.13,0);
      sweep(440,880,0.12,'triangle',0.14,0.07);
      return true;
    }
    if(kind==='siren'){
      sweep(480,620,0.07,'sine',0.065,0);
      sweep(620,480,0.07,'sine',0.065,0.07);
      return true;
    }
    if(kind==='ghostchomp'){
      sweep(260,980,0.14,'square',0.15,0);
      sweep(1180,1480,0.09,'triangle',0.14,0.12);
      return true;
    }
    if(kind==='fruit'){
      sweep(587.33,587.33,0.055,'square',0.13,0);
      sweep(880,880,0.055,'square',0.13,0.055);
      sweep(1174.66,1318.5,0.11,'triangle',0.15,0.11);
      return true;
    }
    if(kind==='pacdeath'){
      [520,440,360,280,200].forEach((f,i)=>sweep(f,f*0.76,0.075,'sawtooth',0.13,i*0.07));
      sweep(190,110,0.14,'square',0.14,0.38);
      return true;
    }
    if(kind==='stageclear'){
      [[523.25,0],[659.25,.07],[783.99,.14],[659.25,.21],[783.99,.28],[1046.5,.36]].forEach(([f,d],i)=>{
        sweep(f,f,i===5?0.18:0.065,i===5?'triangle':'square',0.14,d);
      });
      return true;
    }
    ArcadeOS.audio?.play(kind);
    return true;
  }

  function playSfx(sound='confirm'){
    if(['waka','power','siren','ghostchomp','fruit','pacdeath','stageclear'].includes(sound)){
      return playPacSfx(sound);
    }
    if(!sfxEnabled)return;
    ArcadeOS.audio?.play(sound);
  }

  return{
    supported:Boolean(AudioContextClass),
    get context(){return getSharedCtx()},
    get enabled(){return enabled},
    get sfxEnabled(){return sfxEnabled},
    get volume(){return volume},
    get masterPercent(){return getMasterPercent()},
    get activeGame(){return activeGame},
    tracks:GAME_MUSIC,
    play,
    stop,
    playSfx,
    playPacSfx,
    setEnabled,
    setSfxEnabled,
    setVolume,
    setMasterPercent
  };
}

function renderMixer(service){
  const pct=service.masterPercent;
  return `<div class="music-shell"><div class="system-panel__hero"><span>PROCEDURAL AUDIO</span><strong>Arcade Music Mixer</strong><small>Original synthesized chiptune loops and SFX generated locally with Web Audio.</small></div><div class="settings-list"><div class="setting"><div><strong>Background music</strong><small>${service.supported?'Play a unique loop for every game':'Web Audio is unavailable'}</small></div><button type="button" data-music-toggle>${service.enabled?'DISABLE':'ENABLE'}</button></div><div class="setting"><div><strong>Chiptune SFX</strong><small>Synthesized game collision, score and UI tones</small></div><button type="button" data-music-sfx-toggle>${service.sfxEnabled?'DISABLE':'ENABLE'}</button></div><div class="setting"><div><strong>Master volume</strong><small data-music-volume-value>${pct}%</small></div><input type="range" min="0" max="100" value="${pct}" data-music-volume></div><div class="setting"><div><strong>Now playing</strong><small>${service.activeGame?GAME_MUSIC[service.activeGame].name:'No active game soundtrack'}</small></div><button type="button" data-music-stop>STOP</button></div></div><div class="music-track-grid">${Object.entries(GAME_MUSIC).map(([id,track])=>`<article><span>${track.bpm} BPM</span><strong>${track.name}</strong><small>${label(id)}</small><button type="button" data-music-preview="${id}">PREVIEW</button></article>`).join('')}</div></div>`;
}

function refreshMixer(win,service){
  const host=win?.querySelector('.window-content');
  if(host)host.innerHTML=renderMixer(service);
}
function ensureControlStyles(){if(document.querySelector('link[data-game-controls-css]'))return;const link=document.createElement('link');link.rel='stylesheet';link.href='./game-controls.css';link.dataset.gameControlsCss='';document.head.appendChild(link)}
function ensureOverdriveStyles(){if(document.querySelector('link[data-nimo-overdrive-css]'))return;const link=document.createElement('link');link.rel='stylesheet';link.href='./nimo-overdrive.css';link.dataset.nimoOverdriveCss='';document.head.appendChild(link)}
function label(id){return id.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^(.)/,value=>value.toUpperCase())}
