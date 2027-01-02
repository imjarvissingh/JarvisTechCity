import * as THREE from "three";
import { box, material } from "./street-scene.js";

const tyre = new THREE.TorusGeometry(.28,.065,8,24);
const carTyre = new THREE.CylinderGeometry(.31,.31,.22,14);
const headGeometry = new THREE.SphereGeometry(.14,12,8);

function cylinder(parent,color,from,to,radius){
  const a=new THREE.Vector3(...from), b=new THREE.Vector3(...to);
  const segment=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,a.distanceTo(b),8),material(color));
  segment.position.copy(a).lerp(b,.5);
  segment.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());
  if(color==="#ff775a") segment.name="paint";
  parent.add(segment);
  return segment;
}

export function makeArcadeBike(){
  const bike=new THREE.Group();
  const wheels=[];
  for(const z of [-.66,.65]){
    const wheel=new THREE.Group();
    wheel.name="wheel";
    const rim=new THREE.Mesh(tyre,material("#1e262b"));
    rim.rotation.y=Math.PI/2;
    wheel.add(rim);
    box(wheel,"#b9cacf",0,0,0,.04,.55,.036);
    box(wheel,"#b9cacf",0,0,0,.04,.035,.54);
    wheel.position.set(0,.34,z);
    wheel.rotation.order="YXZ";
    bike.add(wheel);
    wheels.push(wheel);
  }
  const coral="#ff775a";
  cylinder(bike,coral,[0,.35,.65],[0,.64,.16],.048);
  cylinder(bike,coral,[0,.36,.65],[0,.86,.31],.043);
  cylinder(bike,coral,[0,.86,.31],[0,.8,-.4],.05);
  cylinder(bike,coral,[0,.64,.16],[0,.8,-.4],.048);
  cylinder(bike,coral,[0,.64,.16],[0,.86,.31],.05);
  cylinder(bike,"#7d9aa5",[0,.35,-.66],[0,.92,-.36],.043);
  box(bike,"#162e3c",0,.91,.29,.19,.075,.27);
  box(bike,"#26363f",0,.97,-.38,.62,.06,.07);
  box(bike,material("#a0ffee",.8),0,.91,-.464,.14,.07,.048);
  box(bike,material("#ff6d7d",.88),0,.73,.71,.15,.07,.035);
  const rear=box(bike,material("#fa2140",.8),0,.77,.85,.19,.09,.08);
  rear.name="tail";
  return {bike,wheels};
}

export function makeRider(){
  const rider=new THREE.Group();
  box(rider,"#394d75",0,1.03,.25,.35,.28,.28);
  const torso=box(rider,"#f2ae71",0,1.33,.08,.4,.45,.28);
  torso.rotation.x=-.44;
  box(rider,"#274a59",0,1.36,.235,.32,.35,.16);
  const head=new THREE.Mesh(headGeometry,material("#c79072"));
  head.position.set(0,1.61,-.08);
  rider.add(head);
  const helmet=new THREE.Mesh(headGeometry,material("#b5e7dc"));
  helmet.position.set(0,1.693,-.089);
  helmet.scale.set(1.05,.69,1.04);
  rider.add(helmet);
  for(const side of [-1,1]){
    cylinder(rider,"#f2ae71",[side*.182,1.43,.03],[side*.24,1.21,-.18],.063);
    cylinder(rider,"#c79072",[side*.24,1.21,-.18],[side*.27,1.01,-.39],.052);
    cylinder(rider,"#46577c",[side*.11,1.05,.22],[side*.18,.72,-.023],.075);
    cylinder(rider,"#46577c",[side*.18,.72,-.023],[side*.16,.38,.15],.059);
    box(rider,"#e3e9de",side*.16,.36,.08,.107,.1,.2);
  }
  return rider;
}

export function makeSportsCar(color="#f07c65"){
  const car=new THREE.Group();
  box(car,"#182936",0,.32,0,1.89,.29,3.85);
  box(car,color,0,.57,0,1.88,.46,3.76).name="paint";
  const hood=box(car,color,0,.83,-.86,1.79,.173,1.52);
  hood.name="hood";hood.rotation.x=-.067;
  const glass=box(car,"#345461",0,.98,.19,1.61,.39,1.56);
  glass.rotation.x=.04;
  box(car,color,0,1.17,.245,1.52,.088,1.29).name="paint";
  box(car,"#495865",0,.61,-1.89,1.48,.19,.07);
  box(car,"#627b87",0,.44,1.924,1.8,.13,.08);
  for(const side of [-1,1]){
    for(const z of [-1.18,1.2]){
      const wheel=new THREE.Group();
      wheel.name="wheel";
      const tyre=new THREE.Mesh(carTyre,material("#1e2530"));
      tyre.rotation.z=Math.PI/2;
      wheel.add(tyre);
      wheel.position.set(side*.9,.329,z);
      car.add(wheel);
      box(wheel,"#bec4bb",side*.116,0,0,.024,.4,.075);
      box(wheel,"#bec4bb",side*.116,0,0,.024,.075,.4);
    }
    box(car,material("#ffe5b4",.85),side*.57,.685,-1.935,.395,.125,.04);
    box(car,material("#fa5779",.82),side*.58,.652,1.938,.425,.13,.04).name="tail";
  }
  return car;
}

export const courierJobs = [
  {id:"aurora",name:"Aurora Run",pay:120,description:"Pick up a parts case at AI Labs and deliver it to Jarvis Tower.",stops:[
    {place:"chip",verb:"Pick up parts case"},{place:"tower",verb:"Deliver parts case"}
  ]},
  {id:"harbour",name:"Harbour Dispatch",pay:220,description:"Collect soil sensors at the gardens, drop by the studio, and finish at the docks.",stops:[
    {place:"park",verb:"Collect soil sensors"},{place:"code",verb:"Pick up calibration kit"},{place:"waves",verb:"Deliver equipment"}
  ]},
  {id:"afterglow",name:"Afterglow Circuit",pay:320,description:"Make four stops across the city before dropping the final parcel at your office building.",stops:[
    {place:"promenade",verb:"Collect dispatch pouch"},{place:"leaf",verb:"Deliver garden permits"},
    {place:"chip",verb:"Collect signed manifest"},{place:"tower",verb:"Return to headquarters"}
  ]}
];
