import * as THREE from "three";
import {box,batch,material,plaque,treeShadows} from "./street-scene.js";
import {getTerrainHeight as height,routeX,hash2,buildHillStationRoad,createMountainTextures,applyElevationVertexColors} from "./terrain-and-road.js";

export function mistTexture(){
  const c=document.createElement("canvas");c.width=c.height=64;
  const ctx=c.getContext("2d"),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,"#fff");g.addColorStop(1,"#ffffff00");
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return new THREE.CanvasTexture(c);
}

export function highlands(scene){
  const horizonGroup=new THREE.Group(),land=new THREE.Group();
  horizonGroup.name="horizonGroup";
  land.name="land";
  scene.add(horizonGroup,land);
  const terrainGeo=new THREE.PlaneGeometry(720,1020,300,425);
  terrainGeo.rotateX(-Math.PI/2);terrainGeo.translate(0,0,-630);
  const p=terrainGeo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    const shoulder=Math.abs(x-routeX(z));
    const cut=z>-555&&shoulder<14?.24:0;
    p.setY(i,height(x,z)-cut-.04);
    if(z<-612) terrainGeo.attributes.uv.setY(i,(p.getY(i)+z*.04)/830);
  }
  terrainGeo.computeVertexNormals();
  applyElevationVertexColors(terrainGeo);
  const terrain=new THREE.Mesh(terrainGeo,new THREE.MeshStandardMaterial({
    ...createMountainTextures(256),vertexColors:true,roughness:.93
  }));
  horizonGroup.add(terrain);
  land.add(buildHillStationRoad(),buildHillStationRoad({start:-125,end:-260,segments:80}));
  const water=new THREE.Mesh(new THREE.CircleGeometry(52,80),new THREE.MeshPhongMaterial({color:"#337f92",specular:"#aaddff",shininess:45}));
  water.rotation.x=-Math.PI/2;water.position.set(-115,42,-650);land.add(water);
  const trees=[],trunks=[];
  for(let i=0;i<1350;i++){
    const z=-166-hash2(i,1)*574,x=hash2(i,2)*430-185;
    if((x<0&&z<-560&&Math.abs(.616*x-.787*(z+560))<32)||Math.abs(x-routeX(z))<21||Math.hypot(x+115,z+650)<59||Math.hypot(x,z+560)<40||
      (z<-562&&Math.abs(x)<45)||height(x,z)>70) continue;
    const h=4+hash2(i,3)*10,y=height(x,z);
    trunks.push([x,y+h*.2-1,z,.38,h*.45+2,.38]);
    for(let j=0;j<3;j++) trees.push([x,y+h*(.4+j*.22),z,h*(.23-j*.047),h*.52,h*(.23-j*.047)]);
  }
  treeShadows(land,trunks,height);
  batch(land,new THREE.BoxGeometry(),material("#534339"),trunks);
  batch(land,new THREE.ConeGeometry(1,1,7),material("#194d41"),trees);
  for(const z of [-452,-470,-489,-505]) for(const side of [-1,1]){
    const x=routeX(z)+side*20,h=height(x,z);
    const cottage=new THREE.Group();cottage.position.set(x,h,z);
    cottage.rotation.y=-side*Math.PI/2;land.add(cottage);
    box(cottage,"#c9a478",0,.45,0,7,5,5);
    for(const sign of [-1,1]) {
      const roof=box(cottage,"#68362d",sign*2,3.7,0,4.7,.26,6);
      roof.rotation.z=-sign*.4;
      box(cottage,material("#ffb044",1.45),sign*2,1.7,2.55,1.52,1.27,.09);
      box(cottage,"#653e24",sign*2,1.7,2.62,.09,1.3,.08);
    }
    box(cottage,"#54362a",0,1.2,2.52,1.4,2.5,.07);
    if(z===-470){
      for(let j=-3;j<=3;j++) box(cottage,j%2?"#dd5a37":"#ffe5ae",j,2.6,4,1,.14,3);
      box(cottage,"#895232",0,.27,5,5,1.6,.8);
      plaque(cottage,"Mountain tea",0,2.5,5.55,3,"#ffd690");
    }
  }
  box(land,"#565e65",4.5,47.97,-562,20,.17,12);
  for(const x of [7,11]) box(land,"#73513a",x,49,-568,.15,2,.15);
  box(land,"#73513a",routeX(-475)+9,height(routeX(-475),-475),-475,.2,4,.2);
  for(const x of [-13,-10,-7]) {
    box(land,"#664531",x,48.48,-568,2.7,.19,.7);
    for(const side of [-1,1]) box(land,"#36281e",x+side,48.23,-568,.19,.55,.55);
  }
  for(let j=0;j<5;j++) box(land,"#ffe7a1",2+j*2.8,48.07,-565,.09,.02,5.2);
  plaque(land,"Kailash Parwat",9,50,-568,5,"#ffe0a2","SANCTUARY   /   48 M");
  plaque(land,"Hill Station",routeX(-475)+9,height(routeX(-475),-475)+2,-475,4,"#ffbf74","TEA  •  LODGING");
  const flags=[];
  for(const z of [-570,-471]){
    const x=routeX(z),y=height(x,z);
    for(const sign of [-1,1]) box(land,"#745036",x+sign*10,y+1.5,z,.14,7,.14);
    for(let j=0;j<32;j++){
      const flag=box(land,["#2263ae","#f4f1dd","#b73539","#31a475","#ffc441"][j%5],x-9.7+j*.625,y+4.5-.96*Math.sin(j*.1),z,.58,.81,.035);
      box(land,"#4a3834",flag.position.x,flag.position.y+.4,z,.68,.04,.04);
      flags.push(flag);
    }
  }
  const clouds=[],mist=mistTexture();
  for(let i=0;i<22;i++){
    const part=new THREE.Sprite(new THREE.SpriteMaterial({map:mist,opacity:.66,depthWrite:false,fog:false}));
    part.position.set(0,166+65*(i%2)+hash2(i,7)*26,-766+hash2(i,5)*45);
    part.scale.set(134,35,1);horizonGroup.add(part);clouds.push(part);
  }
  let cloudFrame=-1;
  return (t,z,coarse=false)=>{
    land.visible=z<40;
    if(land.visible) flags.forEach((f,i)=>f.rotation.x=.3+.35*Math.sin(t*3+i*.55));
    const frame=Math.floor(t*20);
    if(coarse&&!land.visible&&frame===cloudFrame) return;
    cloudFrame=frame;
    clouds.forEach((c,i)=>c.position.x=(i*81+t*1.9)%440-220);
  };
}
