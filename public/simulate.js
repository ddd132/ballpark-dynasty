'use strict';
importScripts('./international.js?v=398793e0','./development.js?v=bb4fccf3','./farm.js?v=5788e465','./prospects.js?v=aa13d2e7','./career.js?v=c7946145','./management.js?v=f11b7db4','./amateur.js?v=0b1f4ec9','./hall.js?v=f0ff1d03','./market.js?v=d050dc4b','./exchange.js?v=ec28d7af','./negotiations.js?v=99aa6e4b','./office.js?v=40a1f513');
self.onmessage=async({data:{world,model,action}})=>{
 try {
  const [talent,ranks]=await Promise.all(['talent','ranks'].map(k=>fetch('./data/'+k+'.json').then(r=>r.json())));
  Growth.load(talent);Prospects.load(ranks);
  self.Season=await import('./season.js?v=efb89402');
  const progress=(day,len)=>{if(day%4===0||day===len)postMessage({day})};
  postMessage({world:Office.commit(world,{model,progress},action)})
 }catch(error){postMessage({failed:error.message})}
};
