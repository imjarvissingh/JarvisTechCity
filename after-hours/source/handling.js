import * as THREE from "three";
import {getTerrainHeight,getTerrainNormal,sanctuary} from "./terrain-and-road.js";
import {material} from "./street-scene.js";

export function nearestRide(position,rides){
  let nearest=null,range=3.5;
  for(const ride of rides){
    if(!ride?.point) continue;
    if(!ride.owned&&(sanctuary(position)||sanctuary(ride.point))) continue;
    const d=Math.hypot(ride.point.x-position.x,ride.point.z-position.z);
    if(d<=range){nearest=ride;range=d;}
  }
  return nearest;
}

export function exitPoint(p,bike,passable){
  const side=bike?1.08:1.72;
  const forward=bike?1.6:2.55;
  const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw);
  const y=getTerrainHeight(p.x,p.z);
  for(const [across,along] of [[-side,0],[-side,.67],[-side,-.67],[side,0],[0,forward],[0,-forward]]){
    const x=p.x+across*cos+along*sin,z=p.z-across*sin+along*cos;
    if(passable(x,z,.32)&&Math.abs(getTerrainHeight(x,z)-y)<.8) return {x,z,yaw:p.yaw};
  }
  return null;
}

export function suspension(){
  return {slip:0,pitch:0,roll:0};
}
const {clamp,damp}=THREE.MathUtils;
export function handleRide(state,dt,bike,speed,input,stats,mods={}){
  const drifting=!bike&&input.brake&&Math.abs(input.moveX)>.1&&Math.abs(speed)>2;
  const throttle=input.brake?0:input.moveY;
  const target=throttle*(throttle<0?(bike?2.1:4.35):stats.maxSpeed*4.15);
  const rate=input.brake?(drifting?1.65:bike?10:8):stats.acceleration+(bike&&Math.abs(speed)<6?2.4:0);
  const next=damp(speed,target,rate,dt);
  const acceleration=(next-speed)/dt;
  state.slip=damp(state.slip,drifting?input.moveX*(mods.tires?.92:.68):0,drifting?9:mods.tires?3:5,dt);
  state.pitch=damp(state.pitch,bike?
    (throttle>.85&&speed<7&&acceleration>12?.26:0):clamp(acceleration*.003,-.085,.065),10,dt);
  state.roll=bike?clamp(-input.moveX*next*.032,-.48,.48):
    damp(state.roll,clamp(input.moveX*next*.005,-.086,.086),8,dt);
  return next;
}

const parts=new WeakMap();
const up=new THREE.Vector3(0,1,0),normal=new THREE.Vector3();
const tailLight=material("#ff244a",.72),brakeLight=material("#ff3723",3.8);
const disc=new THREE.CircleGeometry(1,20);
const shade=new THREE.MeshBasicMaterial({transparent:true,opacity:.35,color:"#231729",depthWrite:false});
export function poseVehicle(vehicle,yaw,dt,speed,state,braking){
  let rig=parts.get(vehicle);
  if(!rig){
    const bike=vehicle.userData.kind===0||vehicle.userData.bike;
    const wheels=vehicle.children.filter(c=>c.name==="wheel");
    const tails=vehicle.children.filter(c=>c.name==="tail");
    const chassis=new THREE.Group();
    chassis.name="chassis";
    for(const part of [...vehicle.children]) if(bike||part.name!=="wheel") chassis.add(part);
    const shadow=new THREE.Mesh(disc,shade);
    shadow.rotation.x=-Math.PI/2;shadow.scale.set(bike?.43:1.12,bike?1.08:2.28,1);
    shadow.position.y=.018;
    vehicle.add(chassis,shadow);
    rig={bike,wheels,tails,chassis};parts.set(vehicle,rig);
  }
  const {bike,wheels,tails,chassis}=rig;
  const {x,z}=vehicle.position;
  vehicle.position.y=getTerrainHeight(x,z)+(z<-125?.105:.064);
  vehicle.userData.roadYaw=yaw;
  vehicle.quaternion.setFromUnitVectors(up,getTerrainNormal(x,z,.75,normal));
  vehicle.rotateY(yaw);
  chassis.rotation.set(state?.pitch??0,0,state?.roll??0,"YXZ");
  chassis.position.y=bike?.65*Math.sin(chassis.rotation.x):0;
  for(const wheel of wheels) wheel.rotation.x-=speed*dt/(bike?.345:.31);
  for(const tail of tails) tail.material=braking?brakeLight:tailLight;
}
