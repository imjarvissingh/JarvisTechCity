import { highlands } from "./highlands.js";
import { rivals, waterfront } from "./coast.js";
import { routeX, sanctuary, hillStation, WORLD_ZONES, getTerrainHeight, getTerrainNormal } from "./terrain-and-road.js";
import { createCrowd } from "./pedestrians.js";
import * as THREE from "three";
import { box, grid, mainland, makeStreetScene, material } from "./street-scene.js";
import { makeInterior } from "./interiors.js";
import { makeArcadeBike, makeRider, makeSportsCar, courierJobs } from "./arcade.js";

const $ = id => document.getElementById(id);
const { districts, buildings: rawBuildings, outline } = CityLayout;
const args = new URLSearchParams(location.search);
const world=createWorld(districts,(a,b)=>Math.hypot(a.x-b.x,a.y-b.y));
const {sound,fleet}=world;
const hour=world.city.clockMinutes/60;

function startGame() {
  const viewport=$("viewport");
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia("(pointer:coarse)").matches?1.25:1.65));
  renderer.setClearColor("#91b1c1");
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.19;
  renderer.domElement.setAttribute("aria-label","3D city");
  viewport.append(renderer.domElement);

  const camera=new THREE.PerspectiveCamera(65,1,.06,1400);
  const cameraRig=new THREE.Group();
  cameraRig.rotation.order="YXZ";
  cameraRig.add(camera);
  renderer.xr.enabled=true;
  const vr=$("vr");
  navigator.xr?.isSessionSupported?.("immersive-vr").then(ok=>{vr.hidden=!ok;}).catch(()=>{});
  vr.onclick=async()=>{
    try{
      if(renderer.xr.isPresenting) return await renderer.xr.getSession().end();
      const session=await navigator.xr.requestSession("immersive-vr",{optionalFeatures:["local-floor"]});
      await renderer.xr.setSession(session);
      if(!started) $("start").click();
      vr.textContent="Exit VR";
      session.addEventListener("end",()=>{
        vr.textContent="Enter VR";
        camera.position.set(0,0,0);camera.quaternion.identity();
      });
    }catch{vr.textContent="Retry VR";}
  };
  const {scene:street,buildings,updateLighting}=makeStreetScene(outline,rawBuildings,hour);
  street.add(cameraRig);
  const landscape=highlands(street),coast=waterfront(street,buildings);
  const convoy=rivals(street,world,$("bribe"));
  const crowd=createCrowd(street,buildings,districts,world,viewport);
  const buildingById=new Map(buildings.map(building=>[building.id,building]));
  const districtById=new Map(districts.map(district=>[district.id,district]));
  const jarvis=buildingById.get("tower");
  const defaultStart={x:6*grid,z:5*grid+2.3,yaw:0};
  const landmarks=[
    {id:"hillStation",name:"Hill Station",...hillStation,note:"North road · mountain tea"},
    {id:"kailashOverlook",name:"Kailash Parwat",...WORLD_ZONES.overlookCenter,note:"North road · peaceful overlook"},
    {id:"harbour",name:"Jarvis Harbour",x:150,z:213,note:"North road · start the full climb"},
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
  let driving=false;
  let chaseCamera=true;
  let parkedCar={x:6*grid-1.6,z:5*grid+4.41,yaw:0};
  let job=null;
  let finishedJob=null;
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
  const jobsDialog=$("jobs");
  const inMenu=()=>$("greeting").open||dialog.open||jobsDialog.open||$("office").open;
  let lastSave=0;
  let selectedRide=null;
  let pursuit=null;
  let cooling=0;
  let previousStop=null;
  let lastTake=-Infinity;
  let nextHorn=0;
  const openOffice=world.installTerminal($("office"),syncDispatch);
  $("terminal").onclick=()=>{keys.clear();openOffice();};
  function syncDispatch(){
    const id=world.contractStop();
    if(id!==previousStop){
      if(id) setDestination(destinations.find(place=>place.id===id));
      else if(previousStop) setDestination(job?.stops[job.index].place??null);
      previousStop=id;
    }
  }
  addEventListener("worldchange",event=>{
    if(event.detail.reset){job=null;finishedJob=null;updateJobHud();setDestination(null);}
    syncDispatch();
    textAt("job-balance",world.city.credits+" credits available");
  });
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

  const {bike:parkedBike}=makeArcadeBike();
  street.add(parkedBike);
  parkedBike.visible=false;
  const {bike:playerBike,wheels:playerWheels}=makeArcadeBike();
  playerBike.add(makeRider());
  playerBike.userData.bike=parkedBike.userData.bike=true;
  street.add(playerBike);
  const playerCar=makeSportsCar();
  street.add(playerCar);
  const dashCam=new THREE.Group();
  box(dashCam,"#ef8a75",0,-.54,-1.27,1.57,.14,1.03);
  box(dashCam,"#283c46",0,-.39,-.57,1.55,.2,.42);
  camera.add(dashCam);

  const waypoint=new THREE.Group();
  box(waypoint,material("#71ead2",.74),0,.014,0,1.06,.023,1.06);
  box(waypoint,material("#71ead2",.6),0,1.8,0,.026,3.6,.026);
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(.31),material("#a9fff2",.75));
  diamond.position.y=3.76;
  waypoint.add(diamond);
  street.add(waypoint);
  waypoint.visible=false;

  function streetRide(i){
    const kind=i%4;
    const car=kind===0?makeArcadeBike().bike:makeSportsCar(fleet[kind].color);
    car.userData.kind=kind;
    if(kind===0){
      const rider=makeRider();
      rider.name="rider";
      car.add(rider);
    }
    if(kind===2) box(car,"#e3ad6e",0,1.1,.55,1.86,1.55,2.68);
    if(kind===3) car.scale.set(.8,1.05,.64);
    street.add(car);
    return car;
  }
  const cars=Array.from({length:14},(_,i)=>streetRide(i));
  for(const x of [155,166]){
    const sedan=makeSportsCar("#0c1017");
    sedan.position.set(x,.06,123.2);sedan.rotation.y=-Math.PI/2;
    sedan.userData={kind:1,parked:true,executive:true};
    box(sedan,"#12171f",0,1.21,.45,1.62,.15,1.74);
    street.add(sedan);cars.push(sedan);
  }
  function parkSelected(){
    if(!selectedRide) return;
    selectedRide.userData.parked=true;
    if(selectedRide.userData.kind===0) selectedRide.getObjectByName("rider").visible=false;
    selectedRide.visible=true;
    selectedRide=null;
    mounted=driving=false;
    speed=0;
  }
  function takeRide(car){
    const kind=car.userData.kind;
    if(selectedRide) parkSelected();
    else if(mounted) parked={...position};
    else if(driving) parkedCar={...position};
    selectedRide=car;
    if(kind===0) car.getObjectByName("rider").visible=true;
    if(!car.userData.parked&&!sanctuary(position)){
      const city=world.city;

      city.syndicate.takenVehiclesCount++;
      if(kind!==3||tripTime-lastTake>5) city.heat=Math.min(3,city.heat+1);
      lastTake=tripTime;
      crowd.react(car.position,fleet[kind].name);
      if(car===pursuit){cars.push(car);pursuit=null;}
      world.saveCity();
    }
    car.userData.parked=true;
    position={x:car.position.x,z:car.position.z,yaw:car.userData.roadYaw??car.rotation.y};
    driving=kind!==0;mounted=!driving;speed=0;pitch=0;
    sound.mount();
  }
  function chase(dt){
    const city=world.city;
    const peaceful=!interior&&sanctuary(position);
    if(peaceful&&city.heat&&Math.abs(speed)<.25){
      city.heat=0;world.saveCity();sound.lift();
    }
    if(!city.heat||peaceful){
      if(pursuit) street.remove(pursuit);
      pursuit=null;cooling=0;sound.patrol(Infinity);return;
    }
    if(!pursuit){
      pursuit=makeSportsCar("#416195");
      pursuit.userData.kind=4;
      box(pursuit,material("#87dbff",.9),0,1.32,.1,1,.13,.2);
      const origin=interiorFor??position;
      const z=origin.z+13;
      pursuit.position.set(z<-120?routeX(z):Math.round(origin.x/grid)*grid,.06,z);
      street.add(pursuit);
    }
    const dx=position.x-pursuit.position.x,dz=position.z-pursuit.position.z;
    const gap=Math.hypot(dx,dz);
    cooling=interior||gap>32?cooling+dt:0;
    if(cooling>=20){city.heat=0;world.saveCity();sound.patrol(Infinity);return;}
    sound.patrol(interior?Infinity:gap/7);
    if(interior||gap<2) return;
    pursuit.rotation.y=Math.atan2(-dx,-dz);
    const step=dt*(4+city.heat*1.2)/gap;
    const x=pursuit.position.x+dx*step,z=pursuit.position.z+dz*step;
    if(sanctuary({x,z})) return;
    if(passable(x,pursuit.position.z,.73)) pursuit.position.x=x;
    if(passable(pursuit.position.x,z,.73)) pursuit.position.z=z;
  }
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
    if(z<=-119){
      const slope=(routeX(z+.5)-routeX(z-.5));
      const gap=Math.abs(x-routeX(z))/Math.hypot(1,slope);
      return (z>=-560&&gap<5.35)||sanctuary({x,z})||
        (Math.abs(z+475)<12&&Math.abs(x-routeX(z))<14);
    }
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
  const input={moveX:0,moveY:0,interact:false,brake:false};
  let triggerHeld=false;
  function sampleInput(){
    const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
    input.moveX=pressed("KeyD","ArrowRight")-pressed("KeyA","ArrowLeft");
    input.moveY=pressed("KeyW","ArrowUp")-pressed("KeyS","ArrowDown");
    input.brake=keys.has("Space");
    let trigger=false;
    for(const source of renderer.xr.getSession()?.inputSources??[]){
      const pad=source.gamepad;
      if(!pad) continue;
      const x=pad.axes.at(-2)??0,y=pad.axes.at(-1)??0;
      if(Math.abs(x)>.15) input.moveX=x;
      if(Math.abs(y)>.15) input.moveY=-y;
      trigger ||= !!pad.buttons[0]?.pressed;
      input.brake ||= !!pad.buttons[1]?.pressed;
    }
    if(trigger&&!triggerHeld) input.interact=true;
    triggerHeld=trigger;
    if(input.interact){input.interact=false;interact();}
  }
  function move(dt) {
    const kind=selectedRide?.userData.kind??(mounted?0:1);
    const stats=fleet[kind];
    const riding=driving||mounted;
    position.yaw-=dt*input.moveX*(riding?stats.turnRate*.48:2.15);
    // A selected alpine route assists steering on the ribbon. Manual turns always win.
    const north=routeTarget?.id==="hillStation"||routeTarget?.id==="kailashOverlook";
    if(!interior&&north&&position.z<-105&&position.z>routeTarget.z&&!input.moveX&&input.moveY>0){
      const z=Math.max(routeTarget.z,position.z-4);
      const yaw=Math.atan2(position.x-routeX(z),position.z-z);
      position.yaw+=Math.atan2(Math.sin(yaw-position.yaw),Math.cos(yaw-position.yaw))*Math.min(1,dt*10);
    }
    const target=input.brake?0:input.moveY*(input.moveY<0?(driving?4.35:2.1):riding?stats.maxSpeed*4.15:3.05);
    const easing=input.brake?12:riding?stats.acceleration:9;
    speed=THREE.MathUtils.lerp(speed,target,1-Math.exp(-easing*dt));
    if(Math.abs(speed)<.025) speed=0;
    const radius=driving ? (kind===3 ? .72 : .98) : mounted ? .47 : .31;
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
    if(convoy.near()) return {label:"Rival convoy · +$60",action:"intercept"};
    if(Math.abs(speed)>3.8) return null;
    if(job){
      const stop=job.stops[job.index];
      if(Math.hypot(stop.place.x-position.x,stop.place.z-position.z)<4.1){
        return {label:stop.place.name, action:"job"};
      }
    }
    const stop=world.contractStop();
    const gate=buildingById.get(stop);
    if(gate&&Math.hypot(position.x-gate.x,position.z-gate.doorZ)<4.2) return {label:gate.name,action:"dispatch"};
    if(!driving && parkedCar && Math.hypot(parkedCar.x-position.x,parkedCar.z-position.z)<2.85){
      return {label:"Harbour Roadster",action:"drive"};
    }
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
    if(nearest) return nearest;
    const person=crowd.near(position);
    if(person&&!mounted&&!driving) return {action:"greet",person,label:person.name};
    if(!mounted&&!driving&&parked&&Math.hypot(parked.x-position.x,parked.z-position.z)<2.4) return {label:"Metro Bike",action:"bike"};
    for(const car of pursuit?[pursuit,...cars]:cars){
      if(car===selectedRide) continue;
      if(Math.hypot(car.position.x-position.x,car.position.z-position.z)<2.62){
        return {label:car.userData.executive?"Executive sedan":fleet[car.userData.kind].name,action:"take",car};
      }
    }
    return null;
  }
  function announce(message) { $("announcement").textContent=message; }
  function setInterior(building, ownerOffice=false, fromOffice=false){
    interior?.dispose();
    interior=makeInterior(building,ownerOffice,world.city.clockMinutes>=1110 || world.city.clockMinutes<360);
    interior.scene.add(cameraRig);
    indoorLevel=ownerOffice?"office":"ground";
    interiorFor=building;
    position=fromOffice?{x:0,z:-interior.length/2+2.25,yaw:Math.PI}:{...interior.spawn};
    speed=0;
    pitch=0;
    announce(interior.roomName);
    updateHud();
  }
  function interact(){
    if(!started || inMenu()) return;
    const target=findNearby();
    if(!target){
      if(!interior&&(driving||mounted)){speed=0;toggleBike();}
      return;
    }
    if(target.action==="intercept"){convoy.intercept();return;}
    if(target.action==="desk"){keys.clear();openOffice();return;}
    if(target.action==="greet"){keys.clear();crowd.greet(target.person);return;}
    if(target.action==="take"){takeRide(target.car);return;}
    if(target.action==="bike"){toggleBike();return;}
    if(target.action==="dispatch"){
      announce(world.deliver(world.contractStop(),selectedRide?.userData.kind??(mounted?0:driving?1:-1)));
      syncDispatch();return;
    }
    if(target.action==="job"){
      advanceJob();
    } else if(target.action==="drive"){
      if(selectedRide) parkSelected();
      else if(mounted) parked={...position};
      sound.mount();
      position={...parkedCar};
      parkedCar=null;
      mounted=false;
      driving=true;
      speed=0;
      pitch=0;
      announce("Driving Harbour Roadster");
      updateHud();
    } else if(target.action==="enter"){
      returnPosition=outsideDoor(target.building);
      if(selectedRide) parkSelected();
      else if(driving){
        parkedCar={...position};
        driving=false;
      } else if(mounted){
        parked={...returnPosition};
        mounted=false;
      }
      setInterior(target.building);
    } else if(target.action==="office"){
      sound.lift();
      setInterior(interiorFor,true);
    } else if(target.action==="lobby"){
      setInterior(interiorFor,false,true);
    } else {
      const building=interiorFor;
      interior.dispose();
      interior=null;
      interiorFor=null;
      indoorLevel=null;
      street.add(cameraRig);
      position={...returnPosition};
      speed=0;
      pitch=0;
      announce("Outside "+building.name);
      updateHud();
    }
  }
  function toggleBike(){
    if(!started || interior || inMenu()) return;
    if(selectedRide){
      if(Math.abs(speed)>1.4) return;
      parkSelected();
      for(const side of [1,-1]){
        const x=position.x+side*1.65*Math.cos(position.yaw),z=position.z-side*1.65*Math.sin(position.yaw);
        if(passable(x,z,.32)){position={...position,x,z};break;}
      }
      updateHud();return;
    }
    if(driving){
      if(Math.abs(speed)>1.4) return;
      driving=false;
      parkedCar={...position};
      const offsets=[Math.PI/2,-Math.PI/2,Math.PI,0];
      for(const offset of offsets){
        const angle=position.yaw+offset;
        const x=position.x+1.68*Math.sin(angle);
        const z=position.z+1.68*Math.cos(angle);
        if(passable(x,z,.31)){position={...position,x,z};break;}
      }
      announce("Roadster parked");
    } else if(mounted){
      if(Math.abs(speed)>1.4) return;
      mounted=false;
      parked={...position};
      announce("Bike parked");
    } else if(parked && Math.hypot(position.x-parked.x,position.z-parked.z)<3.4){
      mounted=true;
      parked=null;
      sound.mount();announce("Back on the bike");
    } else return;
    speed=0;
    updateHud();
  }
  function districtAt(x,z){
    return districts.reduce((best,district)=>
      Math.hypot(x-district.x*grid,z-district.y*grid)<Math.hypot(x-best.x*grid,z-best.y*grid)?district:best);
  }
  function updateJobHud(){
    $("job-panel").hidden=!job&&!finishedJob;
    textAt("cancel-job",job?"Cancel job":"Dismiss");
    if(job){
      const next=job.stops[job.index];
      textAt("job-status","STOP "+(job.index+1)+" / "+job.stops.length);
      textAt("job-name",job.name);
      textAt("job-objective",next.verb+" · "+next.place.name);
    } else if(finishedJob){
      textAt("job-status","JOB COMPLETE");
      textAt("job-name",finishedJob.name);
      textAt("job-objective","+"+finishedJob.pay+" credits · "+finishedJob.seconds+" s");
    }
  }
  function beginJob(entry){
    const stops=entry.stops.map(stop=>({...stop,place:destinations.find(place=>place.id===stop.place)}));
    job={...entry,stops,index:0,began:performance.now()};
    finishedJob=null;
    setDestination(stops[0].place);
    updateJobHud();
    jobsDialog.close();
  }
  function advanceJob(){
    sound.pickup();
    job.index++;
    if(job.index<job.stops.length){
      setDestination(job.stops[job.index].place);
    } else {
      const seconds=Math.max(1,Math.round((performance.now()-job.began)/1000));
      const pay=Math.round(job.pay*(selectedRide?.userData.kind===2?1.25:1));
      finishedJob={name:job.name,pay,seconds};
      world.city.credits+=pay;
      const records=world.city.bestTimes;
      records[job.id]=Math.min(seconds,records[job.id]??Infinity);
      world.saveCity();
      job=null;
      setDestination(null);
      announce(finishedJob.name+" complete. Earned "+finishedJob.pay+" credits.");
    }
    updateJobHud();
  }
  function setDestination(destination){
    routeTarget=destination;
    waypoint.visible=!!destination;
    if(destination) waypoint.position.set(destination.x,getTerrainHeight(destination.x,destination.z),destination.z);
    announce(destination?"Destination: "+destination.name:"Destination cleared");
    updateHud();
  }

  function textAt(id,value){
    const target=$(id);
    if(target.textContent!==value) target.textContent=value;
  }
  function updateHud(){
    const ticket=interiorFor?districtById.get(interiorFor.district):districtAt(position.x,position.z);
    const city=world.city;
    const north=!interior&&position.z<0;
    const peaceful=north&&sanctuary(position);
    const station=north&&Math.hypot(position.x-hillStation.x,position.z-hillStation.z)<16;
    const discovery=peaceful?"kailashOverlook":station?"hillStation":null;
    if(discovery&&routeTarget?.id===discovery) waypoint.visible=false;
    else if(routeTarget) waypoint.visible=true;
    if(discovery&&!city.discoveries[discovery]){
      city.discoveries[discovery]=true;world.saveCity();sound.pickup();
    }
    if(started&&!north&&!city.visits.includes(ticket.id)){city.visits.push(ticket.id);world.saveCity();}
    const locals=city.citizens.filter(c=>!c.trip&&c.district===ticket.id).map(c=>world.peopleById[c.id].name);
    interior?.update(city.syndicate);
    const clock=world.timeAt(city.elapsed);
    textAt("city-time",clock.clock+" · Day "+clock.day);
    const ride=selectedRide?fleet[selectedRide.userData.kind].name:mounted?"Metro Bike":driving?"Harbour Roadster":"";
    textAt("world-info",["$"+city.credits,city.syndicate.rank,ride,city.heat?"★".repeat(city.heat):"",north?"":locals.join(", "),world.contractText()].filter(Boolean).join(" · "));
    $("terminal").hidden=indoorLevel!=="office";
    textAt("location",peaceful?"Kailash Parwat":station?"Hill Station":north?"North road":interior?.roomName??ticket.name);
    textAt("location-detail",peaceful?"Sanctuary · "+(city.heat?"Stop to clear heat":"48 m · peaceful"):north?
      Math.round(getTerrainHeight(position.x,position.z))+" m · "+(station?"Tea stalls":position.z<-260?"Mountain pass":"Harbour bridge"):interiorFor?
      interiorFor.name+" · "+(indoorLevel==="office"?"Level 32":"Ground floor"):
      (position.z>8.58*grid?"Harbour waterfront":"Street level"));
    textAt("mode",interior?"INDOORS":driving?"DRIVING":mounted?"CYCLING":"ON FOOT");
    const kph=mounted||driving?Math.round(Math.abs(speed)*3.6):0;
    if($("pace").dataset.speed!==String(kph)){
      $("pace").dataset.speed=kph;
      $("pace").firstChild.nodeValue=kph+" ";
    }
    const bikeDistance=parked?Math.round(Math.hypot(position.x-parked.x,position.z-parked.z)):0;
    controls.hidden=!!interior;
    controls.disabled=!started || (mounted||driving?Math.abs(speed)>1.4:!parked || bikeDistance>3);
    const bikeText=driving?"Park car":mounted?"Park bike":bikeDistance<=3?"Mount bike":"Bike "+bikeDistance+" m away";
    if(controls.firstChild.nodeValue!==bikeText+" ") controls.firstChild.nodeValue=bikeText+" ";
    parkedBike.visible=!!parked && !interior;
    if(parked){
      parkedBike.position.set(parked.x+.82,.05,parked.z);
      parkedBike.rotation.y=parked.yaw;
    }
    nearby=findNearby();
    actionPanel.hidden=!started || !nearby;
    if(nearby){
      textAt("action-name",nearby.label);
      interactionLabel.textContent={intercept:"Intercept",desk:"Open dispatch",greet:"Say hello",take:"Take ride",bike:"Mount bike",dispatch:"Handle parcel",enter:mounted||driving?"Park and enter":"Enter", drive:"Drive roadster", job:job?.stops[job.index]?.verb, office:"Take lift",
        lobby:"Take lift", exit:"Exit"}[nearby.action];
    }
    const from=interiorFor??position;
    const meters=routeTarget?Math.round(Math.hypot(from.x-routeTarget.x,from.z-routeTarget.z)):0;
    textAt("destination",routeTarget?routeTarget.name+" · "+(meters<5?"nearby":meters+" m away"):"");
  }

  function drawMap(){
    const cw=map.width,ch=map.height;
    const mountain=!interior&&position.z<0;
    const scale=mountain?6.4:14.8, ox=mountain?99:30, oy=mountain?158:19;
    const x=val=>ox+val*scale, z=val=>oy+val*scale;
    mapCtx.fillStyle="#173446";mapCtx.fillRect(0,0,cw,ch);
    mapCtx.beginPath();
    for(const points of [outline,mainland]){
      points.forEach(([a,b],i)=>i===0?mapCtx.moveTo(x(a),z(b)):mapCtx.lineTo(x(a),z(b)));
      mapCtx.closePath();
    }
    mapCtx.fillStyle="#45675f";mapCtx.fill();
    mapCtx.strokeStyle="#6a8584";mapCtx.lineWidth=1;mapCtx.stroke();
    if(mountain){
      mapCtx.fillStyle="#28463f";mapCtx.fillRect(0,0,cw,ch);
      mapCtx.strokeStyle="#efcd8c";mapCtx.lineWidth=3;mapCtx.beginPath();
      for(let i=0;i>=-560;i-=2) mapCtx.lineTo(x(routeX(i)/grid),z(i/grid));
      mapCtx.stroke();mapCtx.lineWidth=1;
      for(const point of landmarks.slice(0,2)){
        const u=x(point.x/grid),v=z(point.z/grid);
        mapCtx.fillStyle="#b5ffeb";mapCtx.fillRect(u-3,v-3,6,6);mapCtx.fillText(point.name,u+6,v+3);
      }
    }
    for(const b of mountain?[]:rawBuildings){
      mapCtx.fillStyle=b.landmark?"#b4c6bb":"#76918c";
      mapCtx.fillRect(x(b.x-b.w/2),z(b.y-b.d/2),b.w*scale,b.d*scale);
    }
    const origin=interiorFor??position;
    if(!mountain) for(const car of convoy.cars) if(car.visible){
      mapCtx.fillStyle="#ff53ab";mapCtx.fillRect(x(car.position.x/grid)-3,z(car.position.z/grid)-3,6,6);
    }
    if(mountain){
      mapCtx.fillStyle="#6bbbc9";mapCtx.beginPath();mapCtx.ellipse(66,5,12,5,0,0,Math.PI*2);mapCtx.fill();
    }
    if(routeTarget&&!mountain){
      mapCtx.beginPath();mapCtx.setLineDash([3,3]);mapCtx.strokeStyle="#73efd5";
      mapCtx.moveTo(x(origin.x/grid),z(origin.z/grid));
      mapCtx.lineTo(x(routeTarget.x/grid),z(routeTarget.z/grid));mapCtx.stroke();mapCtx.setLineDash([]);
      mapCtx.beginPath();mapCtx.arc(x(routeTarget.x/grid),z(routeTarget.z/grid),3.4,0,Math.PI*2);
      mapCtx.fillStyle="#73efd5";mapCtx.fill();
    }
    if(parked){
      mapCtx.fillStyle="#edd09f";mapCtx.fillRect(x(parked.x/grid)-2,z(parked.z/grid)-2,4,4);
    }
    if(parkedCar){
      mapCtx.fillStyle="#ff8d9d";mapCtx.fillRect(x(parkedCar.x/grid)-2,z(parkedCar.z/grid)-2,4,4);
    }
    mapCtx.save();
    mapCtx.translate(x(origin.x/grid),z(origin.z/grid));mapCtx.rotate(-position.yaw);
    mapCtx.beginPath();mapCtx.moveTo(0,-6.1);mapCtx.lineTo(4.4,5);mapCtx.lineTo(0,3.25);mapCtx.lineTo(-4.4,5);mapCtx.closePath();
    mapCtx.fillStyle="#fff";mapCtx.fill();mapCtx.strokeStyle="#0c2731";mapCtx.stroke();
    mapCtx.restore();
  }

  function updateVehicles(dt){
    const night=world.timeAt(world.city.elapsed).phase==="Overnight";
    tripTime+=dt*(night ? .65 : 1);
    cars.forEach((car,i)=>{
      if(car.userData.parked) return;
      car.userData.speed=(3.45+(i%3)*.62)*(night?.65:1);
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
  const tailLight=material("#ff244a",.72),brakeLight=material("#ff3723",3.8);
  const up=new THREE.Vector3(0,1,0),normal=new THREE.Vector3();
  function align(vehicle,yaw){
    const {x,z}=vehicle.position;
    const heading=vehicle===pursuit?vehicle.rotation.y:yaw??vehicle.rotation.y;
    vehicle.userData.roadYaw=heading;
    vehicle.userData.onSlope=z<-119;
    vehicle.position.y=getTerrainHeight(x,z)+(z<-125?.1:.06);
    vehicle.quaternion.setFromUnitVectors(up,getTerrainNormal(x,z,.75,normal));
    vehicle.rotateY(heading);
    if(vehicle===playerBike&&!reducedMotion){
      const turn=Number(keys.has("KeyD")||keys.has("ArrowRight"))-Number(keys.has("KeyA")||keys.has("ArrowLeft"));
      vehicle.rotateZ(turn*Math.min(.19,Math.abs(speed)*.022));
    }
  }
  let stride=0;
  function render(now) {
    const dt=lastFrame===undefined?0:Math.min(.18,(now-lastFrame)/1000);
    lastFrame=now;
    if(started && !inMenu()){
      sampleInput();
      world.peopleStep(dt*world.city.rate,true);
      if(now-lastSave>1200){world.saveCity();lastSave=now;}
      convoy.tick(dt,position,!interior&&!sanctuary(position));
      chase(dt);
      const substeps=Math.max(1,Math.ceil(dt/.04));
      for(let substep=0;substep<substeps;substep++) move(dt/substeps);
      if(!interior){
        if(sanctuary(position)&&pursuit) chase(0);
        updateVehicles(dt);
        const driver=mounted||driving?{position,rotation:{y:position.yaw},userData:{speed}}:null;
        crowd.tick(dt,position,!driver||Math.abs(speed)<.3,[...cars,pursuit,driver]);
        if(world.city.syndicate.activeContract?.op==="ghost"&&Math.abs(speed)*3.6>33&&
          districts.some(d=>{const gate=buildingById.get(d.id);return Math.hypot(position.x-gate.x,position.z-gate.doorZ)<8;})){
          world.checkOperation(true);world.saveCity();
        }
      }
      if(previousStop!==world.contractStop()) syncDispatch();
    }
    if(inMenu()) sound.patrol(Infinity);
    const xr=renderer.xr.isPresenting;
    const ground=interior?0:getTerrainHeight(position.x,position.z);
    const lift=position.z<-125?.1:0;
    const thirdPerson=!xr&&!interior && chaseCamera && (mounted||driving);
    if(!inMenu()) stride+=dt*Math.abs(speed)*3.6;
    const motion=reducedMotion||xr?0:mounted||driving?Math.sin(tripTime*5.4)*Math.min(.017,Math.abs(speed)*.002):
      Math.sin(stride)*Math.min(.042,Math.abs(speed)*.018);
    if(!xr){
      const fov=(sanctuary(position)?81:65)+(!reducedMotion&&(mounted||driving)?Math.min(10,Math.abs(speed)*.55):0);
      camera.fov=THREE.MathUtils.damp(camera.fov,fov,6,dt);
      camera.updateProjectionMatrix();
    }
    if(!started){
      cameraRig.position.set(111,11.3,254);
      cameraRig.lookAt(148,11.5,112);
    } else if(thirdPerson){
      const forwardX=-Math.sin(position.yaw), forwardZ=-Math.cos(position.yaw);
      const followDistance=(driving?6.75:5.3)+(sanctuary(position)?2.3:0);
      let distance=followDistance;
      for(let step=.65;step<=followDistance;step+=.42){
        const x=position.x-forwardX*step,z=position.z-forwardZ*step;
        if(buildings.some(building=>obstacle(x,z,.23,building))){
          distance=Math.max(.36,step-.42);
          break;
        }
      }
      const behindX=position.x-forwardX*distance,behindZ=position.z-forwardZ*distance;
      cameraRig.position.set(behindX,getTerrainHeight(behindX,behindZ)+(driving?2.8:2.47)+motion,behindZ);
      // Cameras face local -Z, whereas Group.lookAt aims +Z.
      const ahead=getTerrainHeight(position.x+forwardX*5,position.z+forwardZ*5);
      const tilt=Math.atan2(ahead+1.52+pitch*6-cameraRig.position.y,distance+5)+(sanctuary(position)?.32:0);
      cameraRig.rotation.set(tilt,position.yaw,0,"YXZ");
    } else {
      const slope=Math.atan2(getTerrainHeight(position.x-Math.sin(position.yaw),position.z-Math.cos(position.yaw))-ground,1);
      cameraRig.rotation.set(xr?0:pitch+slope,position.yaw,0,"YXZ");
      cameraRig.position.set(position.x,ground+lift+(xr?0:(driving?1.34:mounted?1.83:1.66)+motion),position.z);
    }
    handlebars.visible=!xr&&mounted && !interior && !thirdPerson;
    dashCam.visible=!xr&&driving && !interior && !thirdPerson;
    playerBike.visible=!selectedRide&&started && mounted && !interior && thirdPerson;
    playerBike.position.set(position.x,.065,position.z);
    playerBike.rotation.set(0,position.yaw,0);
    const steer=Number(keys.has("KeyD")||keys.has("ArrowRight"))-Number(keys.has("KeyA")||keys.has("ArrowLeft"));
    playerBike.rotation.z=reducedMotion?0:steer*Math.min(.19,Math.abs(speed)*.022);
    for(const wheel of playerWheels) wheel.rotation.x-=speed*dt*2.7;
    playerCar.visible=!interior&&(driving?thirdPerson:!!parkedCar);
    const carPose=driving&&!selectedRide?position:parkedCar;
    playerCar.visible=!interior&&!!carPose&&(!driving||!!selectedRide||thirdPerson);
    if(selectedRide){
      selectedRide.visible=thirdPerson;
      selectedRide.position.set(position.x,.06,position.z);
      selectedRide.rotation.y=position.yaw;
    }
    if(carPose){
      playerCar.position.set(carPose.x,.056,carPose.z);
      playerCar.rotation.y=carPose.yaw;
    }
    diamond.rotation.y+=dt;
    if(now-lastHud>60){
      updateHud();
      drawMap();
      lastHud=now;
    }
    if(!interior){
      const vehicles=[...cars,playerCar,playerBike,parkedBike,pursuit,...convoy.cars];
      for(const vehicle of vehicles){
        if(!vehicle) continue;
        const active=selectedRide?vehicle===selectedRide:vehicle===(mounted?playerBike:playerCar)&&(mounted||driving);
        const yaw=active?position.yaw:vehicle===parkedBike?parked?.yaw:vehicle===playerCar?carPose?.yaw:vehicle.userData.roadYaw;
        if(vehicle.position.z<-119||vehicle.userData.onSlope) align(vehicle,yaw);
        if(!vehicle.userData.tails) vehicle.userData.tails=vehicle.children.filter(c=>c.name==="tail");
        for(const tail of vehicle.userData.tails) tail.material=active&&input.brake?brakeLight:tailLight;
      }
      landscape(now*.001,position.z);coast(now*.001);
      updateLighting(world.city.clockMinutes,vehicles,cameraRig.position);
      street.fog.density=THREE.MathUtils.lerp(.0045+.00048*Math.sin(now*.00032),.00124,
        THREE.MathUtils.smoothstep(-position.z,100,480));
    }
    renderer.render(interior?.scene??street,camera);
    crowd.bubbles(camera,!!interior||xr||!started);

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
    if(job){
      const message=document.createElement("p");
      message.textContent="Finish or cancel the current courier job to set a different destination.";
      list.append(message);
    }
    let shown=0;
    if(routeTarget && !query && !job){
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
      entry.disabled=!!job;
      entry.addEventListener("click",()=>{
        setDestination(place);
        dialog.close();
      });
      list.append(entry);
      shown++;
    }
    if(!shown){
      const empty=document.createElement("p");
      empty.textContent="No matching places.";
      list.append(empty);
    }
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
  $("open-jobs").addEventListener("click",()=>{
    keys.clear();
    const list=$("job-list");
    list.replaceChildren();
    textAt("job-balance",world.city.credits+" credits available");
    for(const entry of courierJobs){
      const option=document.createElement("button");
      const title=document.createElement("strong"), description=document.createElement("span");
      const reward=document.createElement("b");
      option.type="button";
      title.textContent=entry.name;
      reward.textContent=entry.pay+" credits";
      description.textContent=entry.description+(world.city.bestTimes[entry.id]?" Best: "+world.city.bestTimes[entry.id]+" s.":"");
      option.append(title,description,reward);
      option.disabled=!!job;
      option.addEventListener("click",()=>beginJob(entry));
      list.append(option);
    }
    jobsDialog.showModal();
  });
  $("close-jobs").addEventListener("click",()=>jobsDialog.close());
  $("cancel-job").addEventListener("click",()=>{
    if(job){
      job=null;
      setDestination(null);
    } else {
      finishedJob=null;
    }
    updateJobHud();
  });
  function toggleCamera(){
    chaseCamera=!chaseCamera;
    $("camera-toggle").setAttribute("aria-pressed",String(!chaseCamera));
    announce(chaseCamera?"Chase camera":"First-person camera");
  }
  $("camera-toggle").addEventListener("click",toggleCamera);
  $("camera-toggle").setAttribute("aria-pressed","false");
  controls.addEventListener("click",toggleBike);
  actionButton.addEventListener("click",()=>{input.interact=true;});
  $("start").addEventListener("click",()=>{
    started=true;
    $("splash").hidden=true;
    announce("Ride started. Use W, A, S and D to move, or use the touch controls.");
  });

  const moveKeys=new Set(["KeyW","KeyA","KeyS","KeyD","Space","ArrowUp","ArrowLeft","ArrowDown","ArrowRight"]);
  addEventListener("keydown",event=>{
    if(!started || inMenu() || event.altKey || event.ctrlKey || event.metaKey) return;
    const focusedButton=event.target instanceof HTMLButtonElement;
    if(moveKeys.has(event.code) && !(focusedButton&&event.code==="Space")){
      event.preventDefault();
      keys.add(event.code);
    }
    if(event.repeat) return;
    if(event.code==="KeyE"||event.code==="KeyF") input.interact=true;
    if(event.code==="Space"&&(mounted||driving)&&tripTime>=nextHorn){
      sound.horn();crowd.react(position);
      nextHorn=tripTime+(selectedRide?.userData.kind===3 ? .16 : .7);
    }
    if(event.code==="KeyB") toggleBike();
    if(event.code==="KeyV") toggleCamera();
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
  if(place) setDestination(place.id==="harbour"?landmarks[1]:place);
  updateVehicles(0);
  syncDispatch();
  $("start").click();
  renderer.setAnimationLoop(render);
}

try {
  startGame();
} catch(error) {
  console.error(error);
  $("splash").hidden=false;
  $("welcome").querySelector("h2").textContent="3D view unavailable";
  $("welcome").querySelector("p:nth-of-type(2)").textContent="This browser could not start WebGL. You can still explore the city in the atlas.";
  $("start").remove();
  $("open-directory").disabled=true;
}
