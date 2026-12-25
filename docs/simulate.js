'use strict';
importScripts('./international.js?v=400df870','./development.js?v=bdfd4b95','./farm.js?v=5788e465','./prospects.js?v=aa13d2e7','./career.js?v=c7946145','./management.js?v=f3547b11','./amateur.js?v=5d3bd74b','./hall.js?v=fa3cb2f4','./market.js?v=d050dc4b','./exchange.js?v=ec28d7af','./negotiations.js?v=97bd847f','./office.js?v=e1ce48d0');
self.onmessage=async({data:{world,model,action}})=>{
 try {
  const [talent,ranks]=await Promise.all(['talent','ranks'].map(k=>fetch('./data/'+k+'.json').then(r=>r.json())));
  Growth.load(talent);Prospects.load(ranks);
  self.Season=await import('./season.js?v=5d9de420');
  const progress=(day,len)=>{if(day%4===0||day===len)postMessage({day})};
  postMessage({world:Office.commit(world,{model,progress},action)})
 }catch(error){postMessage({failed:error.message})}
};
