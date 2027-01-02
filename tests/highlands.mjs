import assert from "node:assert/strict";
import {routeX,getTerrainHeight as height,getTerrainNormal,buildHillStationRoad,sanctuary} from "../after-hours/source/terrain-and-road.js";
import {rivals} from "../after-hours/source/coast.js";
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},putImageData(){},createImageData:(w,h)=>({data:new Uint8Array(w*h*4)})})})};
assert.equal(height(0,-560),48);
assert.equal(height(150,150),0);
assert(height(-115,-650)<42);
assert(height(0,-860)>300);
assert(sanctuary({x:28,z:-560}));
assert(!sanctuary({x:29,z:-560}));
let previous=0;
for(let z=213;z>=-560;z-=.25){
  const x=routeX(z),h=height(x,z),n=getTerrainNormal(x,z);
  assert(n.y>.96&&Math.abs(n.length()-1)<1e-6);
  assert(h>=previous&&h-previous<.07);
  previous=h;
}
for(const settings of [{},{start:-125,end:-260,segments:80}]){
  const [ribbon,wall,posts]=buildHillStationRoad(settings).children;
  const {normal,position}=ribbon.geometry.attributes;
  assert(posts.count>0&&posts.instanceMatrix.array.every(Number.isFinite));
  for(let i=0;i<normal.count;i++){
    assert(normal.getY(i)>.95);
    assert(Math.abs(position.getY(i)-height(position.getX(i),position.getZ(i))-.1)<.001);
    const skirt=wall.geometry.attributes.position;
    assert(Math.abs(skirt.getY(2*i)-skirt.getY(2*i+1)-5.5)<.001);
  }
}
const city={heat:2,credits:40,syndicate:{intercepts:0}};
const bribe={},world={city,sound:{pickup(){}},saveCity(){}};
const convoy=rivals({add(){}},world,bribe);
const origin={x:110,z:200};
convoy.tick(.01,origin,true);
assert(convoy.near());
convoy.intercept();
assert.equal(city.credits,100);
assert.equal(city.heat,3);
convoy.tick(43,origin,true);
const car=convoy.cars[0].position;
convoy.tick(.01,car,true);bribe.onclick();
assert.equal(city.credits,70);assert.equal(city.heat,2);
convoy.tick(43,car,true);
convoy.tick(.01,car,true);
convoy.tick(.01,{x:10,z:100},true);
assert.equal(city.heat,1);
convoy.tick(.01,origin,false);
assert(convoy.cars.every(c=>!c.visible));
console.log("Approach, elevation, normals, road faces, skirts, posts, sanctuary and convoy choices passed.");
const {highlands}=await import("../after-hours/source/highlands.js");
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){},putImageData(){},createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),createRadialGradient:()=>({addColorStop(){}})})})};
const groups={};
const tick=highlands({add(...nodes){nodes.forEach(n=>groups[n.name]=n);}});
tick(0,213);
const clouds=groups.horizonGroup.children.filter(n=>n.isSprite);
assert.equal(clouds.length,22);
assert.equal(groups.land.visible,false);
const initial=clouds[0].position.x;
tick(4,40);
assert(groups.horizonGroup.visible&&!groups.land.visible);
assert(clouds[0].position.x>initial);
tick(5,39.9);assert(groups.land.visible);
console.log("Horizon mesh, drifting cloud bands and near-prop threshold passed.");
