import * as THREE from "three";
import { box, material, plaque } from "./street-scene.js";

const palettes = {
  tower:{wall:"#c9ccbf", floor:"#999388", trim:"#254653", accent:"#74c8b5"},
  chip:{wall:"#acb4b8", floor:"#737d87", trim:"#414c63", accent:"#b5a4d7"},
  code:{wall:"#c4c7bf", floor:"#978a7c", trim:"#344d63", accent:"#79b3cf"},
  leaf:{wall:"#c4c7ad", floor:"#9e9c80", trim:"#40584e", accent:"#9fbe73"},
  waves:{wall:"#c6b6a4", floor:"#a88e72", trim:"#5e4943", accent:"#d0a383"}
};
const roomLabels = {
  tower:"Office reception", chip:"Research workspace", code:"Studio and coworking",
  leaf:"Community greenhouse", waves:"Harbour gallery"
};

export function makeInterior(building, ownerOffice, night) {
  const scene = new THREE.Scene();
  scene.background=new THREE.Color(night?"#24364e":"#8eadba");
  scene.add(new THREE.HemisphereLight("#e5f4ff","#8c826f",2.35));
  const fixtures=new THREE.DirectionalLight("#fff2d5",1.45);
  fixtures.position.set(-4,7,4);
  scene.add(fixtures);
  const palette=palettes[building.district];
  const width=ownerOffice?15:building.landmark?15:11.5;
  const length=ownerOffice?15:building.landmark?16:12.5;
  const left=-width/2, right=width/2, north=-length/2, south=length/2;
  const collisions=[];
  const wallHeight=4.4;
  const roomName=ownerOffice?"Your office":building.id==="tower"?"Jarvis Tower lobby":roomLabels[building.district];
  const terminals=[];
  const prop = (color,x,y,z,w,h,d,solid=false) => {
    box(scene,color,x,y,z,w,h,d);
    if(solid) collisions.push({x,z,w,d});
  };

  prop(palette.floor,0,-.07,0,width,.14,length);
  prop("#cbd1cb",0,wallHeight,0,width,.17,length);
  prop(palette.wall,left,wallHeight/2,0,.18,wallHeight,length);
  prop(palette.wall,right,wallHeight/2,0,.18,wallHeight,length);
  prop(palette.wall,0,wallHeight/2,south,width,wallHeight,.19);
  for(let x=Math.ceil(left+.5);x<right;x++){
    prop("#b0aaa0",x,.005,0,.016,.007,length);
  }
  for(let z=Math.ceil(north+.5);z<south;z++){
    prop("#b0aaa0",0,.005,z,width,.007,.016);
  }
  for(const x of [left+.12,right-.12]){
    prop(palette.trim,x,.13,0,.09,.26,length);
    for(let z=north+1.6;z<south;z+=3){
      prop(material("#fff1d1",.7),x,3.38,z,.19,.16,.6);
    }
  }
  for(const x of [-width*.28,width*.28]){
    for(const z of [north+length*.28,south-length*.28]){
      prop(material("#f8f1da",.9),x,4.24,z,1.15,.12,1.12);
    }
  }

  function door(x,z,text,hint,action,faceSouth=false) {
    const sign = plaque(scene,text,x,3.28,z,2.85,palette.accent,hint);
    if(faceSouth) sign.rotation.y=Math.PI;
    prop(palette.trim,x,1.4,z,2.11,2.82,.08);
    prop(palette.accent,x,1.37,z+(faceSouth?-.058:.058),.043,2.67,.021);
    terminals.push({ x,z:z+(faceSouth?-1:1)*.89,label:text,action });
  }
  door(0,south-.1,ownerOffice?"Return to lobby":"Street exit",ownerOffice?"LIFT":"EXIT",ownerOffice?"lobby":"exit",true);

  function desk(x,z,name=null) {
    prop(palette.trim,x,.43,z,1.72,.85,.66,true);
    prop("#ac9c83",x,.88,z,1.83,.11,.75);
    prop("#263b46",x-.33,1.19,z-.13,.56,.39,.1);
    prop(material(palette.accent,.35),x-.33,1.2,z-.068,.47,.28,.025);
    prop("#6d7a75",x,.49,z+.8,.48,.25,.49);
    prop("#6d7a75",x,.75,z+1.02,.48,.47,.09);
    if(name) plaque(scene,name,x+.49,1.085,z+.14,.47,palette.accent);
  }
  function planter(x,z) {
    prop("#747b6a",x,.24,z,.55,.48,.55,true);
    prop("#618261",x,.76,z,.56,.72,.56);
    prop("#87a175",x+.2,1.01,z,.23,.28,.41);
  }
  function bench(x,z) {
    prop(palette.trim,x,.37,z,1.45,.69,.59,true);
    prop(palette.accent,x,.68,z+.06,1.38,.21,.46);
  }
  function windows(panoramic) {
    prop(palette.wall,0,.58,north,width,1.16,.2);
    prop(palette.trim,0,1.18,north,width,.13,.17);
    prop(palette.trim,0,4.09,north,width,.33,.17);
    for(let x=left+.1;x<=right;x+=1.8){
      prop(palette.trim,x,2.65,north,.14,3.14,.15);
    }
    for(let i=0;i<11;i++){
      const x=(i-5)*3.25;
      const h=2.8+(i*7)%13;
      const z=north-7-(i%3)*6;
      prop(panoramic?"#718b9d":"#809b9b",x,h/2-(panoramic?8:1),z,2.25,h,3.1);
      if(panoramic) for(let j=0;j<4;j++) prop("#a9c5ca",x,h-(panoramic?8:1)-.27-j*.47,z+1.57,1.72,.095,.02);
    }
    prop("#526d78",0,-.23,north-17,38,.21,32);
  }

  if(ownerOffice){
    windows(true);
    prop("#687f78",0,.016,-1.3,6.1,.016,6.4);
    desk(0,north+3.9,"JARVIS");
    bench(left+1.5,1.15);
    bench(right-1.5,1.15);
    planter(left+.8,north+1.1);
    planter(right-.8,north+1.1);
    plaque(scene,"Your office",0,3.36,north+.14,3.8,palette.accent,"JARVIS TOWER · LEVEL 32");
  } else if(building.id==="tower"){
    prop(palette.wall,0,wallHeight/2,north,width,wallHeight,.17);
    desk(-3,-1.5,"RECEPTION");
    planter(-6,1.8);
    planter(6,1.8);
    bench(5.2,0);
    bench(-5.2,3.4);
    door(0,north+.13,"Your office","LIFT · LEVEL 32","office");
    plaque(scene,"Jarvis Tower",0,3.63,-3.9,4.75,palette.accent,"HEADQUARTERS");
  } else {
    windows(false);
    plaque(scene,building.name,0,3.63,north+.14,Math.min(4.6,width*.66),palette.accent,roomName.toUpperCase());
    if(building.district==="leaf"){
      for(const x of [-3,3]){
        for(const z of [-3.6,-.95,1.8]){
          prop("#768468",x,.48,z,1.65,.92,1.22,true);
          for(let n=0;n<5;n++){
            prop(n%2?"#80994e":"#53744e",x-.6+n*.3,1.12,z,.22,.38+n%2*.26,.6);
          }
        }
      }
    } else if(building.district==="waves"){
      for(const x of [-2.5,2.5]){
        for(const z of [-2.9,.25]){
          prop("#dbd2b9",x,.65,z,1.2,1.3,1.02,true);
          prop(palette.accent,x,1.55,z,.63,.54,.59);
        }
      }
      bench(0,2.12);
    } else {
      for(const x of [-width*.26,width*.26]){
        desk(x,-2.8);
        desk(x,.45);
      }
      if (building.district==="chip"){
        for(const x of [-1,0,1]){
          prop("#3e4b57",x,1.15,north+1.25,.72,2.3,.73,true);
          for(let i=0;i<7;i++) prop(material("#a3d6dc",.4),x,1.99-i*.22,north+1.63,.49,.035,.03);
        }
      } else {
        bench(left+1.6,2.65);
        planter(right-1,north+1.15);
      }
    }
  }

  function dispose() {
    scene.traverse(object=>{
      if(object.userData.plaque){
        object.material.map.dispose();
        object.material.dispose();
        object.geometry.dispose();
      }
    });
  }
  return { scene, terminals, collisions, width, length, roomName, dispose,
    spawn:{ x:0,z:south-2.62,yaw:0 } };
}
