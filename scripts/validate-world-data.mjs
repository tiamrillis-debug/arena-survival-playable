#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=path.join(root,'prototype','data','island_of_varzea');
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
const manifest=read('map_manifest.json');
const sectors=read('sectors.json');
const pois=read('poi.json');
const roads=read('roads.json');
const spawn=read('spawn_rules.json');
const loot=read('loot_tables.json');
const mapSource=fs.readFileSync(path.join(root,'prototype','island-map.js'),'utf8');
const failures=[];
const check=(condition,message)=>{if(!condition)failures.push(message)};
const sectorIds=new Set(sectors.map(s=>s.sector_id));
const poiIds=new Set(pois.map(p=>p.id));
const bounds=manifest.coordinate_system.bounds;
const extractArray=name=>{
  const match=mapSource.match(new RegExp(`(?:export\\s+)?const\\s+${name}\\s*=\\s*(\\[\\[.*?\\]\\]);`));
  if(!match) throw new Error(`geometria ${name} ausente em island-map.js`);
  return JSON.parse(match[1]);
};
let islands={},bridgePaths={};
try {
  islands={mainIsland:extractArray('mainIsland'),southIsland:extractArray('southIsland'),southeastIsland:extractArray('southeastIsland')};
  bridgePaths={SOUTH_BRIDGE:extractArray('SOUTH_BRIDGE_PATH'),SOUTHEAST_BRIDGE:extractArray('SOUTHEAST_BRIDGE_PATH')};
} catch(error) { failures.push(error.message); }
const pointOnSegment=(x,z,a,b)=>{
  const [ax,az]=a,[bx,bz]=b,vx=bx-ax,vz=bz-az,len2=vx*vx+vz*vz||1;
  const t=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/len2));
  return Math.hypot(x-ax-vx*t,z-az-vz*t)<1e-6;
};
const pointInPolygon=(x,z,poly)=>{
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i];
    if(pointOnSegment(x,z,a,b)) return true;
    if(((b[1]>z)!==(a[1]>z))&&x<(a[0]-b[0])*(z-b[1])/((a[1]-b[1])||1e-12)+b[0]) inside=!inside;
  }
  return inside;
};
const onLand=(x,z)=>Object.values(islands).some(poly=>pointInPolygon(x,z,poly));
const pointSegmentDistance=(x,z,a,b)=>{
  const vx=b[0]-a[0],vz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*vx+(z-a[1])*vz)/(vx*vx+vz*vz||1)));
  return Math.hypot(x-a[0]-vx*t,z-a[1]-vz*t);
};
const boundaryDistance=(x,z,poly)=>Math.min(...poly.map((a,i)=>pointSegmentDistance(x,z,a,poly[(i+1)%poly.length])));
const area=poly=>Math.abs(poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p[0]*q[1]-q[0]*p[1]},0)/2);
const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const segmentsIntersect=(a,b,c,d)=>orient(a,b,c)*orient(a,b,d)<0&&orient(c,d,a)*orient(c,d,b)<0;
const polygonEdges=poly=>poly.map((a,i)=>[a,poly[(i+1)%poly.length]]);
const polygonDistance=(a,b)=>{
  if(polygonEdges(a).some(([p,q],i)=>polygonEdges(b).some(([r,s])=>segmentsIntersect(p,q,r,s)))) return 0;
  if(pointInPolygon(...a[0],b)||pointInPolygon(...b[0],a)) return 0;
  let best=Infinity;
  for(const p of a) for(const [c,d] of polygonEdges(b)) best=Math.min(best,pointSegmentDistance(p[0],p[1],c,d));
  for(const p of b) for(const [c,d] of polygonEdges(a)) best=Math.min(best,pointSegmentDistance(p[0],p[1],c,d));
  return best;
};
const samplePath=(path,step=20)=>{
  const points=[];
  for(let i=0;i<path.length-1;i++){
    const a=path[i],b=path[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));
    for(let j=0;j<n;j++){const t=j/n;points.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  }
  points.push(path.at(-1)); return points;
};
const samePath=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

check(sectors.length===manifest.sector_grid[0]*manifest.sector_grid[1],`setores: esperado ${manifest.sector_grid[0]*manifest.sector_grid[1]}, obtido ${sectors.length}`);
check(sectorIds.size===sectors.length,'IDs de setor duplicados');
check(pois.length===18,`POIs: esperado 18, obtido ${pois.length}`);
check(poiIds.size===pois.length,'IDs de POI duplicados');
check(Object.keys(islands).length===3,'o mapa deve ter três polígonos de ilha válidos');
check(Object.keys(bridgePaths).length===2,'o mapa deve ter dois perfis de ponte válidos');
for(const [name,poly] of Object.entries(islands)){
  check(poly.length>=8,`${name}: polígono insuficiente`);
  check(area(poly)>1_000_000,`${name}: área menor que 1 km²`);
  for(const [x,z] of poly) check(x>=bounds.min[0]&&x<=bounds.max[0]&&z>=bounds.min[2]&&z<=bounds.max[2],`${name}: vértice fora dos limites`);
}
for(const [aName,a] of Object.entries(islands)) for(const [bName,b] of Object.entries(islands)){
  if(aName>=bName) continue;
  check(polygonDistance(a,b)>30,`${aName} e ${bName}: ilhas sobrepostas ou canal menor que 30 m`);
}
for(const s of sectors){
  const b=s.bounds_m;
  check(Number.isInteger(s.column)&&Number.isInteger(s.row),'setor sem linha/coluna inteira: '+s.sector_id);
  check(b.min_x>=bounds.min[0]&&b.max_x<=bounds.max[0]&&b.min_z>=bounds.min[2]&&b.max_z<=bounds.max[2],'setor fora dos limites: '+s.sector_id);
  for(const id of s.poi_ids||[]) check(poiIds.has(id),`setor ${s.sector_id} referencia POI inexistente ${id}`);
}
for(const p of pois){
  const {x,z}=p.center, expectedSector=`S_${String(Math.min(9,Math.floor(x/1000))).padStart(2,'0')}_${String(Math.min(9,Math.floor(z/1000))).padStart(2,'0')}`;
  check(Array.isArray(p.sector_ids)&&p.sector_ids.length>0,'POI sem setor: '+p.id);
  for(const id of p.sector_ids||[]){
    check(sectorIds.has(id),`POI ${p.id} referencia setor inexistente ${id}`);
    const sector=sectors.find(s=>s.sector_id===id);
    check(sector?.poi_ids?.includes(p.id),`setor ${id} não referencia de volta o ${p.id}`);
  }
  check(p.sector_ids?.includes(expectedSector),`POI ${p.id} está associado ao setor incorreto (esperado ${expectedSector})`);
  check(x>=bounds.min[0]&&x<=bounds.max[0]&&z>=bounds.min[2]&&z<=bounds.max[2],'POI fora dos limites: '+p.id);
  check(onLand(x,z),`POI ${p.id} está fora das três ilhas`);
  const nearest=Math.min(...Object.values(islands).map(poly=>boundaryDistance(x,z,poly)));
  check(nearest>=8,`POI ${p.id} está sobre uma borda costeira ambígua (${nearest.toFixed(1)} m)`);
  check(Array.isArray(p.building_instances),'building_instances ausente: '+p.id);
  check(Number.isFinite(spawn.poi_enemy_counts?.[p.poi_type]),`spawn sem contagem para tipo ${p.poi_type} (${p.id})`);
}
const graph=new Map(pois.map(p=>[p.id,new Set()]));
const bridgeRoads=new Set();
for(const r of roads.roads||[]){
  check(poiIds.has(r.from_poi)&&poiIds.has(r.to_poi),`estrada ${r.id} referencia POI inexistente`);
  check(r.from_poi!==r.to_poi,`estrada ${r.id} liga POI a si mesmo`);
  check(Number.isFinite(r.width_m)&&r.width_m>0,`estrada ${r.id} sem largura válida`);
  check(Array.isArray(r.path_m)&&r.path_m.length>=2,`estrada ${r.id} sem path_m explícito`);
  check(['land','bridge'].includes(r.kind),`estrada ${r.id} sem tipo land/bridge`);
  const from=pois.find(p=>p.id===r.from_poi)?.center,to=pois.find(p=>p.id===r.to_poi)?.center;
  if(from&&to&&Array.isArray(r.path_m)&&r.path_m.length>=2){
    const first=r.path_m[0],last=r.path_m.at(-1);
    check(Math.hypot(first[0]-from.x,first[1]-from.z)<=1,`estrada ${r.id}: início não coincide com ${r.from_poi}`);
    check(Math.hypot(last[0]-to.x,last[1]-to.z)<=1,`estrada ${r.id}: fim não coincide com ${r.to_poi}`);
    for(const [x,z] of samplePath(r.path_m)) check(x>=bounds.min[0]&&x<=bounds.max[0]&&z>=bounds.min[2]&&z<=bounds.max[2],`estrada ${r.id} sai dos limites`);
    if(r.kind==='land') for(const [x,z] of samplePath(r.path_m,25)) check(onLand(x,z),`estrada terrestre ${r.id} cruza água perto de ${Math.round(x)},${Math.round(z)}`);
    if(r.kind==='bridge'){
      const geometry=bridgePaths[r.bridge_id];
      check(Boolean(geometry),`estrada ${r.id} referencia ponte ausente (${r.bridge_id})`);
      if(geometry) check(samePath(r.path_m,geometry),`estrada ${r.id} diverge da geometria da ponte ${r.bridge_id}`);
      const samples=samplePath(r.path_m,15);
      check(onLand(...samples[0])&&onLand(...samples.at(-1)),`ponte ${r.id} precisa terminar em terra nas duas margens`);
      check(samples.slice(1,-1).some(([x,z])=>!onLand(x,z)),`ponte ${r.id} não atravessa um canal de água`);
      bridgeRoads.add(r.bridge_id);
    }
    graph.get(r.from_poi)?.add(r.to_poi);graph.get(r.to_poi)?.add(r.from_poi);
  }
}
check(bridgeRoads.size===2,'as duas pontes precisam estar presentes nas rotas canônicas');
if(graph.size){
  const visited=new Set(),stack=[graph.keys().next().value];
  while(stack.length){const id=stack.pop();if(visited.has(id))continue;visited.add(id);for(const next of graph.get(id)||[])if(!visited.has(next))stack.push(next);}
  check(visited.size===graph.size,`grafo de estradas desconectado: alcançáveis ${visited.size}/${graph.size}`);
}
check(spawn.map_enemy_total===60,'map_enemy_total deve manter a quantidade de 60 soldados (10x o encontro inicial)');
for(const [type,count] of Object.entries(spawn.poi_enemy_counts||{})) check(Number.isFinite(count)&&count>=0,`spawn inválido para ${type}`);
check(loot.schema_version,'loot_tables sem schema_version');
if(failures.length){console.error(failures.join('\n'));process.exit(1)}
console.log(JSON.stringify({sectors:sectors.length,pois:pois.length,roads:roads.roads?.length??0,mapEnemyTotal:spawn.map_enemy_total,landmasses:Object.fromEntries(Object.entries(islands).map(([name,poly])=>[name,`${(area(poly)/1e6).toFixed(2)} km²`])),bridges:[...bridgeRoads],validated:'geometry-and-reference-integrity',blockoutNotFinal:true},null,2));
