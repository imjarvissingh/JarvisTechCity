import * as THREE from "three";

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
function smoothstep(a,b,x){
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
export function hash2(x,z){
  const n=Math.sin(x*127.1+z*311.7)*43758.5453123;
  return n-Math.floor(n);
}
function fbm(x,z,n=4){
  let sum=0,amp=.5;
  for(let i=0;i<n;i++){
    const a=Math.floor(x),b=Math.floor(z),u=smoothstep(0,1,x-a),v=smoothstep(0,1,z-b);
    const low=hash2(a,b)*(1-u)+hash2(a+1,b)*u;
    const high=hash2(a,b+1)*(1-u)+hash2(a+1,b+1)*u;
    sum+=amp*(2*(low*(1-v)+high*v)-1);
    x*=2.03;z*=2.03;amp*=.5;
  }
  return sum;
}
export const WORLD_ZONES={
  cityNorthEdgeZ:-260,
  overlookCenter:{x:0,z:-560,y:48,radius:28},
  lakeCenter:{x:-115,z:-650,y:42,radius:52},
  kailashCenter:{x:0,z:-860,baseRadius:230,summitHeight:265}
};
export function getHillRoadCenterX(z){
  const t=clamp((-260-z)/300);
  return Math.sin(t*Math.PI*3)*68*Math.sin(t*Math.PI);
}
export const routeX=z=>z>=-260?150*smoothstep(-260,-125,z):getHillRoadCenterX(z);
export const sanctuary=p=>Math.hypot(p.x,p.z+560)<=WORLD_ZONES.overlookCenter.radius;
export const hillStation={x:routeX(-475),z:-475};
export function getTerrainHeight(x,z){
  if(z>=-260) return 0;
  const base=48*smoothstep(-260,-560,z);
  // The perpendicular width projects to a wider X interval on tight bends.
  const mask=z>=-570?smoothstep(15,28,Math.abs(x-routeX(z))):1;
  const d=Math.hypot(x,z+560);
  let h=base+mask*smoothstep(-260,-315,z)*(fbm(x*.0085,z*.0085)*14+fbm(x*.03,z*.03,2)*2.2);
  h=48+(h-48)*smoothstep(19,38,d);
  const lake=Math.hypot(x+115,z+650);
  const dz=z+860;
  const radius=(Math.abs(.92*x-.39*dz)+Math.abs(.39*x+.92*dz))*.78+Math.hypot(x,dz)*.22;
  if(radius<230){
    const u=1-radius/230,body=u**1.38*265;
    const ledge=(Math.sin(body*.26)*3.2+Math.sin(body*.52)*.8)*smoothstep(.05,.55,u);
    h=Math.max(h,48+body+ledge+fbm(x*.022,z*.022)*8.5*(1-u*.55));
  }
  // Grade a clear sightline down to the western lake from the parking bay.
  const vista=smoothstep(18,40,d)*smoothstep(58,18,Math.abs(.616*x-.787*(z+560)));
  if(x<0&&z<-560) h-=vista*Math.max(0,h-43);
  return 37.5+(h-37.5)*smoothstep(39,65,lake);
}
export function getTerrainNormal(x,z,eps=.75,out=new THREE.Vector3()){
  const h=getTerrainHeight;
  return out.set(h(x-eps,z)-h(x+eps,z),2*eps,h(x,z-eps)-h(x,z+eps)).normalize();
}
export function createMountainTextures(size=512){
  const canvases=[0,1].map(()=>{
    const c=document.createElement("canvas");c.width=c.height=size;return c;
  });
  const contexts=canvases.map(c=>c.getContext("2d"));
  const images=contexts.map(c=>c.createImageData(size,size));
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const a=x/size*Math.PI*2,v=y/size;
    const grain=fbm(Math.cos(a)*2.2+v*3.1,Math.sin(a)*2.2+v*7.4);
    const strata=.5+.5*Math.sin(v*Math.PI*28+grain*2.4);
    const i=4*(y*size+x);
    // Keep snow bright when the texture is multiplied by elevation colors.
    const shade=193+strata*54+grain*24;
    for(let j=0;j<3;j++){
      images[0].data[i+j]=shade;
      images[1].data[i+j]=242-strata*35+grain*12;
    }
    images[0].data[i+3]=images[1].data[i+3]=255;
  }
  const [map,roughnessMap]=canvases.map((canvas,i)=>{
    contexts[i].putImageData(images[i],0,0);
    const tex=new THREE.CanvasTexture(canvas);
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(10,10);
    return tex;
  });
  map.colorSpace=THREE.SRGBColorSpace;
  return {map,roughnessMap};
}
export function applyElevationVertexColors(geometry){
  const {position:p,normal:n}=geometry.attributes;
  const colors=new Float32Array(p.count*3),c=new THREE.Color();
  const meadow=new THREE.Color("#496849"),rock=new THREE.Color("#686778"),snow=new THREE.Color("#eff7ff");
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),up=clamp(n.getY(i)),line=92-up*22;
    c.copy(meadow).lerp(rock,clamp(smoothstep(42,78,y)+(1-up)*.55));
    c.lerp(snow,smoothstep(line,line+28,y)*smoothstep(.46,.88,up)).toArray(colors,i*3);
  }
  geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
}
export function asphalt(lines=false){
  const canvas=document.createElement("canvas");canvas.width=256;canvas.height=512;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#736f6b";ctx.fillRect(0,0,256,512);
  for(let i=0;i<5000;i++){
    ctx.fillStyle=hash2(i,1)>.45?"#251e2044":"#f2debb45";
    ctx.fillRect(hash2(i,2)*256,hash2(i,3)*512,2,3);
  }
  for(const track of [40,88,168,216]){
    for(let i=-9;i<10;i++){
      ctx.fillStyle="rgba(34,29,37,"+(.22*(1-Math.abs(i)/10))+")";
      ctx.fillRect(track+i,0,1,512);
    }
  }
  ctx.fillStyle="#423c3b96";
  for(let i=0;i<5;i++){
    const x=hash2(i,7)*230,y=hash2(i,8)*490;
    for(let j=0;j<38;j++) ctx.fillRect(x+j,y+Math.sin(j*.42)+j*.36+hash2(i,j)*2,2,2);
  }
  const roughnessMap=new THREE.CanvasTexture(canvas);
  roughnessMap.anisotropy=8;
  roughnessMap.wrapT=THREE.RepeatWrapping;
  if(lines){
    ctx.fillStyle="#d9dfe8";
    for(const x of [10,241]) ctx.fillRect(x,0,5,512);
    ctx.fillStyle="#ffb636";
    for(let y=16;y<512;y+=64) ctx.fillRect(125,y,6,34);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.anisotropy=8;map.colorSpace=THREE.SRGBColorSpace;map.wrapT=THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({map,roughnessMap,roughness:.96,metalness:.12});
}
export function buildHillStationRoad({segments=160,halfWidth=5.4,skirtDrop=5.5,postEvery=4,start=-260,end=-560}={}){
  const group=new THREE.Group(),points=[],walls=[],uv=[],faces=[],sides=[],posts=[],stoneUV=[];
  const dummy=new THREE.Object3D();
  let arc=0,lastX=routeX(start),lastZ=start;
  for(let i=0;i<=segments;i++){
    const z=start+(end-start)*i/segments,x=routeX(z);
    const dx=(routeX(z-.25)-routeX(z+.25))*2;
    const rx=1/Math.hypot(1,dx),rz=dx*rx;
    arc+=Math.hypot(x-lastX,z-lastZ);lastX=x;lastZ=z;
    for(const side of [-1,1]){
      const a=x+side*halfWidth*rx,b=z+side*halfWidth*rz,h=getTerrainHeight(a,b)+.1;
      points.push(a,h,b);uv.push((side+1)/2,arc/14);
      walls.push(a,h,b,a,h-skirtDrop,b);stoneUV.push(arc/30,0,arc/30,.25);
      if(i&&i<segments&&i%postEvery===0&&z>-539&&Math.abs(z+475)>12){
        dummy.position.set(a+side*rx*.28,h+.45,b+side*rz*.28);
        dummy.rotation.y=Math.atan2(dx,-1);dummy.updateMatrix();posts.push(dummy.matrix.clone());
      }
    }
    if(i===segments) continue;
    const r=i*2,w=i*4;
    faces.push(r,r+1,r+2,r+1,r+3,r+2);
    sides.push(w,w+1,w+4,w+4,w+1,w+5,w+2,w+6,w+3,w+3,w+6,w+7);
  }
  function mesh(vertices,coords,indices,mat){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(coords,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo,mat));
  }
  mesh(points,uv,faces,asphalt(true));
  mesh(walls,stoneUV,sides,new THREE.MeshStandardMaterial({color:0x696d72,roughness:.92,side:THREE.DoubleSide,...createMountainTextures(64)}));
  const rails=new THREE.InstancedMesh(new THREE.BoxGeometry(.14,.9,.14),new THREE.MeshStandardMaterial({color:0xdde1eb,metalness:.54}),posts.length);
  posts.forEach((m,i)=>rails.setMatrixAt(i,m));rails.instanceMatrix.needsUpdate=true;
  group.add(rails);
  return group;
}
