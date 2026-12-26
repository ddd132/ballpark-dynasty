'use strict';
let working=false;
async function dataFile(name) {
  const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),25000);
  try {
    const res=await fetch('./data/'+name+'.json',{signal:ctrl.signal,mode:'same-origin',cache:'no-cache'});
    if(!res.ok)throw Error('HTTP '+res.status);
    return await res.json()
  } catch(err) {
    throw Error('讀取 '+name+' 失敗（'+(err.name==='AbortError'?'連線逾時':err.message)+'）')
  } finally { clearTimeout(timer) }
}
async function loadStartYear(year){
  const yr=Number(year)||1995;
  if(yr===1995)return null;
  if(!d.starts)d.starts={};
  if(d.starts[yr])return d.starts[yr];
  const snap=await dataFile('starts/start-'+yr);
  if(!snap||!Array.isArray(snap.players)||!snap.players.length)throw Error(yr+' 年歷史開局名單不完整');
  d.starts[yr]=snap;
  return snap
}
function showGame(){
  document.body.classList.remove('starting');
  $('launch').hidden=true;
  $('launch').classList.remove('lobbyReady')
}
async function startLeague(){
  const status=document.getElementById('progress'),hint=document.getElementById('hint');
  try {
    if(typeof Office==='undefined'||typeof render5!=='function'||typeof render!=='function')throw Error('遊戲程式載入不完整');
    status.textContent='讀取聯盟基礎資料…';
    globalThis.Season=await import('./season.js?v=5d9de420');
    const [talent,ranks,league]=await Promise.all(['talent','ranks','league'].map(dataFile));
    Growth.load(talent);Prospects.load(ranks);
    const {columns,counts,...meta}=league;
    let total=0;
    const parts=await Promise.all(counts.map(async(count,i)=>{
      const rows=await dataFile('players-'+i);
      if(rows.length!==count)throw Error('球員名單不完整');
      total+=count;
      if(!status.dataset.failed)status.textContent='已讀取 '+total.toLocaleString('en-US')+' / 5,694 名基礎球員';
      return rows.map(row=>Array.isArray(row)?Object.fromEntries(columns.map((key,j)=>[key,row[j]])):row)
    }));
    if(total!==5694||Object.keys(meta.teams).length!==28)throw Error('開季資料不完整');
    d={...meta,players:parts.flat(),intake:{},classes:{},starts:{}};
    if(location.search==='?layout-test=1'){
      w=O.start(d);
      O.validate(w);
      render();
      showGame();
      return
    }
    status.textContent='正在讀取本機存檔清單…';
    await Progress.lobby()
  } catch(err){
    status.dataset.failed='true';
    status.textContent='無法啟動王朝模式';
    hint.textContent=err.message+'。請檢查網路後重新載入。';
    console.error(err)
  }
}
// Read the relevant intake block only when the GM advances to a new year.
// Failed downloads must never result in a season without that year's rookies.
async function simulate(action){
  if(working)return;
  working=true;
  $('busy-label').textContent=action.op==='playoffs'?'正在模擬季後賽…':action.op==='next'?'正在準備新球季…':action.op==='offseason'&&w.year>=2026?'正在結算 2026 球季與王朝總評…':'正在推進聯盟日曆…';
  $('busy').hidden=false;
  document.querySelector('header').inert=true;
  $('game').inert=true;
  try{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    const y=w.year;
    if(action.op==='next'&&y>=1995&&y<2026&&!d.intake[y]){
      const block=1995+Math.floor((y-1995)/4)*4;
      const data=await dataFile('intake-'+block);
      for(let i=block;i<block+4;i++){
        if(!Array.isArray(data[i])||!data[i].length)throw Error(i+' 年新秀資料不完整')
      }
      d.intake=data
    }
    const result=await calculate(action);
    if(action.manual&&result.season.post?.live){candidate=result;working=false;cmd('yes')}
    else preview(action,result)
  }catch(err){problem(err)}
  finally{
    $('busy').hidden=true;
    document.querySelector('header').inert=false;
    $('game').inert=false;
    working=false
  }
}
startLeague();

async function calculate(action){
 if(!['clock','playoffs'].includes(action.op)||typeof Worker==='undefined'||!globalThis.structuredClone)return O.commit(w,d,action);
 const end=Math.min(w.day+(action.days||0),O.rules(w.year).len);
 let worker;
 try{
  worker=new Worker('./simulate.js?v=bc639265');
  return await new Promise((resolve,reject)=>{
   worker.onerror=e=>{e.preventDefault();resolve(null)};
   worker.onmessage=({data})=>{
    if(data.failed)return reject(Error(data.failed));
    if(data.day!=null){$('busy-label').textContent='模擬賽事中　'+data.day+' / '+end+' 天';return}
    resolve(data.world)
   };
   worker.postMessage({world:w,model:d.model,action})
  })
 }finally{worker?.terminate()}
}

// A restored mobile tab may retain an older leaderboard. Never reload a live save.
(function watchVersion() {
  const notice = document.getElementById('versionNotice');
  const version = Number(document.querySelector('.ver')?.textContent.match(/^v(\d+)$/)?.[1]);
  if (!notice || !version) return;
  let checked = 0;
  async function check() {
    if (document.hidden || !notice.hidden || Date.now() - checked < 60000) return;
    checked = Date.now();
    try {
      const res = await fetch('./index.html?version-check=' + checked, { cache: 'no-store', mode: 'same-origin' });
      if (!res.ok) return;
      const latest = (await res.text()).match(/<small class="ver">v(\d+)<\/small>/);
      if (latest && Number(latest[1]) > version) notice.hidden = false;
    } catch { /* An offline session can continue without a version check. */ }
  }
  document.addEventListener('visibilitychange', check);
  window.addEventListener('pageshow', check);
  check();
})();
