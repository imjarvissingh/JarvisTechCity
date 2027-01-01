const CityLayout = (() => {
  const districts = [
    {id:"tower", name:"Jarvis Tower", color:"#63f0d7", use:"City operations", x:6.43, y:4.49, height:4.1, copy:"The city’s tallest landmark houses its operations center and an observation deck overlooking the harbour."},
    {id:"chip", name:"AI Labs", color:"#bc9aff", use:"Research and robotics", x:2.45, y:4.44, height:2.25, copy:"Researchers and builders share a campus for robotics, computing, and experimental prototypes."},
    {id:"code", name:"Dev District", color:"#7cb8ff", use:"Studios and workshops", x:8.5, y:2.46, height:2.65, copy:"Independent studios, coworking spaces, and open workshops line the streets where new projects take shape."},
    {id:"leaf", name:"Green Grid", color:"#9ce684", use:"Energy and urban gardens", x:9.48, y:6.46, height:1.2, copy:"Rooftop farms, public gardens, and a district microgrid share space on the city’s eastern edge."},
    {id:"waves", name:"Innovation Docks", color:"#ffad9e", use:"Waterfront and events", x:4.43, y:8.48, height:.88, copy:"Converted piers host exhibitions and public demos, with a promenade that follows the harbour."}
  ];
  let seed = 8317;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function distance(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }
  function onIsland(x,y) {
    return x>=0 && x<=11 && y>=0 && y<=9 && x+y>=2 && x-y<=9 && y-x<=7 && x+y<=18;
  }
  function fitsIsland(x,y,halfWidth,halfDepth) {
    return [-halfWidth,halfWidth].every(dx=>[-halfDepth,halfDepth].every(dy=>onIsland(x+dx,y+dy)));
  }

  const buildings = [];
  for (let row=0;row<9;row++) {
    for (let col=0;col<11;col++) {
      if ((row===0 && (col<2 || col>8)) || (row===8 && (col<2 || col>8)) || (col===0 && row>5) || (col===10 && row>6)) continue;
      for (let lot=0;lot<3;lot++) {
        const x=col+.28+(lot%2)*.43+random()*.08;
        const y=row+.27+Math.floor(lot/2)*.44+random()*.08;
        const closest = districts.reduce((a,b) => distance(b,{x,y})<distance(a,{x,y}) ? b : a);
        if (distance(closest,{x,y})<.6 || (closest.id==="leaf" && random()<.32)) continue;
        const center = Math.max(0,1-Math.hypot((x-5.5)*.17,(y-4)*.22));
        const height = .18+Math.pow(random(),1.55)*(center*2.35+.58);
        const w = .22+random()*.13;
        const d = .23+random()*.17;
        const glint=random();
        if(fitsIsland(x,y,w/2,d/2)) buildings.push({x,y,w,d,height,color:closest.color,landmark:false,glint,district:closest.id,id:"block-"+row+"-"+col+"-"+lot});
      }
    }
  }
  for (const district of districts) {
    buildings.push({...district,w:district.id==="tower"?.65:.62,d:district.id==="tower"?.68:.65,landmark:true,glint:.85,district:district.id});
  }
  buildings.sort((a,b) => a.x+a.y-b.x-b.y);
  for(const building of buildings){
    if(!building.name){
      const row=Math.floor(building.y), col=Math.floor(building.x);
      const lot=Number(building.id.split("-").at(-1));
      const kind=["Exchange","Works","House"][lot];
      building.name=String((col+1)*10+lot)+" "+["Cedar","Marina","Foundry","Juniper","Harbour","Circuit","Orchard","Union","Quay"][row]+" "+kind;
    }
  }
  const outline = [[0,2],[2,0],[9,0],[11,2],[11,7],[9,9],[2,9],[0,7]];
  return {districts, buildings, outline, distance, fitsIsland, random};
})();
