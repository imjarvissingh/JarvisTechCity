import {routeX,sanctuary} from "./terrain-and-road.js";

export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function impact(hp,speed){
  return clamp(hp-Math.round(Math.max(0,Math.abs(speed)-4)*3.6),0,100);
}
export function lead(from,p,velocity={x:0,z:0}){
  const t=clamp(Math.hypot(from.x-p.x,from.z-p.z)/28,.15,.85);
  return {x:p.x+velocity.x*t,z:p.z+velocity.z*t};
}

// Connect shared intersections with directed right-hand edges. Curved mountain
// segments use the same lateral normal as the ribbon builder.
export function makeLanes(){
  const nodes=new Map();
  function node(x,z){
    const key=x+":"+z;
    if(!nodes.has(key)) nodes.set(key,{x,z,edges:new Map()});
    return nodes.get(key);
  }
  const north=[];
  for(let z=0;z>=-560;z-=4) north.push([routeX(z),z]);
  const routes=[
    [[50,125],[150,125],[150,75],[225,75],[225,150],[200,150],[200,200],[100,200],[100,175],[50,175]],
    [[50,100],[200,100],[200,175],[150,175],[150,125],[50,125]],
    [[75,50],[225,50],[225,175],[100,175],[100,200],[75,200]],
    [[150,125],...north,...north.slice(0,-1).reverse()]
  ];
  function connect(path){
    const vertices=path.map(([x,z])=>node(x,z));
    return vertices.map((a,i)=>{
      const b=vertices[(i+1)%vertices.length];
      if(!a.edges.has(b)){
        const length=Math.hypot(b.x-a.x,b.z-a.z);
        a.edges.set(b,{a,b,length,dx:(b.x-a.x)/length,dz:(b.z-a.z)/length});
      }
      return a.edges.get(b);
    });
  }
  return routes.flatMap(path=>[connect(path),connect(path.slice().reverse())]);
}

export function lanePose(path,distance){
  let i=0;
  while(distance>=path[i].length){
    distance-=path[i].length;i=(i+1)%path.length;
  }
  const e=path[i],prev=path[(i+path.length-1)%path.length],next=path[(i+1)%path.length];
  const offset=e.a.z<0?1.65:1.09;
  const joint=(a,b,v)=>{
    const scale=offset/Math.max(1,1+a.dx*b.dx+a.dz*b.dz);
    return {x:v.x-(a.dz+b.dz)*scale,z:v.z+(a.dx+b.dx)*scale};
  };
  const a=joint(prev,e,e.a),b=joint(e,next,e.b);
  const f=distance/e.length;
  return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,dx:e.dx,dz:e.dz};
}

export function safeSpeed(p,vehicles,walkers,max){
  let limit=max;
  function check(q,width,stop){
    const x=q.x-p.x,z=q.z-p.z;
    const along=x*p.dx+z*p.dz;
    if(along>.01&&along<16&&Math.abs(x*p.dz-z*p.dx)<width)
      limit=Math.min(limit,Math.max(0,(along-stop)*1.35));
  }
  for(const v of vehicles) check(v,1.95,4.9);
  for(const w of walkers) check(w,1.37,3);
  return limit;
}
export function trafficSystem(cars){
  const graph=makeLanes();
  const agents=cars.map((car,i)=>{
    const road=i<12?i%6:6;
    const path=graph[road],length=path.reduce((n,e)=>n+e.length,0);
    return {car,path,length,s:i<12?length*(.07+.139*(i%6)+.41*Math.floor(i/6))%length:210+(i-12)*215,speed:0};
  });
  function position(agent){
    const {car,path,s}=agent,p=lanePose(path,s);
    car.position.set(p.x,.064,p.z);
    car.rotation.y=Math.atan2(-p.dx,-p.dz);
    return p;
  }
  agents.forEach(position);
  return (dt,night,walkers,others)=>{
    const obstacles=[...cars.map(c=>c.position),...others];
    for(const a of agents){
      const {car}=a;
      if(car.userData.parked) continue;
      const p=lanePose(a.path,a.s);
      const max=car.userData.integrity===0?0:(night?.72:1)*(p.z<0?8:5.6);
      const target=safeSpeed(p,obstacles.filter(o=>o!==car.position),walkers,max);
      a.speed=Math.min(target,a.speed+dt*3.6);
      a.s=(a.s+a.speed*dt)%a.length;
      position(a);
      car.userData.speed=a.speed;
    }
  };
}
export function pursue(car,goal,velocity,step,passable){
  const p=car.position,target=lead(p,goal,velocity);
  if(p.z<-120&&goal.z<-120){
    target.z=clamp(target.z,p.z-4,p.z+4);
    target.x=routeX(target.z);
  }
  const dx=target.x-p.x,dz=target.z-p.z;
  const distance=Math.hypot(dx,dz);
  if(distance<1) return;
  const fraction=Math.min(1,step/distance);
  const x=p.x+dx*fraction,z=p.z+dz*fraction;
  if(sanctuary({x,z})) return;
  car.rotation.y=Math.atan2(-dx,-dz);
  if(passable(x,p.z,.73)) p.x=x;
  if(passable(p.x,z,.73)) p.z=z;
}
