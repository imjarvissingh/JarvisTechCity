import { makeWalker } from "./pedestrians.js";
import * as THREE from "three";
import { batch, box, material, plaque } from "./street-scene.js";

const cube=new THREE.BoxGeometry();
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
  const groups=new Map(),owned=[];
  let update=()=>{};
  const prop = (color,x,y,z,w,h,d,solid=false) => {
    const mat=typeof color==="string"?material(color):color;
    if(!groups.has(mat)) groups.set(mat,[]);
    groups.get(mat).push([x,y,z,w,h,d]);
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
    for(const side of [-1,1]){
      for(let i=0;i<18;i++){
        prop(i%2?"#45261e":"#522e24",side*7.34,2.15,-7+i*.83,.15,4.3,.81);
      }
      prop("#c28a55",side*7.23,1.13,0,.08,.045,14.9);
      const x=side*1.55;
      prop("#af7e39",x,1.05,-3.36,.31,.07,.29);
      prop("#b88a52",x,1.29,-3.36,.046,.51,.046);
      prop(material("#ffbb54",.85),x,1.57,-3.36,.43,.19,.29);
      const lamp=new THREE.PointLight("#ffad55",2.8,3.1);
      lamp.position.set(x,1.45,-3.28);scene.add(lamp);
    }
    prop("#687f78",0,.016,-1.3,6.1,.016,6.4);
    // Glass dispatch console beneath the skyline.
    const glass=new THREE.MeshPhongMaterial({color:"#61e8ed",transparent:true,opacity:.39,depthWrite:false});
    owned.push(glass);
    for(const x of [-1.48,1.48]) prop(palette.trim,x,.45,-3.65,.16,.9,.85);
    prop(glass,0,.94,-3.65,3.85,.14,1.12,true);
    for(const x of [-1.15,0,1.15]){
      prop(glass,x,1.46,-3.9,1.12,.75,.06);
      prop(material("#8cf8ed",.85),x,1.1,-3.86,1.08,.025,.04);
    }
    plaque(scene,"Dispatch",0,1.46,-3.83,1.06,"#75fff1","LEVEL 32");
    terminals.push({x:0,z:-2.8,label:"Dispatch desk",action:"desk"});
    // Each model tower's color and height follow the corresponding district.
    prop("#203646",-3.6,.42,-.28,3.4,.84,2.85,true);
    prop(material("#4197ac",.46),-3.6,.88,-.28,3.5,.075,2.94);
    for(let i=-3;i<=3;i++){
      prop("#baf9fa",-3.6+i*.46,.924,-.28,.012,.01,2.8);
      prop("#baf9fa",-3.6,.924,-.28+i*.4,3.45,.01,.012);
    }
    const skyline=[["tower",0,0,"Tower"],["chip",-1,-.2,"AI Labs"],["leaf",1,.3,"Green"],["code",.8,-.94,"Dev"],["waves",-.7,.83,"Docks"]]
      .map(([id,x,z,name])=>{
        const mat=new THREE.MeshLambertMaterial({emissiveIntensity:.65});
        owned.push(mat);
        const tower=box(scene,mat,x-3.6,1,z-.28,.37,.5,.32);
        tower.name=id;
        plaque(scene,name,x-3.6,1.05,z-.1,.48);
        return {id,tower};
      });
    // Private seating, brass trophy and rank panel.
    prop("#526474",4.8,.021,1.35,4,.021,4);
    for(const x of [4.15,5.6]){
      prop("#381f1d",x,.31,.25,1.45,.62,.96,true);
      prop("#784333",x,.63,.37,1.4,.25,.81);
      prop("#59332d",x,.91,-.06,1.45,.86,.24);
      for(const side of [-1,1]) prop("#4c2c24",x+side*.64,.84,.32,.17,.35,.86);
    }
    prop("#8f684f",4.8,.28,1.72,1.9,.52,.86,true);
    prop("#edd6ab",4.8,.56,1.72,2,.07,.92);
    prop(palette.trim,4.7,.55,-4.2,2.8,1.1,.9,true);
    for(const [y,w,h] of [[1.17,.75,.14],[1.43,.15,.44],[1.72,.52,.22],[1.91,.85,.2]]){
      prop(material("#ffc969",.48),4.7,y,-4.2,w,h,w);
    }
    const rank=plaque(scene,"Runner",4.7,2.57,-4.18,2.98,"#ffde8a");
    const ledger=plaque(scene,"Daily tribute",-3.6,.55,1.17,2.66,"#fed48c");
    let lastPayment="",previous="";
    update=group=>{
      for(const {id,tower} of skyline){
        const t=group.turfControlByDistrict[id]/100;
        tower.scale.y=.34+t;
        tower.position.y=.93+tower.scale.y/2;
        tower.material.color.setHSL(.04+t*.43,.83,.59);
        tower.material.emissive.copy(tower.material.color);
      }
      const total=Object.values(group.tributeByDistrict??{}).reduce((sum,n)=>sum+n,0);
      const amount=Object.values(group.turfControlByDistrict).filter(n=>n>=100).length*25;
      const payment="$"+amount+" / day   ·   $"+total+" paid";
      if(payment!==lastPayment){
        lastPayment=payment;
        const ctx=ledger.material.map.image.getContext("2d");
        ctx.fillStyle="#21191b";ctx.fillRect(0,0,512,144);
        ctx.fillStyle="#ffc977";ctx.fillText(payment,256,89,485);
        ledger.material.map.needsUpdate=true;
      }
      const label=group.rank+(group.penthouseBadge?"  ◆":"");
      if(previous===label) return;
      previous=label;
      const ctx=rank.material.map.image.getContext("2d");
      ctx.fillStyle="#122631";ctx.fillRect(0,0,512,144);
      ctx.fillStyle="#ffdf8c";ctx.fillText(label,256,77,470);
      ctx.font="bold 22px system-ui";ctx.fillText(group.penthouseBadge?"PENTHOUSE BADGE":"SYNDICATE RANK",256,118);
      ctx.font="700 42px system-ui";rank.material.map.needsUpdate=true;
    };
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
      bench(left+1.6,2.65);
      planter(right-1,north+1.15);
    }
  }
  if(!ownerOffice){
    const theme=building.district;
    const rack=theme==="chip"||theme==="code";
    const label=rack?(theme==="chip"?"Model cluster":"Data exchange"):theme==="leaf"?"Battery storage":
      theme==="waves"?"Cargo manifest":"Executive concierge";
    const x=building.id==="tower"?-3:0,z=building.id==="tower"?-1.5:north+1.4;
    const glow=material(palette.accent,.88);
    if(rack||theme==="leaf"){
      for(const offset of [-1,0,1]){
        prop(palette.trim,x+offset,1.18,z,.92,2.36,.8,true);
        if(rack){
          for(let row=0;row<7;row++){
            prop(glow,x+offset,2.11-row*.27,z+.41,.64,.045,.03);
            prop("#e2f3ed",x+offset-.27,2.02-row*.27,z+.42,.07,.05,.03);
          }
        }else{
          for(let row=0;row<4;row++) prop(glow,x+offset,1.98-row*.45,z+.41,.65,.32,.05);
        }
      }
    }else{
      if(building.id!=="tower") desk(x,z);
      prop(glow,x,.7,z+.35,1.65,.075,.04);
      if(theme==="waves") for(const side of [-1,1]){
        prop("#ba7846",side*1.6,.5,z,.95,1,.91,true);
        prop("#f2c98f",side*1.6,.5,z+.46,.12,1,.02);
      }
    }
    plaque(scene,label,x,2.72,z+.44,2.78,palette.accent);
    if(building.landmark){
      const clerk=makeWalker(["tower","code","chip","leaf","waves"].indexOf(theme));
      const cx=theme==="tower"?-3:1.55,cz=theme==="tower"?-2.15:2.1;
      clerk.body.position.set(cx,0,cz);clerk.body.rotation.y=-.28;clerk.body.updateMatrixWorld();
      for(const {bone,color} of clerk.parts){
        const v=bone.getWorldPosition(new THREE.Vector3());
        prop(color,v.x,v.y,v.z,bone.scale.x,bone.scale.y,bone.scale.z);
      }
      collisions.push({x:cx,z:cz,w:.5,d:.42});
    }
  }
  for(const [mat,entries] of groups) batch(scene,cube,mat,entries);
  function dispose() {
    for(const mat of owned) mat.dispose();
    scene.traverse(object=>{
      if(object.isInstancedMesh) object.dispose();
      if(object.userData.plaque){
        object.material.map.dispose();
        object.material.dispose();
        object.geometry.dispose();
      }
    });
  }
  return { scene, terminals, collisions, width, length, roomName, dispose, update,
    spawn:{ x:0,z:south-2.62,yaw:0 } };
}
