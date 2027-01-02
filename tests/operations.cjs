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
  const context={districts,document,Date:{now:()=>time},Option:class{},addEventListener(){},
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
