import {asphalt,hash2} from "./terrain-and-road.js";
import * as THREE from "three";

export const grid = 25;
const boxGeometry = new THREE.BoxGeometry();
const treeGeometry = new THREE.IcosahedronGeometry(1, 1);
const materialCache = new Map();
const shades = ["#e3c6a1","#da997d","#86b9b2","#e9cd9e","#a9bb8a","#b5a3af"];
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

function facade(color, floors, day, finish) {
  const canvas=document.createElement("canvas");
  canvas.width=128; canvas.height=256;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle=color;
  ctx.fillRect(0,0,128,256);
  for(let i=0;i<3200;i++){
    ctx.fillStyle=hash2(i,5)>.5?"#74361d24":"#fff9cb40";
    ctx.fillRect(hash2(i,2)*128,hash2(i,4)*256,finish==="concrete"?2.8:1,1);
  }
  if(finish==="metal"){
    for(let x=0;x<128;x+=4){
      ctx.fillStyle="#39454c69";ctx.fillRect(x,0,2,256);
      ctx.fillStyle="#fffdec79";ctx.fillRect(x+2,0,1,256);
    }
  }else if(finish==="concrete"){
    for(let row=0;row<256;row+=32){
      ctx.fillStyle="#624c4544";ctx.fillRect(0,row,128,1);
      for(let i=0;i<12;i++) ctx.fillRect(hash2(i,row)*128,row,1,hash2(i,9)*9);
    }
  }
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

function tiles(){
  const c=document.createElement("canvas");c.width=c.height=128;
  const ctx=c.getContext("2d");
  for(let row=0;row<16;row++) for(let col=0;col<16;col++){
    const x=col*8,y=row*8;
    ctx.fillStyle=hash2(col,row)>.55?"#b46142":"#c77a52";
    ctx.fillRect(x,y,8,8);
    ctx.fillStyle="#6c372a";ctx.fillRect(x,y,1,8);ctx.fillRect(x,y,8,1);
    ctx.fillStyle="#ffb983";ctx.fillRect(x+2,y+1,1,7);
  }
  return new THREE.MeshLambertMaterial({map:canvasTexture(c)});
}

// One shadow mesh per grove, with the rim sampled against the ground.
export function treeShadows(parent,entries,elevation=()=>0){
  const vertices=[];
  for(const [x,,z] of entries){
    const point=a=>{
      const u=x+1.27*Math.cos(a),v=z+.76*Math.sin(a);
      return [u,elevation(u,v)+.08,v];
    };
    for(let i=0;i<12;i++) vertices.push(x,elevation(x,z)+.08,z,...point((i+1)*Math.PI/6),...point(i*Math.PI/6));
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  parent.add(new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:"#282339",transparent:true,opacity:.32,depthWrite:false})));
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
export function batch(parent, geometry, mat, entries) {
  if(!entries.length) return;
  const instances = new THREE.InstancedMesh(geometry,mat,entries.length);
  entries.forEach(([x,y,z,w,h,d],index)=>{
    transform.position.set(x,y,z);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    instances.setMatrixAt(index,transform.matrix);
  });
  parent.add(instances);
  return instances;
}

export const mainland = [[3.4,-3.15],[5.7,-2.57],[7.3,-2.58],[9.7,-3.05],[14,-4.75],[25,-13],[4,-17]];

function streets(scene) {
  const dash=[], edges=[],wet=asphalt();
  function road(vertical,start,end,axis,major){
    const mid=(start+end)*grid/2;
    const length=(end-start)*grid;
    const fixed=axis*grid;
    const width=major?5.6:4.45;
    const x=vertical?fixed:mid, z=vertical?mid:fixed;
    box(scene,"#adada0",x,.018,z,vertical?width+1.0:length,.043,vertical?length:width+1);
    const surface=wet.clone();
    for(const key of ["map","roughnessMap"]){
      surface[key]=wet[key].clone();
      surface[key].repeat.y=length/12;
    }
    box(scene,surface,x,.046,z,width,.024,length,vertical?0:Math.PI/2);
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

function addSky(scene,hour) {
  const daylight=hour>=7 && hour<17;
  const dark=hour>=20.2 || hour<5.6;
  const color=value=>new THREE.Color(value);
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1120,24,14),new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false,
    uniforms:{
      sunDirection:{value:new THREE.Vector3()},
      top:{value:color(dark?"#212d56":daylight?"#68a0be":"#5d6caa")},
      horizon:{value:color(dark?"#625272":daylight?"#edd5ba":"#efa17e")},
      sand:{value:color(dark?"#4b4463":daylight?"#c6b49e":"#dd8d84")},
      dusk:{value:dark?0:daylight?.25:1}
    },
    vertexShader:`
      varying vec3 vDirection;
      void main(){
        vDirection=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader:`
      uniform vec3 sunDirection;
      uniform vec3 top;
      uniform vec3 horizon;
      uniform vec3 sand;
      uniform float dusk;
      varying vec3 vDirection;
      void main(){
        vec3 direction=normalize(vDirection);
        float height=direction.y;
        vec3 sky=mix(horizon,top,smoothstep(-0.03,0.56,height));
        sky=mix(sky,sand,smoothstep(0.005,0.22,-height));
        float glow=max(dot(direction,sunDirection),0.0);
        sky+=dusk*(pow(glow,45.0)*vec3(0.20,0.073,0.039)+smoothstep(0.9989,0.9992,glow)*vec3(.87,.55,.23));
        float cloud=sin(direction.x*24.0+height*19.0)*sin(direction.z*28.0);
        sky+=smoothstep(0.76,1.0,cloud)*smoothstep(0.05,0.15,height)*(1.0-smoothstep(0.16,0.28,height))*vec3(.12,.07,.08);
        gl_FragColor=vec4(sky,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  sky.position.set(135,0,120);
  sky.renderOrder=-10;
  scene.add(sky);
  return sky;
}

function palms(scene,buildings){
  const geometry=new THREE.BufferGeometry();
  const vertices=[];
  const trunks=[];
  const points=[];
  for(let i=0;i<15;i++) points.push([(.85+i*.66)*grid,8.89*grid]);
  for(let i=0;i<6;i++) points.push([(1.9+i*1.37)*grid,7.88*grid]);
  for(const [x,z] of points){
    if(buildings.some(b=>Math.abs(b.x-x)<b.w/2+.46&&Math.abs(b.z-z)<b.d/2+.46)) continue;
    const height=3.75+(Math.sin(x)*.5+.5)*1.36;
    trunks.push([x,height/2,z,.16,height,.16]);
    for(let leaf=0;leaf<7;leaf++){
      const a=leaf/7*Math.PI*2+x*.11;
      const dx=Math.cos(a), dz=Math.sin(a), length=1.42+(leaf%3)*.25;
      const mid=[x+dx*length*.51,height+.43,z+dz*length*.51];
      const base=[x,height-.12,z];
      const end=[x+dx*length,height-.61,z+dz*length];
      const wingA=[mid[0]+dz*.34,mid[1]-.16,mid[2]-dx*.34];
      const wingB=[mid[0]-dz*.34,mid[1]-.16,mid[2]+dx*.34];
      vertices.push(...base,...wingA,...mid,...base,...mid,...wingB,...mid,...wingA,...end,...mid,...end,...wingB);
    }
  }
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  scene.add(new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({color:"#547a68",side:THREE.DoubleSide})));
  batch(scene,boxGeometry,material("#887e69"),trunks);
  treeShadows(scene,trunks);
}

export function makeStreetScene(outline, rawBuildings, hour) {
  const scene=new THREE.Scene();
  const sun=Math.max(0,Math.sin(Math.PI*(hour-6)/13));
  const day=sun>.22 && hour<18;
  const sunset=hour>=17 && hour<20.2;
  scene.background=new THREE.Color("#675a83");
  scene.fog=new THREE.FogExp2(sunset?"#cb8f94":day?"#b4aeb0":"#484661",day?.0038:.0047);
  const sky=addSky(scene,hour);
  const ambient=new THREE.HemisphereLight(day?"#d8e8f2":"#b8b5eb",sunset?"#de8c82":day?"#aca38b":"#65778b",day?1.92:1.28);
  scene.add(ambient);
  const sunlight=new THREE.DirectionalLight(sunset?"#ffd3a0":day?"#ffe6c1":"#c0b5ed",day?2.18:sunset?1.86:.8);
  sunlight.position.set(-90,77,26);
  scene.add(sunlight);
  box(scene,sunset?"#54758b":"#3a687b",130,-1.52,100,1600,.17,1600);
  land(scene,outline,-.21,"#566d70");
  land(scene,outline,0,"#939a8d");
  land(scene,mainland,-.02,"#788d74");
  streets(scene);

  const trees=[], trunks=[], roofs=[], entryFrames=[], doors=[], doorDetails=[], lamps=[];
  const awnings=[[],[],[]];
  const dayKey=day?"#c4ebd9":"#6ce4db";
  const cachedFacades=new Map(),walls=[];
  const buildings=rawBuildings.map((building,index)=>{
    const x=building.x*grid, z=building.y*grid;
    const w=building.w*grid, d=building.d*grid;
    const h=Math.max(3.5,building.height*16);
    const palette = building.landmark?districtPalette[building.district]:(index+districtPalette[building.district])%shades.length;
    const floors=Math.min(22,Math.max(2,Math.round(h/3)));
    const finish=building.district==="waves"?"metal":palette%2?"stucco":"concrete";
    const key=palette+":"+floors+":"+finish;
    if(!cachedFacades.has(key)){
      const night=facade(shades[palette],floors,false,finish);
      night.emissiveMap=night.map;
      night.emissiveIntensity=.52;
      cachedFacades.set(key,{day:facade(shades[palette],floors,true,finish),night,entries:[]});
    }
    const pair=cachedFacades.get(key);
    pair.entries.push([x,h/2,z,w,h,d]);
    roofs.push([x,h+.13,z,w+.11,.26,d+.14]);
    if(h>11) roofs.push([x+w*.1,h+.66,z-d*.16,w*.42,.84,d*.34]);
    const frontDir=building.landmark || building.id.endsWith("-2")?1:-1;
    const front=z+frontDir*d/2;
    entryFrames.push([x,1.53,front+frontDir*.061,2.06,3.08,.12]);
    doors.push([x,1.35,front+frontDir*.137,1.72,2.69,.09]);
    doorDetails.push([x,1.36,front+frontDir*.19,.045,2.68,.038]);
    doorDetails.push([x-.18,1.05,front+frontDir*.21,.11,.07,.06],[x+.18,1.05,front+frontDir*.21,.11,.07,.06]);
    lamps.push([x,2.97,front+frontDir*.19,1.68,.13,.13]);
    if(z>grid*7.5 && !building.landmark){
      const bucket=awnings[index%awnings.length];
      bucket.push([x,3.02,front+frontDir*.58,w*.88,.14,1.22]);
      bucket.push([x,Math.min(h-.2,4.05),front+frontDir*.083,w*.9,.115,.12]);
    }
    if(building.landmark){
      const tint=building.color??"#8ee5d4";
      plaque(scene,building.name,x,3.89,front+.12,Math.min(w*.84,7.8),tint,"PUBLIC ENTRY");
      box(scene,material(tint,.76),x,3.36,front+1.71,Math.min(w*.8,5.5),.105,.08);
      if(h>13){
        box(scene,material(tint,.65),x,h-.33,front+.077,w*.91,.12,.1);
        box(scene,material(tint,.48),x-w*.46,h*.62,front+.085,.12,h*.7,.12);
      }
      box(scene,"#5c757d",x,3.23,front+.87,Math.min(w*.8,5.5),.17,1.72);
    }
    return {...building,x,z,w,d,h,frontDir,doorZ:front+frontDir*1.2};
  });
  for(const pair of cachedFacades.values()) walls.push([batch(scene,boxGeometry,pair.day,pair.entries),pair]);
  palms(scene,buildings);
  awnings.forEach((entries,i)=>batch(scene,boxGeometry,material(["#ff9b85","#82d3c1","#c2a1d3"][i],.35),entries));
  batch(scene,boxGeometry,tiles(),roofs);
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
  for(const [x,text,tint] of [[3.55,"HARBOUR WALK","#ffd09a"],[5.67,"JARVIS MARINA","#ff85ac"]]){
    box(scene,"#72909a",x*grid,1.69,8.87*grid,.14,3.36,.12);
    const sign=plaque(scene,text,x*grid,2.74,8.87*grid-.12,3.9,tint);
    sign.rotation.y=Math.PI;
  }
  for(let i=0;i<29;i++){
    const x=(1.1+(i%14)*.655)*grid, z=(i<14?8.75:6.85)*grid;
    if(buildings.some(b=>Math.abs(b.x-x)<b.w/2+1.1 && Math.abs(b.z-z)<b.d/2+1.1)) continue;
    const canopy=1.04+(i%4)*.14;
    trunks.push([x,.81,z,.21,1.62,.21]);
    trees.push([x,2.02,z,canopy,1.48,canopy]);
  }
  treeShadows(scene,trunks);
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
  const bulbs=material("#ffe6ba",.9);
  const poles=lamps.slice(buildings.length);
  batch(scene,boxGeometry,bulbs,poles);
  // Transparent ground projections share two textures regardless of traffic count.
  const projection=new THREE.PlaneGeometry(1,1);
  function glow(beam){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext("2d");
    for(let y=0;y<96;y++){
      const r=beam?48-.42*y:48;
      const gradient=ctx.createLinearGradient(48-r,0,48+r,0);
      gradient.addColorStop(0,"#ffda8400");
      gradient.addColorStop(.5,"#ffc572");
      gradient.addColorStop(1,"#ffda8400");
      ctx.fillStyle=gradient;
      ctx.globalAlpha=beam?y/160:.55*Math.sin(Math.PI*y/96)**2;
      ctx.fillRect(0,y,96,1);
    }
    return new THREE.MeshBasicMaterial({map:canvasTexture(canvas),transparent:true,
      blending:THREE.AdditiveBlending,depthWrite:false});
  }
  const wash=glow(false),beam=glow(true);
  function project(parent,mat,x,y,z,w,h){
    const plane=new THREE.Mesh(projection,mat);
    plane.rotation.x=-Math.PI/2;
    plane.scale.set(w,h,1);plane.position.set(x,y,z);
    parent.add(plane);
  }
  for(const [x,,z] of poles) project(scene,wash,x,.084,z,9,9);
  const u=sky.material.uniforms;
  const blend=(out,a,b,t)=>out.set(a).lerp(new THREE.Color(b),t);
  let previous;
  function updateLighting(minutes,vehicles,eye){
    sky.position.copy(eye);
    const night=minutes>=1110||minutes<360;
    if(previous!==minutes){
      const angle=(minutes-360)*Math.PI/750;
      const height=Math.sin(angle);
      const light=THREE.MathUtils.smoothstep(height,-.32,.34);
      const warmth=1-THREE.MathUtils.smoothstep(Math.abs(height),0,.74);
      u.sunDirection.value.set(Math.cos(angle),height,-.33).normalize();
      sunlight.position.copy(u.sunDirection.value).multiplyScalar(150);
      sunlight.intensity=.38+1.9*light;
      ambient.intensity=1.12+light*1.52;
      blend(ambient.color,"#a4aeef","#6ba3be",light);
      blend(ambient.groundColor,"#636681","#5c4938",light);
      blend(sunlight.color,"#9cafff","#ffbe73",light).lerp(new THREE.Color("#ffa064"),warmth);
      blend(u.top.value,"#101939","#5097c6",light);
      blend(u.horizon.value,"#49436c","#ffd7a4",light).lerp(new THREE.Color("#ff986c"),warmth);
      u.sand.value.copy(u.horizon.value).multiplyScalar(.7);
      u.dusk.value=light;
      scene.fog.color.copy(u.horizon.value);
      scene.fog.density=.0047-light*.0009;
      bulbs.emissiveIntensity=night?1.8:0;
      wash.visible=beam.visible=night;
      for(const [mesh,pair] of walls) mesh.material=night?pair.night:pair.day;
      previous=minutes;
    }
    if(night) for(const vehicle of vehicles){
      if(!vehicle||vehicle.userData.lights) continue;
      vehicle.userData.lights=true;
      const bike=vehicle.userData.kind===0||vehicle.userData.bike;
      for(const x of bike?[0]:[-.58,.58]) project(vehicle,beam,x,.05,bike?-4.5:-5.8,3.7,8);
    }
  }
  return {scene,buildings,updateLighting};
}
