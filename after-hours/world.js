// Shared with the standalone atlas. The atlas embeds this source for offline use.
function createWorld(districts,distance){
const PEOPLE = [
  {id:"aarav",name:"Aarav",role:"Systems Architect",home:"tower",start:"tower",needs:[80,68,47]},
  {id:"meera",name:"Meera",role:"Model Alignment Researcher",home:"chip",start:"chip",needs:[73,76,60]},
  {id:"rohan",name:"Rohan",role:"Distributed Backend Engineer",home:"code",start:"chip",needs:[70,61,64]},
  {id:"ananya",name:"Ananya",role:"Microgrid Energy Engineer",home:"leaf",start:"leaf",needs:[84,54,57]},
  {id:"kabir",name:"Kabir",role:"Autonomous Port Logistics Lead",home:"waves",start:"waves",needs:[68,73,42]}
];
const districtById = Object.fromEntries(districts.map(district=>[district.id,district]));
const peopleById = Object.fromEntries(PEOPLE.map(person=>[person.id,person]));
const districtName = id=>districtById[id].name;
const NEEDS = ["energy","focus","social"];
// Public place ids stay independent of the district ids used by courier routes.
const CITY_PLACES=[
  {id:"harbour",name:"Jarvis Harbour",note:"Waterfront start · north road to Kailash",x:150,z:213},
  {id:"tower",name:"Jarvis Tower",note:"District 01 · lobby and lift",district:"tower"},
  {id:"office32",name:"Level 32 Penthouse",note:"Dispatch desk · territory table and lounge",floor:32},
  {id:"labs",name:"AI Labs",note:"Research campus · model cluster",district:"chip"},
  {id:"dev",name:"Dev District",note:"Engineering studios · data exchange",district:"code"},
  {id:"grid",name:"Green Grid",note:"Solar gardens · battery storage",district:"leaf"},
  {id:"docks",name:"Innovation Docks",note:"Cargo terminal · convoy route",district:"waves"},
  {id:"hillStation",name:"Hill Station",note:"Mountain tea · cottages and prayer flags"},
  {id:"kailashOverlook",name:"Kailash Parwat",note:"48 m sanctuary · stop to clear heat"}
];
const placeById=new Map(CITY_PLACES.map(p=>[p.id,p]));
const placeByDistrict=new Map(CITY_PLACES.filter(p=>p.district).map(p=>[p.district,p]));
const lobbyIds=new Set(typeof CityLayout==="undefined"?districts.map(d=>d.id):CityLayout.buildings.map(b=>b.id));
function visitPlace(id,lobbyId){
  const place=placeById.get(id);
  let changed=false;
  if(place&&!city.visitedPlaces[id]){
    city.visitedPlaces[id]=true;
    if(place.district&&!city.visits.includes(place.district)) city.visits.push(place.district);
    if(Object.hasOwn(city.discoveries,id)) city.discoveries[id]=true;
    changed=true;
  }
  if(lobbyIds.has(lobbyId)&&!city.visitedBuildings.includes(lobbyId)){
    city.visitedBuildings.push(lobbyId);
    changed=true;
  }
  if(changed) saveCity();
  return changed;
}
const SAVE_KEY = "jtc_world_state_v1";
const FIRST_MINUTE = 8*60+15;
const MINUTES_PER_SECOND = 4;
const bounds = (value,min,max)=>Math.max(min,Math.min(max,value));
const mix = (a,b,t)=>a+(b-a)*t;
const ease = t=>t*t*(3-2*t);
const formatNumber = new Intl.NumberFormat("en-US");

const DISTRICT_LINES = {
  "Jarvis Tower": {
    solo: ["Checking citywide traffic telemetry from the upper deck.","Reviewing today's infrastructure handoffs at Jarvis Tower.","Watching the harbour lights settle across the skyline."],
    work: ["Syncing routing tables across all five districts.","Mapping peak-hour bottlenecks before the next rush."]
  },
  "AI Labs": {
    solo: ["Auditing evaluation logs in the quiet wing.","Comparing overnight safety benchmarks at AI Labs.","Sketching edge-case test scenarios on the glass wall."],
    work: ["Trimming false positives from the latest test suite.","Documenting reproducible failure notes for the team."]
  },
  "Dev District": {
    solo: ["Tracing a latency spike near the east gateway.","Grabbing filter coffee between deployment checks.","Cleaning up stale queues across the local cluster."],
    work: ["Verifying rollback scripts before low-traffic hours.","Pairing service logs against morning request bursts."]
  },
  "Green Grid": {
    solo: ["Taking ten quiet minutes beside the solar canopy.","Checking battery storage balance after cloud cover.","Walking the shaded walkway to reset focus."],
    work: ["Smoothing feeder load between the tower and docks.","Logging inverter efficiency for the evening cycle."]
  },
  "Innovation Docks": {
    solo: ["Watching autonomous barges clear the outer pier.","Catching the waterfront breeze to clear my head.","Checking crane timing along Innovation Docks."],
    work: ["Testing dockside beacon handoffs in light fog.","Balancing cargo staging lanes for the night shift."]
  }
};
const ENCOUNTER_TEMPLATES = {
  stranger:[
    "{a} and {b} traded quick notes outside {district}.",
    "{a} asked {b} how things were holding up at {homeB}."
  ],
  coworker:[
    "{a} and {b} compared shift timelines at {district}.",
    "{a} flagged a bottleneck to {b}; they remembered meeting at {lastDistrict}."
  ],
  friend:[
    "{a} laughed with {b} over tea at {district}, recalling {lastDistrict}.",
    "{a} caught up with {b} at {district} before heading back toward {homeA}."
  ]
};
const timeLines = {
  Morning:["They talked over the morning handoff.","They compared plans for the first shift.","They made time before the morning rush."],
  Afternoon:["They exchanged ideas during an afternoon break.","They checked who was on the afternoon shift.","They took a minute between afternoon tasks."],
  Evening:["They wrapped up notes for the evening shift.","They compared plans for the trip home.","They paused at the end of the workday."],
  Overnight:["They kept the conversation quiet during the night shift.","They checked what could wait until morning.","They talked while the streets were quiet."]
};
const relationshipLines = {
  stranger:["","They introduced themselves.","They learned a little about each other's work."],
  coworker:["","They agreed to share an update after the next handoff.","They followed up on a loose end from an earlier shift."],
  friend:["","They made plans to meet again.","They exchanged a familiar joke."]
};

function timeAt(elapsed){
  const total=FIRST_MINUTE+Math.floor(elapsed*MINUTES_PER_SECOND);
  const minutes=total%1440, hour=Math.floor(minutes/60);
  return {total,day:Math.floor(total/1440)+1,hour,clock:String(hour).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0"),
    phase:hour<6?"Overnight":hour<12?"Morning":hour<17?"Afternoon":hour<22?"Evening":"Overnight"};
}
function tierFor(affinity){return affinity>=45?"friend":affinity>=15?"coworker":"stranger";}
function pairKey(a,b){return [a,b].sort().join(":");}
function currentDistrict(citizen){return citizen.trip?null:citizen.district;}
function needValues(values){return Object.fromEntries(NEEDS.map((key,index)=>[key,values[index]]));}

function freshCity(){
  return {version:1,elapsed:0,theme:"night",rate:1,
    citizens:PEOPLE.map((person,index)=>({id:person.id,district:person.start,needs:needValues(person.needs),
      decisionIn:6+index*.68,trip:null,resting:false,memories:[],chat:null})),
    pairs:{},recentLines:[],credits:0,visits:[]};
}
function loadCity(parsed){
  const fresh=freshCity();
  try {

    const validId=id=>Object.hasOwn(districtById,id);
    const validNumber=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max;
    const validMemory=memory=>memory && validNumber(memory.at,0,1e9) && typeof memory.text==="string" && memory.text.length<=400;
    const validTrip=trip=>trip===null||(trip&&validId(trip.to)&&validNumber(trip.left,0,20)&&validNumber(trip.duration,.1,20)&&trip.left<=trip.duration);
    if(parsed?.version!==1 || !validNumber(parsed.elapsed,-FIRST_MINUTE/MINUTES_PER_SECOND,1e8) || !Array.isArray(parsed.citizens) ||
      parsed.citizens.length!==PEOPLE.length || !parsed.pairs || Array.isArray(parsed.pairs) || typeof parsed.pairs!=="object" ||
      !parsed.citizens.every((citizen,index)=>citizen?.id===PEOPLE[index].id&&validId(citizen.district)&&
        NEEDS.every(key=>validNumber(citizen.needs?.[key],0,100))&&validNumber(citizen.decisionIn,0,11)&&validTrip(citizen.trip)&&
        Array.isArray(citizen.memories)&&citizen.memories.length<=15&&citizen.memories.every(validMemory))) return fresh;
    const pairs={};
    for(let i=0;i<PEOPLE.length;i++){
      for(let j=i+1;j<PEOPLE.length;j++){
        const key=pairKey(PEOPLE[i].id,PEOPLE[j].id), pair=parsed.pairs[key];
        if(pair&&validNumber(pair.affinity,-100,100)&&validId(pair.lastDistrict)&&validNumber(pair.lastAt,-FIRST_MINUTE/MINUTES_PER_SECOND,1e8)){
          pairs[key]={affinity:pair.affinity,lastDistrict:pair.lastDistrict,lastAt:pair.lastAt,together:!!pair.together};
        }
      }
    }
    return {...fresh,elapsed:parsed.elapsed,theme:parsed.theme==="light"?"light":"night",rate:parsed.rate===3?3:1,
      credits:Number.isSafeInteger(parsed.credits)&&parsed.credits>=0?parsed.credits:0,
      visits:Array.isArray(parsed.visits)?[...new Set(parsed.visits.filter(validId))]:[],
      citizens:parsed.citizens.map(citizen=>({...citizen,resting:!!citizen.resting,chat:null})),pairs,
      recentLines:Array.isArray(parsed.recentLines)?parsed.recentLines.filter(line=>typeof line==="string"&&line.length<=400).slice(-5):[]};
  } catch {
    return fresh;
  }
}
const fleet=[
  {name:"Metro Bike",color:"#80ead4",maxSpeed:2.8,acceleration:4.8,turnRate:5.7},
  {name:"Harbour Roadster",color:"#ff907e",maxSpeed:3.65,acceleration:3.1,turnRate:2.45},
  {name:"Courier Van",color:"#ffbf76",maxSpeed:2.35,acceleration:2.2,turnRate:2.8},
  {name:"Grid Utility Pod",color:"#a9db75",maxSpeed:2.08,acceleration:3.6,turnRate:4.5},
  {name:"Patrol Interceptor",color:"#94ddff",maxSpeed:3.85,acceleration:4,turnRate:3.6}
];
const SLOT_KEY="jtc_world_slots_v1";
const GARAGES=[
  {id:"towerBay",name:"Tower Garage",x:144,z:143,district:"tower"},
  {id:"devBay",name:"Dev Garage",x:220,z:92,district:"code"}
];
const markerColors={garage:"#ffbf54",lift:"#a591ff",pickup:"#74ffa1",drop:"#ff9857",rival:"#ff62a5",citizen:"#69e9fc",hill:"#bce981",peak:"#e8edff"};
const servicePrices={repair:20,paint:25,engine:60,tires:45};
function hydrateGarage(raw){
  const classes=fleet.map((_,i)=>{
    const spec=raw?.classes?.[i];
    return {paint:Number.isInteger(spec?.paint)?bounds(spec.paint,0,5):0,
      engine:Number.isInteger(spec?.engine)?bounds(spec.engine,0,3):0,tires:spec?.tires===true};
  });
  const integrity={};
  for(const [id,hp] of Object.entries(raw?.integrity??{})){
    if(/^(bike|roadster|patrol|traffic-\d+)$/.test(id)&&Number.isFinite(hp)) integrity[id]=bounds(hp,0,100);
  }
  return {classes,integrity};
}
function serviceRide(id,kind,action){
  const g=city.garage,spec=g.classes[kind],cost=servicePrices[action];
  if(!spec||!Number.isFinite(cost)||city.credits<cost) return false;
  if(action==="repair"){
    if((g.integrity[id]??100)>=100) return false;
    g.integrity[id]=100;
  }else if(action==="paint") spec.paint=spec.paint%5+1;
  else if(action==="engine"){
    if(spec.engine>=3) return false;
    spec.engine++;
  }else{
    if(spec.tires) return false;
    spec.tires=true;
  }
  city.credits-=cost;
  saveCity();
  return true;
}
function slots(){
  const saved=readSave(SLOT_KEY);
  return Array.from({length:8},(_,i)=>saved?.[i]?.state?.version===1?saved[i]:null);
}
function slotAction(index,action){
  if(!Number.isInteger(index)||index<0||index>=8) return false;
  const list=slots();
  if(action==="load"){
    if(!list[index]) return false;
    const snapshot=list[index].state;
    const restored=hydrate(snapshot);
    if(restored.syndicate.activeContract?.op==="supply"){
      restored.syndicate.activeContract.deadline=Date.now()+Math.max(0,restored.syndicate.activeContract.deadline-list[index].timestamp);
    }
    restored.loadId=Date.now()+"-"+index;
    city=restored;resetPending=false;lastSnapshot=null;
    saveCity();sound.update();
    if(typeof dispatchEvent==="function") dispatchEvent(new CustomEvent("worldchange",{detail:{loaded:true}}));
    return true;
  }
  if(action==="save"){
    saveCity();
    list[index]={timestamp:Date.now(),district:city.locationName,credits:city.credits,
      rank:city.syndicate.rank,state:JSON.parse(JSON.stringify(city))};
  }else if(action==="clear") list[index]=null;
  else return false;
  try{localStorage.setItem(SLOT_KEY,JSON.stringify(list));return true;}catch{return false;}
}
function openSlots(){
  const dialog=document.getElementById("slots");
  function draw(){
    dialog.replaceChildren();
    const heading=document.createElement("h2"),close=document.createElement("button");
    heading.textContent="Manual saves";close.textContent="Close";close.onclick=()=>dialog.close();
    dialog.append(close,heading);
    slots().forEach((slot,index)=>{
      const row=document.createElement("section"),label=document.createElement("strong"),details=document.createElement("small");
      label.textContent="Slot "+(index+1);
      details.textContent=slot?[slot.district,"$"+slot.credits,slot.rank,new Date(slot.timestamp).toLocaleString()].join(" · "):"Empty";
      row.append(label,details);
      for(const action of ["Save","Load","Clear"]){
        const button=document.createElement("button");
        button.textContent=action;button.disabled=!slot&&action!=="Save";
        button.onclick=()=>{
          if(slot&&!confirm((action==="Save"?"Overwrite":action)+" slot "+(index+1)+"?"+
            (action==="Load"?" This replaces the live save in both views.":""))) return;
          if(!slotAction(index,action.toLowerCase())){alert("Save storage is unavailable or full.");return;}
          if(action==="Load") dialog.close();
          else draw();
        };
        row.append(button);
      }
      dialog.append(row);
    });
  }
  draw();dialog.showModal();
  const sync=e=>{if(e.key===SLOT_KEY) draw();};
  addEventListener("storage",sync);
  dialog.addEventListener("close",()=>removeEventListener("storage",sync),{once:true});
}

const routes=[
  {name:"Night freight",stops:["waves","code","tower"],pay:150},
  {name:"Quiet circuit",stops:["chip","leaf","waves"],pay:180},
  {name:"Five keys",stops:["tower","chip","code","leaf","waves"],pay:280},
  {op:"ghost",name:"Heat-Free Ghost Run",unlock:20,stops:["code","chip","waves"],pay:150,xp:15,
    hint:"Encrypted drive · zero heat · ≤33 km/h at checkpoints · finish on Metro Bike +$30"},
  {op:"supply",name:"Multi-Drop Supply Chain",unlock:55,stops:["waves","leaf","chip"],pay:250,xp:20,
    hint:"Collect both crates in 90 s · finish in Courier Van +25%"},
  {op:"summit",name:"Citywide Summit Sweep",unlock:100,stops:["tower","code","leaf","waves","chip"],pay:400,xp:30,
    hint:"Keep 1–2 stars · starts at 1 if clear · permanent penthouse badge"}
];
const districtMap=value=>Object.fromEntries(districts.map(d=>[d.id,value]));
function newSyndicate(){
  return {rank:"Runner",influence:0,turfControlByDistrict:districtMap(0),activeContract:null,takenVehiclesCount:0};
}
function rankFor(n){
  return n>=100?"City Boss":n>=55?"District Lead":n>=20?"Fixer":"Runner";
}
function readSave(key){
  try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
}
function hydrate(raw){
  const data=loadCity(raw);
  data.garage=hydrateGarage(raw?.garage);
  data.loadId=raw?.loadId??"initial";
  data.locationName=typeof raw?.locationName==="string"?raw.locationName.slice(0,80):"Jarvis Tower";
  data.rivals=Array.isArray(raw?.rivals)?raw.rivals.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)).slice(0,2):[];
  data.streetMemories=Array.isArray(raw?.streetMemories)
    ? raw.streetMemories.filter(item=>typeof item?.text==="string"&&Number.isFinite(item.at)&&typeof item.ids==="string").slice(-60)
    : [];
  if(raw?.version===1&&Number.isSafeInteger(raw.credits)&&raw.credits>=0) data.credits=raw.credits;
  if(raw?.visitedDistricts) data.visits=districts.filter(d=>raw.visitedDistricts[d.id]===true).map(d=>d.id);
  const group=newSyndicate();
  const safe=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  if(raw?.version===1&&Number.isInteger(raw.clockMinutes)&&raw.clockMinutes>=0&&raw.clockMinutes<1440&&Number.isInteger(raw.day)&&raw.day>=1){
    const total=(raw.day-1)*1440+raw.clockMinutes;
    if(timeAt(data.elapsed).total!==total) data.elapsed=(total-FIRST_MINUTE)/MINUTES_PER_SECOND;
  }
  const saved=raw?.syndicate;
  data.discoveries={hillStation:!!raw?.discoveries?.hillStation,kailashOverlook:!!raw?.discoveries?.kailashOverlook};
  data.visitedBuildings=[...new Set(Array.isArray(raw?.visitedBuildings)?raw.visitedBuildings.filter(id=>lobbyIds.has(id)):[])];
  data.visitedBuildingsCount=data.visitedBuildings.length;
  data.visitedPlaces={};
  for(const {id,district} of CITY_PLACES){
    const found=raw?.visitedPlaces?.[id]===true||!!data.discoveries[id]||
      !!district&&(data.visits.includes(district)||data.visitedBuildings.includes(district));
    data.visitedPlaces[id]=found;
    if(district&&found&&!data.visits.includes(district)) data.visits.push(district);
    if(Object.hasOwn(data.discoveries,id)) data.discoveries[id]=found;
  }
  group.tributeByDistrict=districtMap(0);
  for(const {id} of districts) group.tributeByDistrict[id]=safe(saved?.tributeByDistrict?.[id]);
  group.tributeDay=safe(saved?.tributeDay)||timeAt(data.elapsed).day;
  group.intercepts=safe(saved?.intercepts);
  group.penthouseBadge=saved?.penthouseBadge===true;
  group.report=typeof saved?.report==="string"?saved.report.slice(0,140):"";
  data.reactions={};
  for(const [id,r] of Object.entries(raw?.reactions??{})){
    if((Object.hasOwn(peopleById,id)||/^local-\d{1,2}$/.test(id))&&["react_horn","flee","yield","converse"].includes(r?.state)
      &&r.until>Date.now()&&r.until<Date.now()+15000&&Number.isFinite(r.x)&&Number.isFinite(r.z)) data.reactions[id]=r;
  }
  group.influence=safe(saved?.influence);
  group.rank=rankFor(group.influence);
  group.takenVehiclesCount=safe(saved?.takenVehiclesCount);
  for(const d of districts) group.turfControlByDistrict[d.id]=Math.min(100,safe(saved?.turfControlByDistrict?.[d.id]));
  const contract=saved?.activeContract;
  if(contract&&Array.isArray(contract.stops)&&contract.stops.length<=5&&contract.stops.every(id=>Object.hasOwn(districtById,id))&&
    Number.isInteger(contract.index)&&contract.index>=0&&contract.index<contract.stops.length&&typeof contract.name==="string"&&safe(contract.pay)){
    const route=routes.find(r=>r.op&&r.op===contract.op);
    if(!contract.op) group.activeContract=contract;
    else if(route&&group.influence>=route.unlock&&contract.index<route.stops.length)
      group.activeContract={...route,index:contract.index,deadline:safe(contract.deadline)};
  }
  const records=Object.fromEntries(Object.entries(raw?.bestTimes??{}).filter(([,v])=>safe(v)));
  return Object.assign(data,{syndicate:group,bestTimes:records,heat:Math.min(3,safe(raw?.heat)),muted:!!raw?.muted});
}
function initialWorld(){
  const current=readSave(SAVE_KEY);
  if(current?.version===1) return hydrate(current);
  const legacy=readSave("jarvis-after-hours-1");
  const data=hydrate({...readSave("jarvis-living-city-v1"),bestTimes:legacy?.bestTimes});
  if(Number.isSafeInteger(legacy?.credits)&&legacy.credits>0) data.credits+=legacy.credits;
  return data;
}
let city=initialWorld();
function updateClock(){
  const total=FIRST_MINUTE+Math.floor(city.elapsed*MINUTES_PER_SECOND);
  city.day=Math.floor(total/1440)+1;
  city.clockMinutes=total%1440;
}
let lastSnapshot=null;
let resetPending=false;
function saveCity(){
  if(resetPending) return;
  // A background tab may be closing before its queued storage event runs.
  if(lastSnapshot){
    const remote=readSave(SAVE_KEY);
    if(!remote){resetPending=true;return;}
    if(JSON.stringify(remote)!==lastSnapshot){
      const previous=JSON.parse(lastSnapshot);
      const latest=hydrate(remote);
      if(latest.loadId!==(previous.loadId??"initial")){
        city=latest;lastSnapshot=JSON.stringify(remote);updateClock();return;
      }
      city.visitedBuildings=[...new Set([...city.visitedBuildings,...latest.visitedBuildings])];
      for(const {id} of CITY_PLACES) city.visitedPlaces[id] ||= latest.visitedPlaces[id];
      for(const id of Object.keys(city.discoveries)) city.discoveries[id] ||= latest.discoveries[id];
      let duplicate=0;
      for(const {id} of districts){
        const paid=latest.syndicate.tributeByDistrict[id];
        const local=city.syndicate.tributeByDistrict[id];
        duplicate+=Math.max(0,Math.min(local,paid)-(previous.syndicate.tributeByDistrict?.[id]??0));
      }
      city.credits=Math.max(0,latest.credits+city.credits-previous.credits-duplicate);
      for(const key of ["syndicate","heat","muted","theme","rate","reactions","garage","locationName","rivals"]){
        if(JSON.stringify(city[key])===JSON.stringify(previous[key])) city[key]=latest[key];
      }
      const group=city.syndicate;
      group.tributeDay=Math.max(group.tributeDay,latest.syndicate.tributeDay);
      for(const {id} of districts) group.tributeByDistrict[id]=Math.max(group.tributeByDistrict[id],latest.syndicate.tributeByDistrict[id]);
      city.visits=[...new Set([...city.visits,...latest.visits])];
      for(const [route,seconds] of Object.entries(latest.bestTimes)){
        city.bestTimes[route]=Math.min(city.bestTimes[route]??Infinity,seconds);
      }
      const logs=[...latest.streetMemories,...city.streetMemories];
      city.streetMemories=[...new Map(logs.map(m=>[JSON.stringify(m),m])).values()]
        .sort((a,b)=>a.at-b.at).slice(-60);
      if(latest.elapsed>city.elapsed){
        city.elapsed=latest.elapsed;
        city.citizens=latest.citizens;
        city.pairs=latest.pairs;
        city.recentLines=latest.recentLines;
      }
    }
  }
  checkOperation();
  for(const [id,r] of Object.entries(city.reactions)) if(r.until<=Date.now()) delete city.reactions[id];
  updateClock();
  const group=city.syndicate;
  if(city.day>group.tributeDay){
    const payment=(city.day-group.tributeDay)*25;
    for(const {id} of districts) if(group.turfControlByDistrict[id]>=100){
      group.tributeByDistrict[id]+=payment;
      city.credits+=payment;
    }
    group.tributeDay=city.day;
  }
  city.visitedBuildingsCount=city.visitedBuildings.length;
  city.visitedDistricts=Object.fromEntries(districts.map(d=>[d.id,city.visits.includes(d.id)]));
  for(const c of city.citizens){
    c.relationships=Object.fromEntries(PEOPLE.filter(p=>p.id!==c.id).map(p=>[p.id,city.pairs[pairKey(p.id,c.id)]?.affinity??0]));
  }
  try{
    const encoded=JSON.stringify(city);
    if(encoded!==lastSnapshot){
      localStorage.setItem(SAVE_KEY,encoded);
      lastSnapshot=encoded;
    }
  }catch{}
}
function resetWorld(){
  city=hydrate(null);
  updateClock();
  lastSnapshot=null;
  resetPending=true;
  try{
    for(const key of ["jarvis-living-city-v1","jarvis-after-hours-1",SAVE_KEY]) localStorage.removeItem(key);
  }catch{}
  sound.update();
}
addEventListener("storage",event=>{
  if(event.key!==SAVE_KEY&&event.key!==null) return;
  const raw=readSave(SAVE_KEY);
  resetPending=!raw;
  lastSnapshot=raw?JSON.stringify(raw):null;
  const oldId=city.loadId;
  city=hydrate(raw);
  updateClock();
  sound.update();
  dispatchEvent(new CustomEvent("worldchange",{detail:{reset:!raw,loaded:oldId!==city.loadId}}));
});
addEventListener("pagehide",saveCity);
document.addEventListener("visibilitychange",()=>{if(document.hidden) saveCity();});
for(const event of ["pointerdown","keydown"]) addEventListener(event,()=>{resetPending=false;},{capture:true});
saveCity();

const sound=(()=>{
  let context,master,siren;
  function unlock(){
    if(!window.AudioContext) return;
    if(!context){
      context=new AudioContext();
      master=context.createGain();
      master.connect(context.destination);
      master.gain.value=city.muted?0:.35;
    }
    if(context.state==="suspended") context.resume().catch(()=>{});
  }
  for(const event of ["pointerdown","keydown"]) addEventListener(event,unlock,{capture:true});
  function tone(frequency,duration,type="sine",delay=0,end=frequency,cutoff=0){
    if(!context||city.muted) return;
    const start=context.currentTime+delay,osc=context.createOscillator(),gain=context.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(frequency,start);
    osc.frequency.exponentialRampToValueAtTime(end,start+duration);
    gain.gain.setValueAtTime(.001,start);
    gain.gain.linearRampToValueAtTime(.15,start+.012);
    gain.gain.exponentialRampToValueAtTime(.001,start+duration);
    if(cutoff){
      const filter=context.createBiquadFilter();
      filter.type="lowpass";filter.frequency.value=cutoff;
      osc.connect(filter).connect(gain);
    }else osc.connect(gain);
    gain.connect(master);osc.start(start);osc.stop(start+duration);
  }
  function patrol(distance){
    if(!context) return;
    if(!city.heat||!Number.isFinite(distance)||document.hidden){
      if(siren){siren.osc.stop();siren.lfo.stop();siren=null;}
      return;
    }
    if(!siren){
      const osc=context.createOscillator(),lfo=context.createOscillator();
      const sweep=context.createGain(),gain=context.createGain();
      osc.type="triangle";osc.frequency.value=750;lfo.frequency.value=.96;sweep.gain.value=130;
      lfo.connect(sweep).connect(osc.frequency);
      gain.gain.value=0;osc.connect(gain).connect(master);
      osc.start();lfo.start();siren={osc,lfo,gain};
    }
    siren.gain.gain.setTargetAtTime(.075/(1+distance),context.currentTime,.09);
  }
  function update(){
    if(master) master.gain.value=city.muted?0:.35;
    document.getElementById("mute").textContent=city.muted?"Unmute":"Mute";
    if(!city.heat) patrol(Infinity);
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden) patrol(Infinity);});
  document.getElementById("mute").onclick=()=>{city.muted=!city.muted;update();saveCity();};
  return {update,patrol,horn(){tone(340,.22,"sawtooth",0,340,930);tone(425,.22,"triangle",0,425,930);},
    mount(){tone(90,.23,"triangle",0,180);},lift(){tone(659.25,.86);},
    pickup(){tone(523.25,.26);tone(783.99,.38,"sine",.14);}};
})();
sound.update();

function contractStop(){
  const contract=city.syndicate.activeContract;
  return contract?.stops[contract.index];
}
function checkOperation(speeding=false){
  const group=city.syndicate,run=group.activeContract;
  if(!run?.op) return false;
  let reason="";
  if(run.op==="ghost"&&(city.heat||speeding)) reason=speeding?"Checkpoint speed exceeded":"Heat gained";
  if(run.op==="summit"&&![1,2].includes(city.heat)) reason="Keep heat at one or two stars";
  if(run.op==="supply"&&Date.now()>=run.deadline) reason="Delivery window expired";
  if(!reason) return false;
  group.report=run.name+" failed · "+reason;
  group.activeContract=null;
  return true;
}
function contractText(){
  const group=city.syndicate,run=group.activeContract;
  if(!run) return group.report;
  const detail=run.op==="supply"?" · "+Math.max(0,Math.ceil((run.deadline-Date.now())/1000))+" s"+
    (run.index<2?" · Collect crate":" · Deliver crates"):run.op==="ghost"?" · No heat · ≤33 km/h":run.op==="summit"?" · Keep ★–★★":"";
  return run.name+" · "+(run.index+1)+"/"+run.stops.length+" · "+districtName(contractStop())+detail;
}
function deliver(id,kind){
  const group=city.syndicate,run=group.activeContract;
  if(!run||id!==contractStop()) return;
  if(checkOperation()){saveCity();return group.report;}
  run.index++;
  const done=run.index===run.stops.length;
  if(!run.op||done){
    for(const stop of run.op?run.stops:[id])
      group.turfControlByDistrict[stop]=Math.min(100,group.turfControlByDistrict[stop]+10);
    group.influence+=run.xp??10;
    group.rank=rankFor(group.influence);
  }
  let result=run.op==="supply"?"Crate collected":"Checkpoint reached";
  if(done){
    const bonus=run.op==="ghost"&&kind===0?30:kind===2&&(!run.op||run.op==="supply")?Math.round(run.pay*.25):0;
    const pay=run.pay+bonus;
    city.credits+=pay;
    if(run.op==="summit") group.penthouseBadge=true;
    group.activeContract=null;
    result="Dispatch complete · +$"+pay+" · +"+(run.xp??10)+" influence"+(run.op==="summit"?" · Penthouse badge":"");
    group.report=result;
  }
  sound.pickup();saveCity();
  return result;
}
function installTerminal(dialog,onDispatch){
  const heading=document.createElement("h2"),status=document.createElement("p");
  heading.textContent="Level 32 · Dispatch";
  dialog.append(heading,status);
  function button(label,action){
    const el=document.createElement("button");
    el.type="button";el.textContent=label;
    el.onclick=()=>{action();saveCity();refresh();onDispatch();};
    dialog.append(el);
    return el;
  }
  const buttons=[];
  const eligible=r=>!r?.op||(city.syndicate.influence>=r.unlock&&
    (r.op!=="ghost"||!city.heat)&&(r.op!=="summit"||city.heat<3));
  for(const route of routes){
    const details=route.op?" · +"+route.xp+" influence · "+rankFor(route.unlock)+" ("+route.unlock+")\n"+route.hint+"\n":" · ";
    buttons.push(button(route.name+" · $"+route.pay+details+route.stops.map(districtName).join(" → "),()=>{
      if(!eligible(route)||city.syndicate.activeContract) return;
      city.syndicate.report="";
      if(route.op==="summit"&&!city.heat) city.heat=1;
      city.syndicate.activeContract={...route,index:0};
      if(route.op==="supply") city.syndicate.activeContract.deadline=Date.now()+90000;
      dialog.close();
    }));
  }
  const select=document.createElement("select");
  select.setAttribute("aria-label","Turf district");
  for(const d of districts) select.add(new Option(d.name,d.id));
  dialog.append(select);
  buttons.push(button("Assign turf run · $45",()=>{
    city.syndicate.report="";
    city.syndicate.activeContract={name:"Turf run",stops:[select.value],index:0,pay:45};
    dialog.close();
  }));
  const cancel=button("Cancel dispatch",()=>{city.syndicate.activeContract=null;city.syndicate.report="";});
  const cool=button("Clear heat · $25",()=>{
    if(city.credits>=25&&city.heat){city.credits-=25;city.heat=0;sound.update();}
  });
  button("Save / Load",openSlots);
  button("Close",()=>dialog.close());
  function refresh(){
    const group=city.syndicate;
    status.textContent=[group.rank,group.penthouseBadge?"◆ Penthouse badge":"",group.influence+" influence","$"+city.credits,"Heat "+city.heat,group.takenVehiclesCount+" rides taken",
      contractText(),"Tribute · $25/day at 100% control",districts.map(d=>d.name+" "+group.turfControlByDistrict[d.id]+"% · $"+group.tributeByDistrict[d.id]+" paid").join(" · ")].filter(Boolean).join(" · ");
    buttons.forEach((el,i)=>el.disabled=!!group.activeContract||!eligible(routes[i]));
    cancel.hidden=!group.activeContract;
    cool.disabled=!city.heat||city.credits<25;
  }
  const poll=()=>{if(dialog.open&&city.syndicate.activeContract?.op==="supply"){
    if(checkOperation()){saveCity();onDispatch();}
    refresh();
  }};
  let timer;
  dialog.addEventListener("close",()=>clearInterval(timer));
  addEventListener("worldchange",refresh);
  return ()=>{refresh();dialog.showModal();clearInterval(timer);timer=setInterval(poll,500);};
}
function remember(citizen,text){
  citizen.memories.push({at:timeAt(city.elapsed).total,text});
  if(citizen.memories.length>15) citizen.memories.shift();
}
function encounterLine(first,second,district,pair,phase){
  const tier=tierFor(pair?.affinity??0);
  const pool=[];
  const name=districtName(district);
  const lastDistrict=pair?districtName(pair.lastDistrict):name;
  for(const [a,b] of [[first,second],[second,first]]){
    const fields={a:a.name,b:b.name,district:name,lastDistrict,homeA:districtName(a.home),homeB:districtName(b.home)};
    const templates=[...ENCOUNTER_TEMPLATES[tier]];
    if(pair) templates.push("{a} remembered seeing {b} at {lastDistrict} when they crossed paths at {district}.");
    for(const template of templates){
      for(const timing of timeLines[phase]){
        for(const closing of relationshipLines[tier]){
          const line=template.replace(/\{(\w+)\}/g,(_,key)=>fields[key])+" "+timing+(closing?" "+closing:"");
          if(!city.recentLines.includes(line)) pool.push(line);
        }
      }
    }
  }
  return pool[Math.floor(Math.random()*pool.length)];
}

function citizenActivity(citizen,person){
  if(citizen.trip) return "walk";
  const hour=timeAt(city.elapsed).hour;
  if(citizen.district===person.home){
    if(person.id==="kabir"&&hour>=22&&!citizen.resting) return "work";
    if(citizen.resting || hour<7 || hour>=21) return "rest";
    if(citizen.needs.focus>=32 && hour<18 && citizen.needs.energy>=39) return "work";
  }
  if(citizen.district==="leaf" || citizen.district==="waves") return "break";
  return "solo";
}
function chooseDistrict(citizen,person){
  const hour=Math.floor(city.clockMinutes/60);
  const night=hour<6||hour>=22, workHours=hour>=8&&hour<18;
  const low=NEEDS.reduce((a,b)=>citizen.needs[b]<citizen.needs[a]?b:a);
  const candidates=districts.map(district=>{
    let score=Math.random()*13-(district.id!==citizen.district?7+distance(district,districtById[citizen.district])*.9:0);
    const home=district.id===person.home;
    const restorative=district.id==="leaf"||district.id==="waves";
    if(home&&hour>=6&&hour<10) score+=42;
    if(hour>=12&&hour<15&&district.id===["chip","code","leaf"][timeAt(city.elapsed).day%3]) score+=70;
    if(hour>=17&&hour<20&&district.id==="waves") score+=85;
    if(night&&person.id==="kabir"&&district.id==="waves") score+=60;
    if(home) score+=(workHours?26:night?56:12)+(100-citizen.needs.energy)*(low==="energy"?.92:.3);
    if(restorative && (!home || !workHours)) score+=(100-citizen.needs.focus)*(low==="focus"?1.12:.59)+(hour>=17&&hour<22?10:0);
    if(home && (citizen.resting||citizen.needs.energy<32)) score+=68;
    for(const other of city.citizens){
      if(other===citizen || currentDistrict(other)!==district.id) continue;
      const affinity=city.pairs[pairKey(citizen.id,other.id)]?.affinity??0;
      score+=6+(100-citizen.needs.social)*(low==="social"?.66:.3)+Math.max(0,affinity)*.35;
    }
    return {district,score};
  });
  return candidates.reduce((a,b)=>a.score>=b.score?a:b).district;
}
function peopleStep(dt,physicalEncounters=false){
  if(checkOperation()) saveCity();
  city.elapsed+=dt;
  updateClock();
  if(city.day>city.syndicate.tributeDay) saveCity();
  const phase=timeAt(city.elapsed).phase;
  for(const citizen of city.citizens){
    const person=peopleById[citizen.id];
    if(citizen.needs.energy<41) citizen.resting=true;
    if(citizen.needs.energy>76) citizen.resting=false;
    if(citizen.trip){
      citizen.trip.left=Math.max(0,citizen.trip.left-dt);
      if(citizen.trip.left===0){
        citizen.district=citizen.trip.to;
        citizen.trip=null;
      }
    }
    const current=currentDistrict(citizen);
    const company=current&&city.citizens.some(other=>other!==citizen&&currentDistrict(other)===current);
    const activity=citizenActivity(citizen,person);
    const drift={
      energy:activity==="rest"?3.15:activity==="work"?-1:activity==="walk"?-1.18:-.26,
      focus:activity==="work"?-1.65:activity==="break"?3.85:activity==="rest"?1.17:-.21,
      social:company?2.5:-1.28
    };
    for(const key of NEEDS) citizen.needs[key]=bounds(citizen.needs[key]+drift[key]*dt,0,100);
    citizen.decisionIn=Math.max(0,citizen.decisionIn-dt);
    if(!citizen.trip&&citizen.decisionIn===0){
      citizen.decisionIn=6+Math.random()*4;
      const next=chooseDistrict(citizen,person);
      if(next.id!==citizen.district){
        const duration=bounds(distance(next,districtById[citizen.district])*.83,1.6,6.6);
        citizen.trip={to:next.id,duration,left:duration};
      }
    }
  }
  // Street conversations require physical proximity. The atlas handles district-level encounters.
  if(physicalEncounters) return;
  for(let i=0;i<city.citizens.length;i++){
    for(let j=i+1;j<city.citizens.length;j++){
      const a=city.citizens[i],b=city.citizens[j];
      const key=pairKey(a.id,b.id), pair=city.pairs[key], current=currentDistrict(a);
      if(!current || currentDistrict(b)!==current){
        if(pair) pair.together=false;
        continue;
      }
      if(!pair || !pair.together || city.elapsed-pair.lastAt>=15+(i+j)*1.2){
        const text=encounterLine(peopleById[a.id],peopleById[b.id],current,pair,phase);
        const newAffinity=bounds((pair?.affinity??0)+5+Math.floor(Math.random()*5),-100,100);
        city.pairs[key]={affinity:newAffinity,lastDistrict:current,lastAt:city.elapsed,together:true};
        city.recentLines.push(text);
        if(city.recentLines.length>5) city.recentLines.shift();
        for(const citizen of [a,b]){
          remember(citizen,text);
          citizen.chat={text,until:city.elapsed+3.8};
          citizen.needs.social=bounds(citizen.needs.social+4,0,100);
        }
      }
    }
  }
}
function citizenPosition(citizen){
  const start=districtById[citizen.district];
  if(!citizen.trip) return {x:start.x,y:start.y};
  const end=districtById[citizen.trip.to], progress=ease(1-citizen.trip.left/citizen.trip.duration);
  return {x:mix(start.x,end.x,progress),y:mix(start.y,end.y,progress)};
}
function citizenStatus(citizen){
  if(citizen.trip) return "Walking to "+districtName(citizen.trip.to)+".";
  const reaction=city.reactions[citizen.id];
  if(reaction?.until>Date.now()) return {yield:"Waiting for traffic at a crossing.",converse:"Chatting on the sidewalk.",react_horn:"Stepping aside for traffic.",flee:"Running away from a vehicle theft."}[reaction.state];
  if(citizen.chat?.until>city.elapsed) return citizen.chat.text;
  const activity=citizenActivity(citizen,peopleById[citizen.id]);
  if(activity==="rest") return "Resting at home and recovering energy.";
  const lines=DISTRICT_LINES[districtName(citizen.district)][activity==="work"?"work":"solo"];
  return lines[(Math.floor(city.elapsed/8)+PEOPLE.findIndex(person=>person.id===citizen.id))%lines.length];
}
function streetMeeting(a,b,district,incident){
  const key=pairKey(a.id,b.id);
  const named=city.citizens.filter(c=>c.id===a.id||c.id===b.id);
  const pair=named.length===2?city.pairs[key]:null;
  const line=incident??encounterLine(a,b,district,pair,timeAt(city.elapsed).phase);
  if(!incident){
    city.recentLines=[...city.recentLines,line].slice(-5);
    if(named.length===2) city.pairs[key]={affinity:Math.min(100,(pair?.affinity??0)+7),lastAt:city.elapsed,lastDistrict:district,together:true};
  }
  for(const person of named){
    remember(person,line);
    if(!incident) person.needs.social=Math.min(100,person.needs.social+6);
  }
  city.streetMemories??=[];
  city.streetMemories.push({at:timeAt(city.elapsed).total,ids:key,text:line});
  city.streetMemories=city.streetMemories.slice(-60);
  return line;
}
return {checkOperation,GARAGES,markerColors,serviceRide,servicePrices,slotAction,slots,CITY_PLACES,visitPlace,placeByDistrict,streetMeeting,get city(){return city;},peopleStep,saveCity,sound,installTerminal,contractStop,contractText,deliver,remember,fleet,peopleById,timeAt};
}
