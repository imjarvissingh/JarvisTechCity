import * as THREE from "three";
import {mistTexture} from "./highlands.js";
import {impact} from "./traffic.js";

const paints=["","#126968","#75243b","#e49a33","#374255","#ead5b7"];
const paintMaterials=new Map();
function paint(index){
  if(!paintMaterials.has(index)) paintMaterials.set(index,new THREE.MeshStandardMaterial({
    color:paints[index],roughness:index%2?.29:.84,metalness:index%2?.56:.04
  }));
  return paintMaterials.get(index);
}
export function motorPool(world,dialog){
  const records=new WeakMap(),mist=mistTexture();
  let current=null,repainted=false,lastRide=null;
  function register(car,id,kind){
    car.userData.kind=kind;
    car.userData.id=id;
    const surfaces=[];
    car.traverse(m=>{if(m.name==="paint"||m.name==="hood") surfaces.push([m,m.material]);});
    const hood=car.getObjectByName("hood")??car.getObjectByName("tail");
    records.set(car,{surfaces,hood,angle:hood?.rotation.x??0});
    car.userData.integrity=world.city.garage.integrity[id]??100;
    return car;
  }
  function update(car,time){
    const r=records.get(car);
    if(!r) return;
    const d=car.userData,g=world.city.garage;
    const hp=d.integrity=g.integrity[d.id]??100;
    const index=g.classes[d.kind].paint;
    if(r.index!==index){
      for(const [surface,original] of r.surfaces) surface.material=index?paint(index):original;
      r.index=index;
    }
    if(r.hood) r.hood.rotation.x=r.angle+(1-hp/100)*.24;
    if(hp<40&&!r.smoke){
      r.smoke=new THREE.Sprite(new THREE.SpriteMaterial({map:mist,transparent:true,color:"#72645e",depthWrite:false}));
      car.add(r.smoke);
    }
    if(r.smoke){
      const f=time%1;
      r.smoke.visible=hp<40;
      r.smoke.position.set(.18*Math.sin(time*4),.9+f*1.76,d.kind===0?0:-1.18);
      r.smoke.scale.setScalar(1+f);
      r.smoke.material.opacity=.64*(1-f);
    }
  }
  function hit(car,speed){
    const d=car.userData;
    const hp=impact(d.integrity,speed);
    if(hp===d.integrity) return;
    world.city.garage.integrity[d.id]=d.integrity=hp;
    lastRide=car;world.saveCity();
  }
  const title=document.createElement("h2"),stats=document.createElement("p"),buttons=[];
  dialog.append(title,stats);
  function refresh(){
    if(!current) return;
    const {id,kind}=current.userData;
    const g=world.city.garage,hp=g.integrity[id]??100,spec=g.classes[kind];
    title.textContent=world.fleet[kind].name+" · Mod bay";
    stats.textContent="$"+world.city.credits+" · Integrity "+hp+"% · Engine "+spec.engine+"/3"+
      (spec.tires?" · Drift tires":"")+(repainted?" · Heat −1 on exit":"");
    for(const [action,btn] of buttons){
      btn.disabled=world.city.credits<world.servicePrices[action]||
        action==="repair"&&hp>=100||action==="engine"&&spec.engine>=3||action==="tires"&&spec.tires;
    }
  }
  for(const [action,name] of Object.entries({repair:"Full repair",paint:"Paint respray",engine:"Engine tune",tires:"Drift tires"})){
    const btn=document.createElement("button");
    btn.textContent=name+" · $"+world.servicePrices[action];
    btn.onclick=()=>{
      const {id,kind}=current.userData;
      if(world.serviceRide(id,kind,action)){
        repainted ||= action==="paint";
        update(current,0);world.sound.pickup();refresh();
      }
    };
    dialog.append(btn);buttons.push([action,btn]);
  }
  const leave=document.createElement("button");
  leave.textContent="Leave garage";leave.onclick=()=>dialog.close();dialog.append(leave);
  dialog.onclose=()=>{
    if(repainted){world.city.heat=Math.max(0,world.city.heat-1);world.saveCity();}
    repainted=false;current=null;
  };
  addEventListener("worldchange",e=>{
    if(e.detail.loaded||e.detail.reset){repainted=false;lastRide=null;dialog.close();}
    else refresh();
  });
  return {register,hit,update,park(car){lastRide=car;},open(ride,fallback){
    current=ride??lastRide??fallback;
    refresh();dialog.showModal();
  }};
}
