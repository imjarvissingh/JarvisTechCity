import * as THREE from "three";
import { grid } from "./street-scene.js";

const names=["Isha","Rey","Tara","Dev","Lina","Vik","Saira","Joel","Kiran","Maya",
  "Zoya","Nikhil","June","Ali","Ria","Nora","Sam","Priya","Arun","Milan"];
const shirts=["#e77962","#479f96","#826ca0","#efb458","#4983b0","#ca6280"];
const skins=["#bd8061","#9a5d46","#e6ae85","#714836"];
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// A metre grid keeps walkers beside the roads. Crossing a road costs more than following a curb.
function sidewalkGraph(buildings){
  const width=276, nodes=new Map();
  for(let z=21;z<=208;z++){
    for(let x=21;x<=254;x++){
      const dx=Math.abs(x-Math.round(x/grid)*grid), dz=Math.abs(z-Math.round(z/grid)*grid);
      const lane=Math.min(dx,dz);
      if(lane>5||x+z<52||x-z>223||z-x>173||x+z>447) continue;
      nodes.set(z*width+x,{x,z,cost:lane===3?1:lane===4?1.3:3,links:[]});
    }
  }
  for(const b of buildings){
    for(let x=Math.ceil(b.x-b.w/2-.48);x<=b.x+b.w/2+.48;x++){
      for(let z=Math.ceil(b.z-b.d/2-.48);z<=b.z+b.d/2+.48;z++) nodes.delete(z*width+x);
    }
  }
  for(const [id,node] of nodes){
    node.links=[id-1,id+1,id-width,id+width].map(k=>nodes.get(k)).filter(Boolean);
  }
  const start=nodes.get(128*width+147);
  const connected=new Set([start]);
  for(const node of connected) for(const link of node.links) connected.add(link);
  const lanes=[...connected].filter(n=>n.cost===1);
  function route(from,to){
    // Integer cost buckets keep cross-town searches off the per-frame hot path.
    const buckets=[[from]],cost=new Map([[from,0]]),came=new Map(),closed=new Set();
    for(let score=0;score<buckets.length;){
      if(!buckets[score]?.length){score++;continue;}
      const best=buckets[score].pop();
      if(closed.has(best)) continue;
      closed.add(best);
      if(best===to){
        const path=[];
        for(let n=best;n!==from;n=came.get(n)) path.push(n);
        return path.reverse();
      }

      for(const next of best.links){
        const value=cost.get(best)+Math.round(next.cost*10);
        if(value>=(cost.get(next)??Infinity)) continue;
        cost.set(next,value);came.set(next,best);
        const estimate=value+10*(Math.abs(next.x-to.x)+Math.abs(next.z-to.z));
        (buckets[estimate]??=[]).push(next);
      }
    }
    return [];
  }
  return {lanes,route};
}

function makeWalker(index){
  const body=new THREE.Group(), upper=new THREE.Group(),head=new THREE.Group();
  upper.position.y=1.04;head.position.y=.43;upper.add(head);body.add(upper);
  const skin=skins[index%skins.length],shirt=shirts[index%shirts.length];
  const trousers=index%2?"#303952":"#405660";
  const parts=[];
  function part(parent,color,x,y,z,w,h,d,round=false){
    const bone=new THREE.Object3D();
    bone.position.set(x,y,z);bone.scale.set(w,h,d);parent.add(bone);
    parts.push({bone,color,round});
  }
  part(head,skin,0,.11,0,.265,.33,.27,true);
  part(head,"#302626",0,.219,-.035,.287,.19,.285,true);
  part(head,skin,0,.092,.125,.06,.067,.06);
  part(upper,shirt,0,.15,0,.405,.55,.245);
  part(upper,trousers,0,-.117,0,.36,.155,.21);
  const limbs=[];
  for(const side of [-1,1]){
    const shoulder=new THREE.Group(),hip=new THREE.Group(),knee=new THREE.Group();
    shoulder.position.set(side*.244,.35,0);upper.add(shoulder);
    hip.position.set(side*.101,.86,0);body.add(hip);
    knee.position.y=-.389;hip.add(knee);
    part(shoulder,shirt,0,-.136,0,.115,.31,.145);
    part(shoulder,skin,0,-.441,.025,.096,.32,.1);
    part(hip,trousers,0,-.197,0,.152,.408,.181);
    part(knee,trousers,0,-.176,0,.129,.36,.146);
    part(knee,"#242c35",0,-.417,.05,.141,.102,.26);
    limbs.push({shoulder,hip,knee,side});
  }
  return {body,upper,head,limbs,parts};
}

export function createCrowd(scene,buildings,districts,world,viewport){
  const {lanes,route}=sidewalkGraph(buildings);
  const areas={};
  for(const d of districts){
    const center={x:d.x*grid,z:d.y*grid};
    areas[d.id]=lanes.filter(n=>gap(n,center)<24);
  }
  const startNodes=[{x:147,z:122},{x:153,z:118},{x:147,z:119},{x:153,z:136}];
  const people=[...Object.values(world.peopleById),...names.map((name,i)=>({
    id:"local-"+i,name,home:districts[i%5].id
  }))].map((person,i)=>{
    const district=world.city.citizens[i]?.district??person.home;
    const anchor=i===0&&district==="tower"?startNodes[0]:i>=5?startNodes[i-4]:null;
    const options=areas[district];
    const node=anchor?lanes.reduce((a,b)=>gap(a,anchor)<gap(b,anchor)?a:b):options[(i*83)%options.length];
    return {...makeWalker(i),...person,node,x:node.x,z:node.z,path:[],state:"walk",phase:i,
      speed:1.1+(i*19%51)/100,until:0,nextTalk:0,heading:0,district,goal:district};
  });
  const pool=[new THREE.BoxGeometry(),new THREE.SphereGeometry(.5,10,8)].map((geo,i)=>{
    const parts=people.flatMap(p=>p.parts.filter(part=>Number(part.round)===i));
    const mesh=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial(),parts.length);
    mesh.frustumCulled=false;
    parts.forEach(({color},k)=>mesh.setColorAt(k,new THREE.Color(color)));
    scene.add(mesh);
    return {mesh,parts};
  });
  const shade=new THREE.InstancedMesh(new THREE.CircleGeometry(1,18),new THREE.MeshBasicMaterial({
    color:"#152333",transparent:true,opacity:.31,depthWrite:false
  }),people.length);
  shade.frustumCulled=false;scene.add(shade);
  const shadow=new THREE.Object3D();
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(.34,.24,1);
  const layer=document.createElement("div");
  layer.className="street-talk";viewport.append(layer);
  let now=0;
  function districtAt(p){
    const range=d=>Math.hypot(d.x*grid-p.x,d.y*grid-p.z);
    return districts.reduce((a,b)=>range(a)<range(b)?a:b).id;
  }
  function chat(a,b){
    const line=world.streetMeeting(a,b,districtAt(a));
    const bubble=document.createElement("span");
    bubble.textContent=line.split(". ")[0].replace(/\.$/,"")+".";
    layer.append(bubble);a.bubble=bubble;
    for(const [p,other] of [[a,b],[b,a]]){
      p.state="converse";p.until=now+3.3;p.nextTalk=now+22;p.other=other;
    }
    world.saveCity();
  }
  function react(position,theft=false){
    for(const p of people){
      if(gap(p,position)>(theft?14:9)) continue;
      if(p.state==="converse") p.other.until=now;
      p.state=theft?"flee":"react_horn";
      p.until=now+(theft?3.7:1.2);p.nextTalk=now+9;
      p.bubble?.remove();p.bubble=null;
      const options=lanes.filter(n=>gap(n,p.node)<(theft?15:3.2));
      if(!options.length) continue;
      const destination=options.reduce((a,b)=>gap(a,position)>gap(b,position)?a:b);
      p.path=[p.node,...route(p.node,destination)];
      if(theft) world.streetMeeting(p,{id:"driver"},districtAt(p),
        p.name+" saw someone take a "+theft+" near "+districts.find(d=>d.id===districtAt(p)).name+".");
    }
  }
  function tick(dt,player,look){
    now+=dt;
    for(const p of people){
      if(p.until<=now){
        p.bubble?.remove();p.bubble=null;
        p.state=look&&gap(p,player)<5?"look_at_player":"walk";
      }
    }
    for(let i=0;i<people.length;i++){
      const p=people[i];
      if(p.nextTalk>now||p.state!=="walk") continue;
      const other=people.slice(i+1).find(q=>q.nextTalk<=now&&q.state==="walk"&&gap(p,q)<4);
      if(other) chat(p,other);
    }
    people.forEach((p,i)=>{
      const active=p.state==="walk"||p.state==="look_at_player";
      const district=world.city.citizens[i]?.district??p.home;
      if(active&&(!p.path.length||p.goal!==district)){
        const options=areas[district];
        const goal=options[Math.floor(Math.random()*options.length)];
        p.path=[p.node,...route(p.node,goal)];
        p.goal=district;
      }
      const target=p.path[0];
      let velocity=0;
      if(p.state==="converse") p.heading=Math.atan2(p.other.x-p.x,p.other.z-p.z);
      else if(target){
        const d=gap(p,target);
        velocity=active?p.speed:p.state==="flee"?4.6:2.8;
        if(d>.001){
          const step=Math.min(1,velocity*dt/d);
          p.heading=Math.atan2(target.x-p.x,target.z-p.z);
          p.x+=(target.x-p.x)*step;p.z+=(target.z-p.z)*step;
        }
        if(d<=velocity*dt+.001) p.node=p.path.shift();
      }
      p.phase+=velocity*dt*4.5;
      const swing=Math.sin(p.phase)*Math.min(.61,velocity*.31);
      const relative=Math.atan2(player.x-p.x,player.z-p.z)-p.heading;
      const turn=p.state==="look_at_player"?Math.atan2(Math.sin(relative),Math.cos(relative)):0;
      p.head.rotation.y=THREE.MathUtils.clamp(turn*.65,-1.1,1.1);
      p.upper.rotation.y=THREE.MathUtils.clamp(turn*.35,-.62,.62);
      for(const {hip,knee,shoulder,side} of p.limbs){
        hip.rotation.x=side*swing;knee.rotation.x=Math.max(0,-side*Math.cos(p.phase))*.23*Math.min(1,velocity);
        shoulder.rotation.x=p.state==="converse"&&side===1?-.96+Math.sin(now*7)*.28:-side*swing*.78;
      }
      const y=.071;
      p.body.position.set(p.x,y,p.z);p.body.rotation.y=p.heading;p.body.updateMatrixWorld();
      shadow.position.set(p.x,y,p.z);shadow.updateMatrix();shade.setMatrixAt(i,shadow.matrix);
    });
    shade.instanceMatrix.needsUpdate=true;
    for(const {mesh,parts} of pool){
      parts.forEach(({bone},i)=>mesh.setMatrixAt(i,bone.matrixWorld));
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  function bubbles(camera,hidden){
    layer.hidden=hidden;
    for(const p of people){
      if(!p.bubble||hidden) continue;
      const screen=new THREE.Vector3(p.x,2.12,p.z).project(camera);
      p.bubble.hidden=screen.z>1||screen.z<0||camera.getWorldPosition(new THREE.Vector3()).distanceTo(p.body.position)>22;
      p.bubble.style.left=(screen.x+1)*50+"%";
      p.bubble.style.top=(1-screen.y)*50+"%";
    }
  }
  function greet(p){
    const city=world.city;
    const person=city.citizens.find(c=>c.id===p.id);
    const memories=city.streetMemories?.filter(m=>m.ids.split(":").includes(p.id))??[];
    const score=q=>city.pairs[[q.id,p.id].sort().join(":")]?.affinity??
      memories.filter(m=>m.ids.split(":").includes(q.id)).length;
    const best=people.filter(q=>q!==p).sort((a,b)=>score(b)-score(a))[0];
    const mood=person?Object.entries(person.needs).sort((a,b)=>a[1]-b[1])[0]:null;
    document.getElementById("greeting-name").textContent=p.name;
    document.getElementById("mood").textContent="Mood · "+(p.state==="flee"?"Startled":mood&&mood[1]<40?
      {energy:"Tired",social:"Lonely",focus:"Distracted"}[mood[0]]:p.state==="converse"?"Sociable":"Relaxed");
    document.getElementById("friend").textContent="Closest contact · "+(score(best)?best.name:"No encounters yet");
    document.getElementById("memory").textContent=person?.memories.at(-1)?.text??memories.at(-1)?.text??"No memories yet.";
    document.getElementById("greeting").showModal();
  }
  return {tick,bubbles,react,greet,near:position=>people.filter(p=>gap(p,position)<3).sort((a,b)=>gap(a,position)-gap(b,position))[0]};
}
