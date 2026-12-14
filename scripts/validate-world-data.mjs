#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(new URL('.',import.meta.url).pathname,'..');
const dir=path.join(root,'prototype','data','island_of_varzea');
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
const manifest=read('map_manifest.json');
const sectors=read('sectors.json');
const pois=read('poi.json');
const roads=read('roads.json');
const spawn=read('spawn_rules.json');
const loot=read('loot_tables.json');
const failures=[]; const check=(condition,message)=>{if(!condition)failures.push(message)};
const sectorIds=new Set(sectors.map(s=>s.sector_id));
const poiIds=new Set(pois.map(p=>p.id));
const bounds=manifest.coordinate_system.bounds;
check(sectors.length===manifest.sector_grid[0]*manifest.sector_grid[1],`setores: esperado ${manifest.sector_grid[0]*manifest.sector_grid[1]}, obtido ${sectors.length}`);
check(sectorIds.size===sectors.length,'IDs de setor duplicados');
check(pois.length===12,'POIs: esperado 12'); check(poiIds.size===pois.length,'IDs de POI duplicados');
for(const s of sectors){const b=s.bounds_m;check(Number.isInteger(s.column)&&Number.isInteger(s.row),'setor sem linha/coluna inteira: '+s.sector_id);check(b.min_x>=bounds.min[0]&&b.max_x<=bounds.max[0]&&b.min_z>=bounds.min[2]&&b.max_z<=bounds.max[2],'setor fora dos limites: '+s.sector_id);for(const id of s.poi_ids||[])check(poiIds.has(id),`setor ${s.sector_id} referencia POI inexistente ${id}`)}
for(const p of pois){check(Array.isArray(p.sector_ids)&&p.sector_ids.length>0,'POI sem setor: '+p.id);for(const id of p.sector_ids||[])check(sectorIds.has(id),`POI ${p.id} referencia setor inexistente ${id}`);check(p.center.x>=bounds.min[0]&&p.center.x<=bounds.max[0]&&p.center.z>=bounds.min[2]&&p.center.z<=bounds.max[2],'POI fora dos limites: '+p.id);check(Array.isArray(p.building_instances),'building_instances ausente: '+p.id)}
for(const r of roads.roads||[]){check(poiIds.has(r.from_poi)&&poiIds.has(r.to_poi),`estrada ${r.id} referencia POI inexistente`);check(r.from_poi!==r.to_poi,`estrada ${r.id} liga POI a si mesmo`);check(Number.isFinite(r.width_m)&&r.width_m>0,`estrada ${r.id} sem largura válida`)}
for(const [type,count] of Object.entries(spawn.poi_enemy_counts||{}))check(Number.isFinite(count)&&count>=0,`spawn inválido para ${type}`);
check(loot.schema_version,'loot_tables sem schema_version');
if(failures.length){console.error(failures.join('\n'));process.exit(1)}
console.log(JSON.stringify({sectors:sectors.length,pois:pois.length,roads:roads.roads?.length??0,validated:'structural-only',blockoutNotFinal:true},null,2));
