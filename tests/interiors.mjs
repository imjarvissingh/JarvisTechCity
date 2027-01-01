// Run after installing the existing development dependencies in after-hours/source.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {makeInterior} from "../after-hours/source/interiors.js";

globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
const {buildings}=vm.runInNewContext(fs.readFileSync("after-hours/city-layout.js","utf8")+"\nCityLayout");
assert.equal(buildings.length,239);
let maxDraws=0;
for(const b of buildings){
  const room=makeInterior(b,false,false);
  const props=room.scene.children.filter(m=>m.isMesh);
  maxDraws=Math.max(maxDraws,props.length);
  assert(props.length<=40,b.id);
  assert(room.terminals.some(t=>t.action==="exit"));
  assert.equal(room.terminals.some(t=>t.action==="office"),b.id==="tower");
  for(const m of props.filter(m=>m.isInstancedMesh)) assert(m.instanceMatrix.array.every(Number.isFinite));
  room.dispose();
}
for(const night of [true,false]){
  const room=makeInterior(buildings.find(b=>b.id==="tower"),true,night);
  assert(room.terminals.some(t=>t.action==="desk"));
  for(const rank of ["Runner","Fixer","District Lead","City Boss"]){
    room.update({rank,penthouseBadge:rank==="City Boss",turfControlByDistrict:{tower:0,chip:25,code:50,leaf:75,waves:100}});
    const model=id=>room.scene.getObjectByName(id);
    assert(model("waves").scale.y>model("tower").scale.y);
    assert.notEqual(model("tower").material.color.getHex(),model("waves").material.color.getHex());
  }
  room.dispose();
}
console.log("239 lobbies, max "+maxDraws+" mesh batches, and both office lighting variants passed.");
