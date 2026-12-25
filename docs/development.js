// The only consumer of career peak estimates. Scouting and bids use current skills and published ranks.
const Development=(()=>{
 const data=typeof require==='function'?require('./data/talent.json'):null;
 const limit=(n,a=20,b=80)=>Math.max(a,Math.min(b,n));
 let db=data;
 function load(input){db=input}
 function env(y){return db.env[Math.min(2026,y)]||db.env[1995]}
 function initialize(s,q){
  const u=s.units[0],prior=db.prior[s.pid+u.r];
  const offset=q.level<7?(7-q.level)*2+3:0;
  u.v=u.v.map((x,i)=>{
   if(prior&&i<6)return limit(.88*prior[i]+.12*x);
   const base=i>=4?u.mu[i]:u.mu[i]-offset;
   return limit(base+.37*(x-u.mu[i]))
  });
  if(prior&&u.r==='P')u.mu[4]=u.v[4];

 }
 function grow(s,u,avg,tags,major){
  const peak=db.peaks[s.pid+u.r],pitch=u.r==='P',age=s.age+1;
  if(s.pid>=100000000)return;
  const start=peak?.[0]??25;
  const ramp=limit((age-start+4)/4,0,1);
  const leap=peak&&age===start;
  const previous=u.v.slice();
  for(let i=0;i<u.v.length;i++){
   const max=peak?peak[i+1]:i>=4?limit(u.mu[i],32,62):limit(41+(u.mu[i]-40)*.30,35,47);
   const decline=Math.max(0,age-Math.max(start+3,30))*(i===4&&!pitch?1.95:1.12);
   const goal=limit(max-decline);
   const approach=leap?.83:ramp===1?.45:.025+.29*ramp**2;
   const room=peak?limit(goal*1.09):max;
   const updated=u.v[i]+(goal-u.v[i])*approach-(major?.7:0);
   // Do not expose a low ceiling to scouts by erasing an early high grade overnight.
   u.v[i]=limit(updated,20,Math.max(room,avg[i]-4));
  }
  if(pitch&&ramp===1)u.mu[4]=u.v[4];
  if(leap&&u.v.some((v,i)=>i<4&&v-previous[i]>=4))tags.push('大器晚成');
 }
 // Calibrate starting skills for non-1995 start years using the same peak/age curve.
 function calibrate(s,q){
  if(s.pid>=100000000)return;
  const age=q.age+1,lvl=q.level||1;
  for(const u of s.units){
   const peak=db.peaks[s.pid+u.r],pitch=u.r==='P';
   const start=peak?.[0]??25;
   const ramp=limit((age-start+4)/4,0,1);
   const minorPenalty=lvl<7?(7-lvl)*2.1+2.5:0;
   for(let i=0;i<u.v.length;i++){
    if(peak){
     const max=peak[i+1];
     const decline=Math.max(0,age-Math.max(start+3,30))*(i===4&&!pitch?1.95:1.12);
     const goal=limit(max-decline);
     const noise=((Math.imul(s.key^(i*2654435761),1597334677)>>>0)%1000)/1000*4-2;
     const base=lvl>=7?(ramp>=1?goal:limit(goal-(1-ramp)*7)):limit(goal-minorPenalty-(1-ramp)*5);
     u.v[i]=limit(base+noise);
     u.mu[i]=u.v[i];
     u.ceiling[i]=limit(Math.max(u.v[i],max));
    }else if(lvl>=7){
     const base=i>=4?u.mu[i]:44;
     u.v[i]=limit(base+(u.v[i]-u.mu[i])*.5);
     u.mu[i]=u.v[i];
    }
   }
   if(pitch){
    if(peak&&peak[5]>=49)u.mu[4]=Math.max(49,u.v[4]);
    else if(q.starts>=0.5)u.mu[4]=Math.max(52,u.v[4]);
    else u.mu[4]=Math.min(44,u.v[4]);
   }
   u.initial=u.v.reduce((acc,x,i)=>acc+x*(pitch?[.35,.27,.18,.10,.04,.04,.01,.01][i]:[.19,.14,.24,.19,.055,.035,.10,.05][i]),0);
  }
 }
 // Recover a missing position from the primary role only, without exporting the peak.
 function primaryRole(id){return db.peaks[id+'B']?'B':db.peaks[id+'P']?'P':id%2?'B':'P'}
 return {load,env,initialize,grow,calibrate,primaryRole}
})();
if(typeof module==='object')module.exports=Development;
