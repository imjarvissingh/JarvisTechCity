// Run with node tests/operations.cjs. No browser, installed packages or network required.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const world=fs.readFileSync("after-hours/world.js","utf8");
const atlas=fs.readFileSync("index.html","utf8");
assert.equal(atlas.slice(atlas.indexOf("const PEOPLE ="),atlas.indexOf("const gates =")),
  world.slice(world.indexOf("const PEOPLE ="),world.indexOf("return {checkOperation,")));
const districts=["tower","chip","code","leaf","waves"].map(id=>({id,name:id}));
const localStorage=new Map();
let time=1000;
function load(){
  const dialog={children:[],append(...items){this.children.push(...items)},close(){},addEventListener(){}};
  const document={createElement:()=>({add(){},setAttribute(){}}),getElementById:()=>({}),addEventListener(){}};
  const context={CityLayout:vm.runInNewContext(fs.readFileSync("after-hours/city-layout.js","utf8")+"\nCityLayout"),districts,document,Date:{now:()=>time},Option:class{},addEventListener(){},
    localStorage:{getItem:k=>localStorage.get(k),setItem:(k,v)=>localStorage.set(k,v)}};
  const engine=vm.runInNewContext(world+"\ncreateWorld(districts,()=>0)",context);
  engine.installTerminal(dialog,()=>{});
  const find=label=>dialog.children.find(item=>item.type==="button"&&item.textContent.startsWith(label));
  return {engine,find};
}
function start(name,influence,heat=0){
  localStorage.clear();
  const {engine,find}=load();
  engine.city.syndicate.influence=influence;
  engine.city.heat=heat;
  find(name).onclick();
  return engine;
}
for(const [name,rank,kind,pay,xp] of [
  ["Heat-Free",20,0,180,15],["Multi-Drop",55,2,313,20],["Citywide",100,1,400,30]
]){
  assert.equal(start(name,rank-1).city.syndicate.activeContract,null);
  let engine=start(name,rank);
  const contract=engine.city.syndicate.activeContract;
  assert(contract);
  for(const id of contract.stops){
    engine=load().engine;
    assert.equal(engine.contractStop(),id);
    engine.deliver("wrong",kind);
    assert.equal(engine.contractStop(),id);
    engine.deliver(id,kind);
  }
  const {city}=load().engine;
  assert.equal(city.credits,pay);
  assert.equal(city.syndicate.influence,rank+xp);
  assert.equal(city.syndicate.penthouseBadge,rank===100);
  assert.equal(city.syndicate.activeContract,null);
}
for(const [name,heat,speeding] of [["Heat-Free",0,true],["Heat-Free",1,false],["Citywide",0,false],["Citywide",3,false]]){
  const engine=start(name,100);
  engine.city.heat=heat;
  assert(engine.checkOperation(speeding));
  assert.equal(engine.city.credits,0);
  assert.equal(engine.city.syndicate.influence,100);
}
const timed=start("Multi-Drop",55);
timed.deliver("waves",2);
time+=90001;
const expired=load().engine.city;
assert.equal(expired.syndicate.activeContract,null);
assert.equal(expired.credits,0);
assert.equal(expired.syndicate.turfControlByDistrict.waves,0);
console.log("Shared source, unlocks, route order, saves, bonuses, badge and failure cases passed.");

localStorage.clear();
const first=load().engine;
first.city.syndicate.turfControlByDistrict.tower=100;
first.city.syndicate.turfControlByDistrict.leaf=90;
first.city.discoveries.hillStation=true;
first.saveCity();
const other=load().engine;
other.city.discoveries.kailashOverlook=true;
for(const tab of [first,other]){
  tab.city.elapsed=236.24;
  tab.peopleStep(.02,true);
  tab.saveCity();
}
const saved=load().engine.city;
assert.equal(saved.day,2);
assert.equal(saved.credits,25);
assert.equal(saved.syndicate.tributeByDistrict.tower,25);
assert.equal(saved.syndicate.tributeByDistrict.leaf,0);
assert(saved.discoveries.hillStation&&saved.discoveries.kailashOverlook);
console.log("Discoveries and one midnight tribute across two writers passed.");

const layoutSource=fs.readFileSync("after-hours/city-layout.js","utf8");
assert(atlas.includes(layoutSource));
const layout=vm.runInNewContext(layoutSource+"\nCityLayout");
localStorage.clear();
const live=load().engine;
live.city.credits=800;
live.city.garage.integrity.bike=0;
assert(live.serviceRide("bike",0,"repair"));
assert(!live.serviceRide("bike",0,"repair"));
assert(live.serviceRide("bike",0,"paint"));
assert(live.serviceRide("bike",0,"tires"));
for(let i=0;i<3;i++) assert(live.serviceRide("bike",0,"engine"));
assert(!live.serviceRide("bike",0,"engine"));
const reloaded=load().engine;
assert.equal(reloaded.city.garage.integrity.bike,100);
assert.equal(reloaded.city.credits,530);
assert.equal(JSON.stringify(reloaded.city.garage.classes[0]),JSON.stringify({paint:1,engine:3,tires:true}));
for(const place of reloaded.CITY_PLACES) reloaded.visitPlace(place.id);
for(const {id} of layout.buildings) reloaded.visitPlace(null,id);
reloaded.visitPlace(null,"tower");
assert.equal(reloaded.city.visitedBuildingsCount,239);
assert.equal(Object.values(reloaded.city.visitedPlaces).filter(Boolean).length,9);
for(let i=0;i<8;i++){
  reloaded.city.credits=90+i;reloaded.city.heat=i%4;
  reloaded.city.syndicate.takenVehiclesCount=i;
  reloaded.city.locationName="District "+i;
  assert(reloaded.slotAction(i,"save"));
}
assert(!reloaded.slotAction(8,"save"));
for(let i=7;i>=0;i--){
  const session=load().engine;
  assert.equal(session.slots().length,8);
  assert.equal(session.slots()[i].district,"District "+i);
  assert(session.slotAction(i,"load"));
  const restored=load().engine.city;
  assert.equal(restored.credits,90+i);
  assert.equal(restored.heat,i%4);
  assert.equal(restored.syndicate.takenVehiclesCount,i);
  assert.equal(restored.visitedBuildingsCount,239);
  assert.equal(restored.garage.classes[0].engine,3);
  assert(session.slotAction(i,"clear"));
  assert(!session.slotAction(i,"load"));
}
console.log("Nine places, all lobbies, repair, class upgrades and eight independent save slots passed.");
