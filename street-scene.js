import * as THREE from "three";

export const grid = 25;
const boxGeometry = new THREE.BoxGeometry();
const treeGeometry = new THREE.IcosahedronGeometry(1, 1);
const materialCache = new Map();
const shades = ["#9aabb0", "#b3a898", "#7b9fae", "#c3b9a7", "#85a9a0", "#9e98ae"];
const districtPalette = { tower: 2, chip: 5, code: 0, leaf: 4, waves: 1 };

export function material(color, glow = 0) {
  const key = color + ":" + glow;
  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshLambertMaterial({
      color, emissive:glow ? color : 0, emissiveIntensity:glow
    }));
  }
  return materialCache.get(key);
}

export function box(parent, color, x, y, z, w, h, d, angle = 0) {
  const mesh = new THREE.Mesh(boxGeometry, typeof color === "string" ? material(color) : color);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  mesh.rotation.y=angle;
  parent.add(mesh);
  return mesh;
}

function canvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function facade(color, floors, day) {
  const canvas=document.createElement("canvas");
  canvas.width=128; canvas.height=256;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle=color;
  ctx.fillRect(0,0,128,256);
  const floorHeight=256/floors;
  for(let row=0;row<floors;row++){
    const top=row*floorHeight;
    ctx.fillStyle="#e5e6d566";
    ctx.fillRect(0,top,128,1.2);
    for(let col=0;col<5;col++){
      const left=3+col*25;
      const lit=!day && (row*17+col*13+floors)%7<3;
      const glass=ctx.createLinearGradient(left,top,left+20,top+floorHeight);
      glass.addColorStop(0,lit?"#f7dfae":day?"#9cb7bc":"#314a60");
      glass.addColorStop(1,lit?"#966447":day?"#445e67":"#162e45");
      ctx.fillStyle="#263536";
      ctx.fillRect(left,top+2,21,floorHeight*.72);
      ctx.fillStyle=glass;
      ctx.fillRect(left+1,top+3,19,Math.max(2,floorHeight*.72-2));
      ctx.fillStyle="#cadae04c";
      ctx.fillRect(left+9.5,top+3,1,floorHeight*.68);
    }
  }
  return new THREE.MeshLambertMaterial({map:canvasTexture(canvas),emissive:"#c5dae4",emissiveIntensity:day?.04:.18});
}

function land(parent, points, height, color) {
  const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x*grid,-z*grid)));
  const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),material(color));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=height;
  parent.add(mesh);
}

export function plaque(parent, text, x, y, z, width, tint = "#9de9da", suffix = "") {
  const canvas=document.createElement("canvas");
  canvas.width=512;canvas.height=144;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#122631";
  ctx.fillRect(0,0,512,144);
  ctx.fillStyle=tint;
  ctx.fillRect(0,0,512,8);
  ctx.fillStyle="#eff8f7";
  ctx.textAlign="center";
  ctx.font="700 42px system-ui, sans-serif";
  ctx.fillText(text,256,suffix?70:93,478);
  if(suffix){
    ctx.fillStyle=tint;
    ctx.font="700 23px system-ui, sans-serif";
    ctx.fillText(suffix,256,111,470);
  }
  const texture = canvasTexture(canvas);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,width*144/512),new THREE.MeshBasicMaterial({map:texture}));
  mesh.userData.plaque = true;
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

const transform = new THREE.Object3D();
function batch(parent, geometry, mat, entries) {
  if(!entries.length) return;
  const instances = new THREE.InstancedMesh(geometry,mat,entries.length);
  entries.forEach(([x,y,z,w,h,d],index)=>{
    transform.position.set(x,y,z);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    instances.setMatrixAt(index,transform.matrix);
  });
  parent.add(instances);
}

export const mainland = [[3.4,-3.15],[5.7,-2.57],[7.3,-2.58],[9.7,-3.05],[14,-4.75],[25,-13],[4,-17]];

function streets(scene) {
  const dash=[], edges=[];
  function road(vertical,start,end,axis,major){
    const mid=(start+end)*grid/2;
    const length=(end-start)*grid;
    const fixed=axis*grid;
    const width=major?5.6:4.45;
    const x=vertical?fixed:mid, z=vertical?mid:fixed;
    box(scene,"#adada0",x,.018,z,vertical?width+1.0:length,.043,vertical?length:width+1);
    box(scene,"#4b5557",x,.046,z,vertical?width:length,.024,vertical?length:width);
    for(let pos=start+.13;pos<end-.08;pos+=.22){
      const at=pos*grid;
      dash.push([vertical?fixed:at,.067,vertical?at:fixed,vertical?.075:2.1,.008,vertical?2.1:.075]);
    }
    for(const side of [-1,1]){
      const edge=fixed+side*(width/2-.29);
      edges.push([vertical?edge:mid,.065,vertical?mid:edge,vertical?.055:length,.008,vertical?length:.055]);
    }
  }
  for(let y=1;y<9;y++) road(false,Math.max(0,2-y,y-7),Math.min(11,9+y,18-y),y,y===4);
  for(let x=1;x<11;x++) road(true,Math.max(0,2-x,x-9),Math.min(9,7+x,18-x),x,x===6);
  road(true,-5,-2.6,6,true);
  box(scene,"#768184",6*grid,-.32,-1.3*grid,7.9,.64,2.6*grid);
  road(true,-2.6,0,6,true);
  for(const side of [-1,1]){
    box(scene,"#b9b9a5",6*grid+side*3.65,.42,-1.3*grid,.13,.92,2.6*grid);
  }
  batch(scene,boxGeometry,material("#d6bf8d"),dash);
  batch(scene,boxGeometry,material("#dbe0d2"),edges);
}

export function makeStreetScene(outline, rawBuildings, hour) {
  const scene=new THREE.Scene();
  const sun=Math.max(0,Math.sin(Math.PI*(hour-6)/13));
  const day=sun>.16;
  scene.background=new THREE.Color(day?sun>.6?"#95b8c7":"#c5ae9a":"#233647");
  scene.fog=new THREE.FogExp2(scene.background,day?.0047:.0061);
  scene.add(new THREE.HemisphereLight(day?"#e0f0f9":"#aac6ef",day?"#aca38b":"#566674",day?2.0:1.19));
  const sunlight=new THREE.DirectionalLight(day?"#ffe1b7":"#afc9ec",day?2.2:.76);
  sunlight.position.set(-90,77,26);
  scene.add(sunlight);
  box(scene,"#3a677a",130,-1.52,100,1600,.17,1600);
  land(scene,outline,-.21,"#566d70");
  land(scene,outline,0,"#939a8d");
  land(scene,mainland,-.02,"#788d74");
  streets(scene);

  const trees=[], trunks=[], roofs=[], entryFrames=[], doors=[], doorDetails=[], lamps=[];
  const dayKey=day?"#c4ebd9":"#5ae8ce";
  const cachedFacades=new Map();
  const buildings=rawBuildings.map((building,index)=>{
    const x=building.x*grid, z=building.y*grid;
    const w=building.w*grid, d=building.d*grid;
    const h=Math.max(3.5,building.height*16);
    const palette = building.landmark?districtPalette[building.district]:(index+districtPalette[building.district])%shades.length;
    const floors=Math.min(22,Math.max(2,Math.round(h/3)));
    const key=palette+":"+floors;
    if(!cachedFacades.has(key)) cachedFacades.set(key,facade(shades[palette],floors,day));
    box(scene,cachedFacades.get(key),x,h/2,z,w,h,d);
    roofs.push([x,h+.13,z,w+.11,.26,d+.14]);
    if(h>11) roofs.push([x+w*.1,h+.66,z-d*.16,w*.42,.84,d*.34]);
    const frontDir=building.landmark || building.id.endsWith("-2")?1:-1;
    const front=z+frontDir*d/2;
    entryFrames.push([x,1.53,front+frontDir*.061,2.06,3.08,.12]);
    doors.push([x,1.35,front+frontDir*.137,1.72,2.69,.09]);
    doorDetails.push([x,1.36,front+frontDir*.19,.045,2.68,.038]);
    doorDetails.push([x-.18,1.05,front+frontDir*.21,.11,.07,.06],[x+.18,1.05,front+frontDir*.21,.11,.07,.06]);
    lamps.push([x,2.97,front+frontDir*.19,1.68,.13,.13]);
    if(building.landmark){
      plaque(scene,building.name,x,3.89,front+.12,Math.min(w*.84,7.8),"#8ee5d4","PUBLIC ENTRY");
      box(scene,"#5c757d",x,3.23,front+.87,Math.min(w*.8,5.5),.17,1.72);
    }
    return {...building,x,z,w,d,h,frontDir,doorZ:front+frontDir*1.2};
  });
  batch(scene,boxGeometry,material("#c2ccc4"),roofs);
  batch(scene,boxGeometry,material("#879294"),entryFrames);
  batch(scene,boxGeometry,material("#2b555d"),doors);
  batch(scene,boxGeometry,material("#9caea9"),doorDetails);
  batch(scene,boxGeometry,material(dayKey,.35),lamps);

  for(let i=0;i<6;i++){
    const x=(3.55+i*.53)*grid;
    box(scene,"#968577",x,-.1,9.32*grid,6.7,.42,22);
    for(const side of [-1,1]) box(scene,"#a2aaa0",x+side*3.19,.38,9.32*grid,.1,.78,22);
  }
  box(scene,"#b7ad94",4.95*grid,.025,8.8*grid,86,.05,5.1);
  for(let i=0;i<29;i++){
    const x=(1.1+(i%14)*.655)*grid, z=(i<14?8.75:6.85)*grid;
    if(buildings.some(b=>Math.abs(b.x-x)<b.w/2+1.1 && Math.abs(b.z-z)<b.d/2+1.1)) continue;
    const canopy=1.04+(i%4)*.14;
    trunks.push([x,.81,z,.21,1.62,.21]);
    trees.push([x,2.02,z,canopy,1.48,canopy]);
  }
  for(let i=2;i<=9;i++){
    const x=i*grid+3.4;
    for(const z of [4*grid+3.25,7*grid-3.24]){
      trunks.push([x,2.05,z,.12,4.1,.12]);
      lamps.push([x,4.18,z,.39,.15,.39]);
    }
  }
  // A passage marker and benches make the green district visible at street level.
  for(const [x,z] of [[9.3,6.8],[9.75,6.8],[4.13,8.83],[4.67,8.83]]){
    box(scene,"#876c54",x*grid,.49,z*grid,2,.18,.57);
    box(scene,"#4f5955",x*grid,.23,z*grid,1.55,.46,.27);
  }
  batch(scene,boxGeometry,material("#625846"),trunks);
  batch(scene,treeGeometry,material("#54765d"),trees);
  batch(scene,boxGeometry,material("#dce8d4",day?.1:.7),lamps.slice(buildings.length));
  return {scene,buildings};
}
