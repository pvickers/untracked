import { buildMountain } from '../src/js/mountain.js'; import { Traffic, sites } from '../src/js/layout.js'; import { makeRider, step, crash } from '../src/js/physics.js';
const w=await buildMountain(); let bad=0; const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++};
{const T=new Traffic(w),t=T.p[3],r=makeRider(t.x,t.z-1,w);r.vz=18;let rel=0;for(let i=0;i<60&&!rel;i++){r.x=t.x;r.z+=18/120;r.y=w.sample(r.x,r.z,{}).h;T.update(1/120,r,v=>rel=v);}ok(rel>6,'running into a guest registers at '+rel.toFixed(0)+' m/s');ok(t.stun>0,'guest stops');}
{let dodged=0,n=0;const T=new Traffic(w);for(const t of T.p.slice(0,20)){const r={x:t.x,z:t.z-27,y:-999,vx:0,vz:14};const x0=t.x;let hit=0;for(let i=0;i<360;i++){r.z+=14/120;T.update(1/120,{...r,y:w.sample(r.x,r.z,{}).h},()=>hit=1);}n++;if(!hit)dodged++;}console.log('straight-line passes without contact',dodged+'/'+n);}
{const s=sites()[0],r=makeRider(s.x-1,s.z-32,w);r.vz=16;let inside=0,f=0;for(let i=0;i<600;i++){step(r,{steer:0},w,1/120);const c=Math.cos(s.rot),k=Math.sin(s.rot),dx=r.x-s.x,dz=r.z-s.z;if(Math.abs(dx*c-dz*k)<s.w/2-1.6&&Math.abs(dx*k+dz*c)<s.d/2-1.6)inside++;f=Math.max(f,r.falls);}ok(!inside,'cafe walls are solid, falls '+f);}

{ // rock: ride onto real rock faces and see what happens
 const q={};let faces=[];for(let z=200;z<2600;z+=4)for(let x=-500;x<500;x+=4){w.sample(x,z,q);if(q.rock>.8&&q.hz<-1){const a=w.sample(x,z-10,{});if(a.rock<.1&&!faces.some(f=>Math.hypot(f[0]-x,f[1]-z)<30))faces.push([x,z])}}
 let thrown=0,n=0;for(const [x,z] of faces.slice(0,40)){const r=makeRider(x,z,w);r.vz=8;r.vy=8*w.sample(x,z,{}).hz;let f=0;for(let i=0;i<360&&!f;i++){step(r,{},w,1/120);f=r.falls}n++;thrown+=f}console.log('rock faces',faces.length,'thrown when dropped onto them at speed',thrown+'/'+n);ok(thrown>0,'rock throws riders');
 for(const k of ['wash','over','slam','cart','tree']){const r=makeRider(0,400,w);r.vz=14;crash(r,k);let i=0;while(r.fall>0&&i++<600)step(r,{},w,1/120);ok(i>150&&i<320&&isFinite(r.x),k+' lasts '+(i/120).toFixed(1)+' s, slides '+(r.z-400).toFixed(0)+' m')}}
process.exit(bad?1:0);
