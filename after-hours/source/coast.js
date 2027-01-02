import {pursue} from "./traffic.js";
import * as THREE from "three";
import {batch,box,material,plaque} from "./street-scene.js";
import {mistTexture} from "./highlands.js";
import {makeSportsCar} from "./arcade.js";

export function waterfront(scene,buildings){
  const crossings=[],curbs=[],steel=[],vents=[],mist=[],red=[],green=[],amber=[];
  const texture=mistTexture();
  const junctions=[[150,125],[50,125],[225,75],[225,150],[100,200],[150,175],[75,100],[200,100]];
  for(const [x,z] of junctions){
    for(let i=-3;i<=3;i++){
      crossings.push([x+i*.68,.078,z-4,.37,.015,1.72],[x+4,.078,z+i*.68,1.72,.015,.37]);
    }
    for(const side of [-1,1]){
      const a=x+side*3.1,b=z+side*3.1;
      curbs.push([a,.1,b+side*8,.23,.18,15],[a+side*8,.1,b,15,.18,.23]);
      steel.push([a,1.52,b,.1,3.04,.1],[a,2.88,b,.45,1.22,.32]);
      for(const offset of [-.18,.18]){
        red.push([a,3.25,b+offset,.23,.21,.04]);
        amber.push([a,2.88,b+offset,.23,.21,.04]);
        green.push([a,2.51,b+offset,.23,.21,.04]);
      }
      for(let j=1;j<=3;j++) steel.push([a+side*j*1.4,.42,b,.15,.84,.15]);
    }
    for(let i=0;i<6;i++) vents.push([x-2.1+i*.095,.077,z+6,.055,.02,.96]);
    for(let j=0;j<3;j++){
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,opacity:.28,depthWrite:false}));
      mist.push({sprite,x:x-1.85,z:z+6,j});scene.add(sprite);
    }
  }
  for(const [x,z] of [[155,141],[79,113],[204,136],[130,191],[229,90]]){
    for(const side of [-1,1]) steel.push([x,1.32,z+side*1.9,.14,2.64,.14]);
    steel.push([x,2.69,z,2,.14,4.45],[x,.5,z,.72,.15,3.5]);
    box(scene,material("#ffbe72",1.2),x-1,2.69,z,.06,.09,4.3);
    plaque(scene,"JTC Transit",x,2.3,z+2,1.84,"#ffc879");
  }
  buildings.forEach((b,i)=>{
    if(i%2===0) steel.push([b.x-b.w*.23,b.h+.69,b.z,1.25,.98,1.3]);
    if(i%7===0){
      steel.push([b.x,b.h+3,b.z,.09,6,.09]);
      red.push([b.x,b.h+6,b.z,.23,.23,.23]);
    }
    if(b.landmark){
      const sign=plaque(scene,b.name,b.x,6.7,b.z+b.d/2+.16,6,b.color,"AFTER HOURS");
      sign.material.color.multiplyScalar(1.7);
      box(scene,material(b.color,1.7),b.x,5.82,b.z+b.d/2+.17,6,.05,.05);
    }
  });
  const signals=[red,amber,green].map((items,i)=>{
    const color=["#ff3535","#ffb534","#32fc91"][i];
    const mat=new THREE.MeshLambertMaterial({color:"#282530",emissive:color});
    batch(scene,new THREE.BoxGeometry(),mat,items);return mat;
  });
  for(const [entries,color] of [[curbs,"#b5afa3"],[crossings,"#d5d9ce"],[steel,"#323945"],[vents,"#151d26"]])
    batch(scene,new THREE.BoxGeometry(),material(color),entries);
  let skipMist=false;
  return (t,coarse=false)=>{
    const phase=t%13;
    signals.forEach((m,i)=>m.emissiveIntensity=i===(phase<6?0:phase<12?2:1)?1.55:.05);
    if(coarse){skipMist=!skipMist;if(!skipMist) return;}
    for(const {sprite,x,z,j} of mist){
      const f=(t*.41+j/3)%1;
      sprite.position.set(x+f*.55,f*2.2,z+f*.3);
      sprite.scale.set(.6+f*1.4,.95+f*1.8,1);
      sprite.material.opacity=(1-f)*.34;
    }
  };
}

export function rivals(scene,world,button){
  const cars=[0,1].map(()=>{
    const car=makeSportsCar("#441936");
    box(car,material("#ff448c",1),0,1.23,0,1,.09,.34);
    scene.add(car);return car;
  });
  let progress=0,range=Infinity,rest=0,engaged=false;
  const path=[[110,200],[150,200],[150,125],[161,125]];
  // The two cars follow the same dock road, six metres apart.
  function pose(car,s){
    s=((s%252)+252)%252;
    const reverse=s>126;
    if(reverse) s=252-s;
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[a,b]=path[i],len=Math.hypot(a-x,b-z);
      if(s<=len){
        car.position.set(x+(a-x)*s/len,.06,z+(b-z)*s/len);
        car.rotation.y=Math.atan2(x-a,z-b)+(reverse?Math.PI:0);
        break;
      }
      s-=len;
    }
  }
  function resolve(message){
    rest=42;engaged=false;button.hidden=true;range=Infinity;
    world.city.syndicate.report=message;world.saveCity();
  }
  button.onclick=()=>{
    if(!world.city.heat||!engaged||world.city.credits<30) return;
    world.city.credits-=30;world.city.heat--;
    resolve("Convoy bribed · −$30 · heat reduced");
  };
  return {cars,near:()=>engaged&&range<6,intercept(){
    if(!engaged||range>=6) return;
    world.city.credits+=60;world.city.syndicate.intercepts++;
    world.city.heat=Math.min(3,world.city.heat+1);
    world.sound.pickup();resolve("Convoy intercepted · +$60");
  },tick(dt,p,allowed,velocity,passable){
    rest=Math.max(0,rest-dt);
    const active=allowed&&world.city.heat>0&&!rest;
    cars.forEach(car=>car.visible=!!active);
    if(active){
      if(engaged&&velocity&&passable){
        cars.forEach((car,i)=>pursue(car,p,velocity,dt*(5.5+world.city.heat-i),passable));
      }else{
        progress+=dt*(4+world.city.heat);
        cars.forEach((car,i)=>pose(car,progress-i*6));
      }
      range=Math.min(...cars.map(c=>Math.hypot(c.position.x-p.x,c.position.z-p.z)));
      if(range<=18) engaged=true;
      if(engaged&&range>42){
        world.city.heat--;resolve("Convoy evaded · heat reduced");
      }
    }else{engaged=false;range=Infinity;}
    button.hidden=!engaged;
    button.disabled=world.city.credits<30;
  }};
}
