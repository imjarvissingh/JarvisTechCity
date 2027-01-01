import * as THREE from "three";
import { box, grid, mainland, makeStreetScene, material } from "./street-scene.js";
import { makeInterior } from "./interiors.js";

const $ = id => document.getElementById(id);
const { districts, buildings: rawBuildings, outline } = CityLayout;
const args = new URLSearchParams(location.search);
const requestedMinute = Number(args.get("minute") ?? 1065);
const minute = Number.isFinite(requestedMinute) ? Math.min(1439,Math.max(0,Math.floor(requestedMinute))) : 1065;
const hour = minute/60;
const time = String(Math.floor(hour)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0");
$("city-time").textContent = time;

function startGame() {
  const viewport=$("viewport");
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.setClearColor("#91b1c1");
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.19;
  renderer.domElement.setAttribute("aria-label","3D city");
  viewport.append(renderer.domElement);

  const camera=new THREE.PerspectiveCamera(65,1,.06,500);
  camera.rotation.order="YXZ";
  const {scene:street,buildings}=makeStreetScene(outline,rawBuildings,hour);
  street.add(camera);
  const buildingById=new Map(buildings.map(building=>[building.id,building]));
  const districtById=new Map(districts.map(district=>[district.id,district]));
  const jarvis=buildingById.get("tower");
  const defaultStart={x:6*grid,z:5*grid+2.3,yaw:0};
  const landmarks=[
    {id:"office", name:"Your office", district:"tower", building:jarvis, x:jarvis.x, z:jarvis.doorZ, note:"Jarvis Tower · level 32"},
    {id:"park",name:"Green Grid gardens",district:"leaf",x:9.55*grid,z:6.94*grid,note:"Outdoor · pocket park"},
    {id:"promenade",name:"Harbour promenade",district:"waves",x:5.3*grid,z:8.95*grid,note:"Outdoor · waterfront"}
  ];
  const destinations=[...landmarks,...buildings.map(b=>({...b,x:b.x,z:b.doorZ,building:b}))];
  destinations.sort((a,b)=>Number(!!b.note || !!b.landmark)-Number(!!a.note || !!a.landmark) || a.name.localeCompare(b.name));

  let position={...defaultStart};
  let routeTarget=null;
  let speed=0;
  let pitch=0;
  let mounted=true;
  let parked=null;
  let started=false;
  let interior=null;
  let interiorFor=null;
  let indoorLevel=null;
  let returnPosition=null;
  let nearby=null;
  let lastFrame;
  let lastHud=0;
  let drag=null;
  const keys=new Set();
  const dialog=$("places");
  const map=$("mini");
  const mapCtx=map.getContext("2d");
  const controls=$("bike-toggle");
  const actionButton=$("interact");
  const actionName=$("action-name");
  const actionPanel=$("action-panel");
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const interactionLabel=document.createElement("span");
  const interactionKey=document.createElement("kbd");
  interactionKey.textContent="E";
  actionButton.replaceChildren(interactionKey,interactionLabel);

  const handlebars=new THREE.Group();
  camera.add(handlebars);
  handlebars.position.set(0,-.34,-.63);
  const handle=material("#263e42");
  box(handlebars,handle,0,.015,0,.62,.042,.054);
  box(handlebars,"#131d22",-.31,.01,0,.13,.072,.08);
  box(handlebars,"#131d22",.31,.01,0,.13,.072,.08);
  box(handlebars,"#386e67",0,-.13,.01,.065,.32,.057);
  box(handlebars,"#172b30",0,.06,0,.123,.08,.111);
  box(handlebars,material("#97eed6",.44),0,.106,0,.08,.009,.068);
  for(const x of [-.29,.29]) box(handlebars,"#5f6e72",x,.017,-.055,.105,.023,.055);

  const parkedBike = new THREE.Group();
  const darkBike=material("#213338");
  const frameBike=material("#388a76");
  const tyre=new THREE.TorusGeometry(.31,.04,8,24);
  for(const x of [-.54,.54]){
    const wheel=new THREE.Mesh(tyre,darkBike);
    wheel.position.set(x,.34,0);
    parkedBike.add(wheel);
    box(parkedBike,"#86989a",x,.34,0,.58,.022,.023);
  }
  box(parkedBike,frameBike,0,.47,0,1.03,.063,.067);
  box(parkedBike,frameBike,.08,.65,0,.63,.067,.066);
  box(parkedBike,frameBike,.38,.56,0,.07,.5,.066);
  box(parkedBike,darkBike,-.14,.79,0,.25,.08,.14);
  box(parkedBike,darkBike,.48,.86,0,.07,.046,.49);
  street.add(parkedBike);
  parkedBike.visible=false;

  const waypoint=new THREE.Group();
  box(waypoint,material("#71ead2",.74),0,.014,0,1.06,.023,1.06);
  box(waypoint,material("#71ead2",.6),0,1.8,0,.026,3.6,.026);
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(.31),material("#a9fff2",.75));
  diamond.position.y=3.76;
  waypoint.add(diamond);
  street.add(waypoint);
  waypoint.visible=false;

  const cars=Array.from({length:14},(_,i)=>{
    const car=new THREE.Group();
    box(car,["#535c69","#b3bab3","#9a7468","#234451"][i%4],0,.47,0,1.55,.64,3.16);
    box(car,"#456975",0,.93,.06,1.39,.42,1.85);
    for(const side of [-1,1]){
      box(car,"#252f32",side*.79,.22,-.92,.19,.44,.44);
      box(car,"#252f32",side*.79,.22,.92,.19,.44,.44);
      box(car,material("#ffdca6",.6),side*.526,.534,-1.591,.27,.13,.044);
      box(car,material("#fd9c8c",.44),side*.526,.51,1.59,.25,.12,.041);
    }
    street.add(car);
    return car;
  });
  const rail = new THREE.Group();
  for(let i=0;i<2;i++){
    box(rail,"#7399a7",0,.76,i*4.2,1.8,1.5,3.85);
    for(let j=0;j<5;j++){
      for(const side of [-1,1]) box(rail,material("#b2d9d5",.2),side*.91,1.0,i*4.2-1.42+j*.71,.035,.49,.47);
    }
  }
  box(rail,material("#bcebf1",.6),0,1,-1.93,1.37,.4,.036);
  street.add(rail);
  const railX=6*grid+1.87;
  for(const side of [-1,1]){
    box(street,"#a9bab8",railX+side*.53,.085,4.65*grid,.07,.055,8.26*grid);
  }
  let tripTime=0;

  function insidePolygon(x,z,polygon) {
    let inside=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const [a,b]=polygon[i], [c,d]=polygon[j];
      if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) inside=!inside;
    }
    return inside;
  }
  const obstacle = (x,z,r,b) => Math.abs(x-b.x)<b.w/2+r && Math.abs(z-b.z)<b.d/2+r;
  function isOnLand(x,z){
    x/=grid;
    z/=grid;
    const bridge = x>5.86 && x<6.14 && z>=-2.7 && z<=.07;
    const pier = z>=8.88 && z<=9.73 && Array.from({length:6},(_,i)=>3.55+i*.53).some(center=>Math.abs(x-center)<.118);
    return bridge || pier || insidePolygon(x,z,outline) || insidePolygon(x,z,mainland);
  }
  function passable(x,z,r){
    if(interior){
      return Math.abs(x)<interior.width/2-r-.1 && Math.abs(z)<interior.length/2-r-.11 &&
        !interior.collisions.some(item=>obstacle(x,z,r,item));
    }
    return isOnLand(x-r,z) && isOnLand(x+r,z) && isOnLand(x,z-r) && isOnLand(x,z+r) &&
      !buildings.some(building=>obstacle(x,z,r,building));
  }
  function move(dt) {
    if(keys.has("KeyA") || keys.has("ArrowLeft")) position.yaw+=dt*(mounted?1.75:2.15);
    if(keys.has("KeyD") || keys.has("ArrowRight")) position.yaw-=dt*(mounted?1.75:2.15);
    const forward=keys.has("KeyW") || keys.has("ArrowUp");
    const reverse=keys.has("KeyS") || keys.has("ArrowDown");
    const braking=keys.has("Space");
    const target=braking?0:forward?(mounted?8.42:3.05):reverse?(mounted?-2.2:-2.1):0;
    const easing=braking?12:mounted?(target===0?1.65:2.9):9;
    speed=THREE.MathUtils.lerp(speed,target,1-Math.exp(-easing*dt));
    if(Math.abs(speed)<.025) speed=0;
    const radius=mounted?.47:.31;
    const x=position.x-Math.sin(position.yaw)*speed*dt;
    const z=position.z-Math.cos(position.yaw)*speed*dt;
    if(passable(x,position.z,radius)) position.x=x;
    else speed*=.58;
    if(passable(position.x,z,radius)) position.z=z;
    else speed*=.58;
  }
  function outsideDoor(building) {
    for(const dz of [0,.35,.7,1.15]){
      for(const dx of [0,.64,-.64,1.15,-1.15]){
        if(passable(building.x+dx,building.doorZ+building.frontDir*dz,.38)){
          return {x:building.x+dx,z:building.doorZ+building.frontDir*dz,yaw:building.frontDir>0?Math.PI:0};
        }
      }
    }
    return {...defaultStart};
  }
  function findNearby() {
    if(interior){
      return interior.terminals.find(terminal=>Math.hypot(terminal.x-position.x,terminal.z-position.z)<1.78)??null;
    }
    if(Math.abs(speed)>3.8) return null;
    let nearest=null;
    let best=3.3;
    for(const building of buildings){
      if((position.z-building.doorZ)*building.frontDir < -1.0) continue;
      const distance=Math.hypot(building.x-position.x,building.doorZ-position.z);
      if(distance<best){
        best=distance;
        nearest={building,label:building.name,action:"enter"};
      }
    }
    return nearest;
  }
  function announce(message) { $("announcement").textContent=message; }
  function setInterior(building, ownerOffice=false, fromOffice=false){
    interior?.dispose();
    interior=makeInterior(building,ownerOffice,hour>=19 || hour<6);
    interior.scene.add(camera);
    indoorLevel=ownerOffice?"office":"ground";
    interiorFor=building;
    position=fromOffice?{x:0,z:-interior.length/2+2.25,yaw:Math.PI}:{...interior.spawn};
    speed=0;
    pitch=0;
    announce(interior.roomName);
    updateHud();
  }
  function interact(){
    if(!started || dialog.open) return;
    const target=findNearby();
    if(!target) return;
    if(target.action==="enter"){
      returnPosition=outsideDoor(target.building);
      if(mounted){
        parked={...returnPosition};
        mounted=false;
      }
      setInterior(target.building);
    } else if(target.action==="office"){
      setInterior(interiorFor,true);
    } else if(target.action==="lobby"){
      setInterior(interiorFor,false,true);
    } else {
      const building=interiorFor;
      interior.dispose();
      interior=null;
      interiorFor=null;
      indoorLevel=null;
      street.add(camera);
      position={...returnPosition};
      speed=0;
      pitch=0;
      announce("Outside "+building.name);
      updateHud();
    }
  }
  function toggleBike(){
    if(!started || interior || dialog.open) return;
    if(mounted){
      if(Math.abs(speed)>1.4) return;
      mounted=false;
      parked={...position};
      announce("Bike parked");
    } else if(parked && Math.hypot(position.x-parked.x,position.z-parked.z)<3.4){
      mounted=true;
      parked=null;
      announce("Back on the bike");
    } else return;
    speed=0;
    updateHud();
  }
  function districtAt(x,z){
    return districts.reduce((best,district)=>
      Math.hypot(x-district.x*grid,z-district.y*grid)<Math.hypot(x-best.x*grid,z-best.y*grid)?district:best);
  }
  function setDestination(destination){
    routeTarget=destination;
    waypoint.visible=!!destination;
    if(destination) waypoint.position.set(destination.x,0,destination.z);
    announce(destination?"Destination: "+destination.name:"Destination cleared");
    updateHud();
  }

  function textAt(id,value){
    const target=$(id);
    if(target.textContent!==value) target.textContent=value;
  }
  function updateHud(){
    const ticket=interiorFor?districtById.get(interiorFor.district):districtAt(position.x,position.z);
    textAt("location",interior?.roomName??ticket.name);
    textAt("location-detail",interiorFor?
      interiorFor.name+" · "+(indoorLevel==="office"?"Level 32":"Ground floor"):
      (position.z>8.58*grid?"Harbour waterfront":"Street level"));
    textAt("mode",interior?"INDOORS":mounted?"CYCLING":"ON FOOT");
    const kph=mounted?Math.round(Math.abs(speed)*3.6):0;
    if($("pace").dataset.speed!==String(kph)){
      $("pace").dataset.speed=kph;
      $("pace").firstChild.nodeValue=kph+" ";
    }
    const bikeDistance=parked?Math.round(Math.hypot(position.x-parked.x,position.z-parked.z)):0;
    controls.hidden=!!interior;
    controls.disabled=!started || (mounted?Math.abs(speed)>1.4:!parked || bikeDistance>3);
    const bikeText=mounted?"Park bike":bikeDistance<=3?"Mount bike":"Bike "+bikeDistance+" m away";
    if(controls.firstChild.nodeValue!==bikeText+" ") controls.firstChild.nodeValue=bikeText+" ";
    parkedBike.visible=!!parked && !interior;
    if(parked){
      parkedBike.position.set(parked.x+.82,.05,parked.z);
      parkedBike.rotation.y=parked.yaw+Math.PI/2;
    }
    nearby=findNearby();
    actionPanel.hidden=!started || !nearby;
    if(nearby){
      textAt("action-name",nearby.label);
      interactionLabel.textContent={enter:mounted?"Park and enter":"Enter", office:"Take lift",
        lobby:"Take lift", exit:"Exit"}[nearby.action];
    }
    const from=interiorFor??position;
    const meters=routeTarget?Math.round(Math.hypot(from.x-routeTarget.x,from.z-routeTarget.z)):0;
    textAt("destination",routeTarget?routeTarget.name+" · "+(meters<5?"nearby":meters+" m away"):"");
  }

  function drawMap(){
    const cw=map.width,ch=map.height;
    const scale=14.8, ox=30, oy=19;
    const x=val=>ox+val*scale, z=val=>oy+val*scale;
    mapCtx.fillStyle="#173446";mapCtx.fillRect(0,0,cw,ch);
    mapCtx.beginPath();
    for(const points of [outline,mainland]){
      points.forEach(([a,b],i)=>i===0?mapCtx.moveTo(x(a),z(b)):mapCtx.lineTo(x(a),z(b)));
      mapCtx.closePath();
    }
    mapCtx.fillStyle="#45675f";mapCtx.fill();
    mapCtx.strokeStyle="#6a8584";mapCtx.lineWidth=1;mapCtx.stroke();
    for(const b of rawBuildings){
      mapCtx.fillStyle=b.landmark?"#b4c6bb":"#76918c";
      mapCtx.fillRect(x(b.x-b.w/2),z(b.y-b.d/2),b.w*scale,b.d*scale);
    }
    const origin=interiorFor??position;
    if(routeTarget){
      mapCtx.beginPath();mapCtx.setLineDash([3,3]);mapCtx.strokeStyle="#73efd5";
      mapCtx.moveTo(x(origin.x/grid),z(origin.z/grid));
      mapCtx.lineTo(x(routeTarget.x/grid),z(routeTarget.z/grid));mapCtx.stroke();mapCtx.setLineDash([]);
      mapCtx.beginPath();mapCtx.arc(x(routeTarget.x/grid),z(routeTarget.z/grid),3.4,0,Math.PI*2);
      mapCtx.fillStyle="#73efd5";mapCtx.fill();
    }
    if(parked){
      mapCtx.fillStyle="#edd09f";mapCtx.fillRect(x(parked.x/grid)-2,z(parked.z/grid)-2,4,4);
    }
    mapCtx.save();
    mapCtx.translate(x(origin.x/grid),z(origin.z/grid));mapCtx.rotate(-position.yaw);
    mapCtx.beginPath();mapCtx.moveTo(0,-6.1);mapCtx.lineTo(4.4,5);mapCtx.lineTo(0,3.25);mapCtx.lineTo(-4.4,5);mapCtx.closePath();
    mapCtx.fillStyle="#fff";mapCtx.fill();mapCtx.strokeStyle="#0c2731";mapCtx.stroke();
    mapCtx.restore();
  }

  function updateVehicles(dt){
    tripTime+=dt;
    cars.forEach((car,i)=>{
      const direction=i%2===0?1:-1;
      let t=((tripTime*(3.45+(i%3)*.62)+i*19.18)%188)+1;
      if(direction<0) t=189-t;
      if(i<8){
        car.position.set(t+38,.04,(i<4?4:7)*grid+direction*1.12);
        car.rotation.y=direction>0?-Math.PI/2:Math.PI/2;
      } else {
        car.position.set((i<11?3:8)*grid-direction*1.12,.04,t+19);
        car.rotation.y=direction>0?Math.PI:0;
      }
    });
    const progress=(tripTime*.045+.24)%2;
    rail.position.set(railX,.1,(progress<=1?progress:2-progress)*197+9);
    rail.rotation.y=progress<=1?Math.PI:0;
  }
  function render(now) {
    const dt=lastFrame===undefined?0:Math.min(.18,(now-lastFrame)/1000);
    lastFrame=now;
    if(started && !dialog.open){
      const substeps=Math.max(1,Math.ceil(dt/.04));
      for(let substep=0;substep<substeps;substep++) move(dt/substeps);
      if(!interior) updateVehicles(dt);
    }
    camera.rotation.set(pitch,position.yaw,0,"YXZ");
    const motion=reducedMotion?0:Math.sin(tripTime*5.4)*Math.min(.017,Math.abs(speed)*.002);
    camera.position.set(position.x,(mounted?1.83:1.66)+(interior?0:motion),position.z);
    handlebars.visible=mounted && !interior;
    diamond.rotation.y+=dt;
    if(now-lastHud>60){
      updateHud();
      drawMap();
      lastHud=now;
    }
    renderer.render(interior?.scene??street,camera);
    requestAnimationFrame(render);
  }
  new ResizeObserver(()=>{
    const {clientWidth:width,clientHeight:height}=viewport;
    camera.aspect=width/Math.max(1,height);
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
  }).observe(viewport);

  function showDestinations(){
    const query=$("place-search").value.trim().toLowerCase();
    const list=$("place-list");
    list.replaceChildren();
    if(routeTarget && !query){
      const clear=document.createElement("button");
      clear.type="button";clear.textContent="Clear destination";
      clear.addEventListener("click",()=>{setDestination(null);dialog.close();});
      list.append(clear);
    }
    for(const place of destinations){
      const district=districtById.get(place.district);
      const description=place.note??district.name+(place.landmark?" · landmark":" · public entry");
      if(![place.name,description].some(value=>value.toLowerCase().includes(query))) continue;
      const entry=document.createElement("button");
      const detail=document.createElement("small");
      entry.type="button";entry.textContent=place.name;
      detail.textContent=description;entry.append(detail);
      entry.addEventListener("click",()=>{setDestination(place);dialog.close();});
      list.append(entry);
    }
    if(!list.children.length) list.textContent="No matching places.";
  }
  $("open-directory").addEventListener("click",()=>{
    keys.clear();
    $("place-search").value="";
    showDestinations();
    dialog.showModal();
    $("place-search").focus();
  });
  $("place-search").addEventListener("input",showDestinations);
  $("close-directory").addEventListener("click",()=>dialog.close());
  controls.addEventListener("click",toggleBike);
  actionButton.addEventListener("click",interact);
  $("start").addEventListener("click",()=>{
    started=true;
    $("splash").hidden=true;
    announce("Ride started. Use W, A, S and D to move, or use the touch controls.");
  });

  const moveKeys=new Set(["KeyW","KeyA","KeyS","KeyD","Space","ArrowUp","ArrowLeft","ArrowDown","ArrowRight"]);
  addEventListener("keydown",event=>{
    if(!started || dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
    const focusedButton=event.target instanceof HTMLButtonElement;
    if(moveKeys.has(event.code) && !(focusedButton&&event.code==="Space")){
      event.preventDefault();
      keys.add(event.code);
    }
    if(event.repeat) return;
    if(event.code==="KeyE") interact();
    if(event.code==="KeyB") toggleBike();
  });
  addEventListener("keyup",event=>keys.delete(event.code));
  addEventListener("blur",()=>keys.clear());
  for(const button of document.querySelectorAll("[data-move]")){
    const code=button.dataset.move;
    button.addEventListener("pointerdown",event=>{
      button.setPointerCapture(event.pointerId);
      keys.add(code);
    });
    for(const event of ["pointerup","pointercancel","lostpointercapture"]) button.addEventListener(event,()=>keys.delete(code));
  }
  const canvas=renderer.domElement;
  canvas.addEventListener("pointerdown",event=>{
    if(!started || !event.isPrimary || event.button!==0) return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(drag.id);
  });
  canvas.addEventListener("pointermove",event=>{
    if(drag?.id!==event.pointerId) return;
    position.yaw-=(event.clientX-drag.x)*.006;
    pitch=THREE.MathUtils.clamp(pitch-(event.clientY-drag.y)*.004,-.65,.65);
    drag.x=event.clientX;drag.y=event.clientY;
  });
  canvas.addEventListener("lostpointercapture",()=>{drag=null;});

  const place=destinations.find(destination=>destination.id===args.get("place"));
  if(place?.building){
    position=outsideDoor(place.building);
    position.yaw+=Math.PI;
  } else if(place) position={x:place.x,z:place.z,yaw:0};
  if(place) setDestination(place);
  updateVehicles(0);
  requestAnimationFrame(render);
}

try {
  startGame();
} catch(error) {
  console.error(error);
  $("welcome").querySelector("h2").textContent="3D view unavailable";
  $("welcome").querySelector("p:nth-of-type(2)").textContent="This browser could not start WebGL. You can still explore the city in the atlas.";
  $("start").remove();
  $("open-directory").disabled=true;
}
