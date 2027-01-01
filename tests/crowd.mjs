import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {createCrowd} from "../after-hours/source/pedestrians.js";
import {grid} from "../after-hours/source/street-scene.js";
const {buildings,districts}=vm.runInNewContext(fs.readFileSync("after-hours/city-layout.js","utf8")+"\nCityLayout");
const blocks=buildings.map(b=>({x:b.x*grid,z:b.y*grid,w:b.w*grid,d:b.d*grid}));
globalThis.document={createElement:()=>({append(){},remove(){}})};
globalThis.addEventListener=()=>{};
const citizens=districts.map((d,i)=>({id:"resident-"+i,home:d.id,district:d.id}));
const world={city:{citizens,reactions:{}},peopleById:Object.fromEntries(citizens.map(p=>[p.id,p])),
  streetMeeting(){return "Hello."},saveCity(){}};
const meshes=[];
const viewport={dataset:{},append(){}};
const crowd=createCrowd({add:m=>meshes.push(m)},blocks,districts,world,viewport);
const player={x:0,z:0};
const tick=()=>crowd.tick(.05,player,false);
for(const [minutes,total] of [[180,13],[329,13],[330,21],[450,29],[510,29],[570,21],[840,21],[1020,29],[1140,29],[1200,21],[1380,13]]){
  world.city.clockMinutes=minutes;tick();
  assert.equal(viewport.dataset.walkers,total);
  assert.equal(meshes.length,3);
  assert.equal(meshes[2].count,total);
  assert.equal(meshes[1].count,total*2);
}
world.city.clockMinutes=1140;
for(let frame=0;frame<1200;frame++) tick();
for(const ids of [[0,5,10],[4,9,14]]){
  const pos=ids.map(id=>meshes[2].instanceMatrix.array.slice((id+5)*16+12,(id+5)*16+15));
  for(const p of pos) assert(Math.hypot(p[0]-pos[0][0],p[2]-pos[0][2])<4,JSON.stringify(pos));
}
console.log("Crowd schedule, draw counts and both evening meetup groups passed.");
