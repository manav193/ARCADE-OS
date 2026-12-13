export function installCheatScoreGuard(ArcadeOS){
  if(!ArcadeOS||ArcadeOS.cheatScoreGuardInstalled)return;
  const storage=ArcadeOS.storage;
  const originalSet=storage.set.bind(storage);

  const isTamperedScore=(detail=null)=>{
    if(detail?.devInjected===true||detail?.tampered===true)return true;
    return Boolean(ArcadeOS.cheats?.shouldBlockScore?.());
  };

  storage.set=(key,value)=>{
    if(key==='progression'){
      return originalSet(key,value);
    }
    if(key==='scores'&&ArcadeOS.cheats?.shouldBlockScore?.()){
      try{sessionStorage.setItem('arcadeos:developer:scores',JSON.stringify(value));}catch{}
      ArcadeOS.bus?.dispatchEvent(new CustomEvent('cheat:score-isolated',{detail:{scores:value}}));
      return;
    }
    return originalSet(key,value);
  };

  ArcadeOS.cheatScoreGuardInstalled=true;
  if(ArcadeOS.services){
    ArcadeOS.services.scoreGuard={
      isTamperedScore,
      getIsolatedScores(){
        try{return JSON.parse(sessionStorage.getItem('arcadeos:developer:scores')||'{}')}catch{return{}}
      }
    };
  }
}
