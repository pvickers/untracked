import { World, NX, NZ, X0, Z0, CELL } from '../src/js/mountain.js';
import { makeRider, step } from '../src/js/physics.js';
const plane = (grade, snow) => { const H = new Float32Array(NX*NZ), s = new Uint8Array(NX*NZ*4);
  for (let j=0;j<NZ;j++) for (let i=0;i<NX;i++){ const k=j*NX+i; H[k]=2000-grade*j*CELL; s[k*4]=snow==='groom'?255:0; s[k*4+1]=snow==='wind'?255:0;} return new World(H,s); };
let bad=0; const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m); if(!c)bad++;};
const run=(w,T,f,v0=0)=>{const r=makeRider(0,0,w); if(v0){r.vz=v0;r.vy=-v0*.3} const log=[];for(let i=0;i<T*120;i++){step(r,f(i/120,r),w,1/120);log.push({...r,snow:null,s:null})}return log;};
const W={}; for(const s of ['groom','wind','powder']) W[s]=plane(.3,s);
for(const s in W){ const l=run(W[s],40,()=>({})); console.log(s,'straight-line top km/h',(l.at(-1).speed*3.6).toFixed(0),'tuck',(run(W[s],40,()=>({tuck:1})).at(-1).speed*3.6).toFixed(0));
  const c=run(W[s],1.6,()=>({steer:1}),15), e=c.at(-1); console.log('   hold 1.6s from 54km/h: heading',(e.heading*57.3).toFixed(0),'edge',(e.edge*57.3).toFixed(0),'peak load',Math.max(...c.map(r=>r.load)).toFixed(2),'skid',Math.max(...c.map(r=>r.skid)).toFixed(2),'km/h',(e.speed*3.6).toFixed(0));
  const h=run(W[s],4,()=>({steer:1}),24); console.log('   overheld 86km/h: peak skid',Math.max(...h.map(r=>r.skid)).toFixed(2));
  // linked turns
  let dir=1; const t=run(W[s],30,(t,r)=>{ if(-r.heading*dir>.95) dir=-dir; return {steer:dir}; },12);
  const tail=t.slice(1200), sw=tail.filter((r,i)=>i&&Math.sign(r.edge)!==Math.sign(tail[i-1].edge)).length;
  console.log('   linked: mean km/h',(tail.reduce((a,r)=>a+r.speed,0)/tail.length*3.6).toFixed(0),'turns/20s',sw,'x range',(Math.max(...tail.map(r=>r.x))-Math.min(...tail.map(r=>r.x))).toFixed(1),'max alt',Math.max(...tail.map(r=>r.alt)).toFixed(2),'light %',(100*tail.filter(r=>r.alt>.03).length/tail.length).toFixed(0),'peak load',Math.max(...tail.map(r=>r.load)).toFixed(2),'skid',Math.max(...tail.map(r=>r.skid)).toFixed(2),'falls',t.at(-1).falls);
  W[s].l={skid:Math.max(...tail.map(r=>r.skid)),hold:Math.max(...h.map(r=>r.skid)),v:tail.reduce((a,r)=>a+r.speed,0)/tail.length,falls:t.at(-1).falls}; }
{const c=run(W.groom,1.4,()=>({steer:1}),15);const rate=i=>Math.abs(c[i+12].heading-c[i].heading)*10; ok(rate(140)>rate(40)*1.25,'holding tightens the turn '+rate(40).toFixed(2)+' -> '+rate(140).toFixed(2)+' rad/s'); ok(c.at(-1).x<0,'steer right goes screen-right (-x)');}
ok(W.groom.l.v>W.powder.l.v,'groomed faster than powder'); ok(W.wind.l.skid>W.groom.l.skid,'wind-pack slides more than groomed');
ok(W.groom.l.hold>.15,'too much edge at speed skids'); ok(Object.values(W).every(w=>!w.l.falls),'no falls on a plain slope');
{const b=run(W.groom,8,()=>({brake:1}),20);ok(b.at(-1).speed<1,'braking stops');}
{const l=run(W.groom,2,t=>({jump:t<.5}),12);ok(Math.max(...l.map(r=>r.alt))>.6,'jump height '+Math.max(...l.map(r=>r.alt)).toFixed(2));}
{const l=run(W.groom,14,()=>({steer:1}),12);ok(l.every(r=>isFinite(r.x)&&r.speed<45),'full circle stays finite, end km/h '+(l.at(-1).speed*3.6).toFixed(0));}
{const a=run(W.groom,2,t=>({steer:t<1?1:-1}),18);ok(true,'one hard switch: rebound alt '+Math.max(...a.map(r=>r.alt)).toFixed(2));}
process.exit(bad?1:0);
