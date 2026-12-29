import { buildMountain, PISTES, TOP_Z, END_Z } from '../src/js/mountain.js';
import { makeRider, step, wrap } from '../src/js/physics.js';
import { makeCrew, stepCrew, regroup } from '../src/js/crew.js';
import fs from 'fs';
let t0=performance.now(); const w=await buildMountain(); console.log('build ms',(performance.now()-t0).toFixed(0),'trees',w.trees.length,'rocks',w.rocks.length);
console.log('vertical',(w.sample(PISTES[0](TOP_Z),TOP_Z,{}).h-w.sample(PISTES[0](END_Z),END_Z,{}).h).toFixed(0));
for(const p of PISTES){let m=0,neg=0,r=[];for(let z=40;z<4100;z+=2){const s=w.sample(p(z),z,{});m=Math.max(m,-s.hz);if(s.hz>0)neg++;if(z%400==40)r.push((-s.hz).toFixed(2))}console.log('piste max grade',m.toFixed(2),'uphill m',neg*2,r.join(' '))}
// simulated player: carves piste 1 / piste 2 / between them
for (const [nm,line,swing] of [['piste',PISTES[0],.8],['piste2 fast',PISTES[1],.3],['slow',PISTES[0],1.2]]) {
 const p=makeRider(0,TOP_Z,w), crew=makeCrew(w), all=[p,...crew]; let t=0,ph=0,maxA=0,airs=0,was=0,rg=0; const gaps=crew.map(()=>[]); t0=performance.now();
 while(p.z<END_Z&&t<600){ ph+=p.speed/90*6.28/120; const L=12+p.speed; const want=Math.atan2(line(p.z+L)-p.x,L)+Math.sin(ph)*swing; const e=wrap(want-p.heading);
  step(p,{steer:Math.max(-1,Math.min(1,-e*2)),tuck:p.speed<5?1:0,brake:p.speed>24?1:0},w,1/120); maxA=Math.max(maxA,p.airTime); if(p.air&&!was)airs++; was=p.air;
  for(const c of crew){stepCrew(c,p,all,w,1/120); if(regroup(c,p,w))rg++;} t+=1/120; if((t*120|0)%120==0)crew.forEach((c,i)=>gaps[i].push(c.z-p.z)); if(!isFinite(p.x+crew[0].x+crew[1].x+crew[2].x))throw 'NaN'; }
 console.log(nm,'time',t.toFixed(0),'mean km/h',(4080/t*3.6).toFixed(0),'falls',p.falls,'airs',airs,'longest',maxA.toFixed(2),'| regroups',rg,'cpu ms/s',((performance.now()-t0)/t).toFixed(1));
 crew.forEach((c,i)=>{const g=gaps[i].slice().sort((a,b)=>a-b),q=f=>g[f*(g.length-1)|0].toFixed(0);console.log('  ',c.crew.name,'falls',c.falls,'gap p5/50/95',q(.05),q(.5),q(.95))});
}
