import * as THREE from "three";
import {batch,box,material,plaque} from "./street-scene.js";
import {mistTexture} from "./highlands.js";

export function storefronts(scene,buildings,bays){
  const themes={tower:["Quay Coffee","#ffb65a"],chip:["Night Owl Diner","#d992ff"],code:["Circuit Repair","#61c2ff"],leaf:["Solar Kiosk","#b7e46f"],waves:["Pier Supply","#ff8970"]};
  const lit=[],pools=[],glow=new THREE.MeshBasicMaterial({map:mistTexture(),transparent:true,depthWrite:false,
    color:"#ffb857",blending:THREE.AdditiveBlending});
  const fronts=[];
  for(const [id,[label,color]] of Object.entries(themes)){
    const awnings=[];
    const lamps=material(color,.51);lit.push(lamps);
    for(const b of buildings.filter(b=>b.district===id&&!b.landmark&&b.frontDir===1).slice(0,4)){
      const z=b.z+b.d/2;
      awnings.push([b.x,3.13,z+.74,b.w*.91,.15,1.48]);
      for(const side of [-1,1]){
        const x=b.x+side*b.w*.31;
        fronts.push([x,1.49,z+.06,b.w*.28,2.24,.1]);
        awnings.push([x,1.53,z+.13,b.w*.25,1.95,.06]);
        for(let n=-1;n<=1;n++) fronts.push([x,1.52+n*.58,z+.18,b.w*.27,.065,.04]);
      }
      plaque(scene,label,b.x,3.76,z+.22,3.54,color);
      plaque(scene,label,b.x+1.58,.68,z+1.36,1.1,color);
      fronts.push([b.x+1.58,.32,z+1.36,.12,.64,.12]);
      pools.push([b.x,.086,z+1.34,5,.02,3]);
    }
    batch(scene,new THREE.BoxGeometry(),lamps,awnings);
  }
  batch(scene,new THREE.BoxGeometry(),material("#243443"),fronts);
  batch(scene,new THREE.PlaneGeometry().rotateX(-Math.PI/2),glow,pools);
  for(const {x,z,name} of bays){
    const lamp=material("#ffbc46",1.4);
    for(const sign of [-1,1]){
      box(scene,lamp,x+sign*1.95,.095,z,.12,.07,5.8);
      box(scene,"#343240",x+sign*1.94,1.68,z-3,.24,3.36,.26);
    }
    box(scene,"#292536",x,3.26,z,4.6,.23,6.2);
    box(scene,lamp,x,3.1,z+3.12,4.6,.09,.14);
    plaque(scene,name,x,3.83,z+3.11,4.1,"#ffb64c","REPAIR  /  TUNING");
  }
  return minutes=>{
    const night=minutes>=1110||minutes<360;
    for(const lamp of lit) lamp.emissiveIntensity=night?.92:.08;
    glow.visible=night;
  };
}
