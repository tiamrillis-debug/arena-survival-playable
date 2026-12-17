#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root=path.resolve(new URL('.',import.meta.url).pathname,'..');
const html=fs.readFileSync(path.join(root,'prototype/index.html'),'utf8');
const failures=[];const check=(ok,msg)=>{if(!ok)failures.push(msg)};
const module=html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1]||'';
const tmp=path.join(root,'.build-editor-check.mjs');fs.writeFileSync(tmp,module);
try{execFileSync(process.execPath,['--check',tmp],{stdio:'pipe'})}catch(e){failures.push('sintaxe do módulo inválida: '+e.stderr?.toString().trim())}finally{fs.rmSync(tmp,{force:true})}
check(fs.existsSync(path.join(root,'prototype/build-placement.js')),'módulo de posicionamento ausente');
for(const token of ['BUILD_CATALOG','BUILD_SOCKETS','renderBuildPalette','setBuildPointer','findBuildSnap','buildPlacementValid','foundationSnapAnchor','foundationNeighborCandidates','selectFoundationNeighborCandidate','intersectRayWithHeightfield','footprintsOverlap','currentBuildPlacement','createBuildRepository','beginBuildMove','duplicateBuildObject','redoBuildObject','pointercancel'])check(html.includes(token),`ausente: ${token}`);
check(html.includes('findConnectedFoundation') && html.includes('rawBuildFoundationBaseY'), 'alinhamento vertical das fundações conectadas ausente');
check(html.includes('new THREE.BoxGeometry(4,.08,4)') && html.includes('targetBase-buildTerrainY(targetMap.x,targetMap.z)'), 'continuidade do topo e herança de altura ausentes');
check(html.includes('Math.max(BUILD_ELEVATION_MIN,Math.min(BUILD_ELEVATION_MAX,targetBase-buildTerrainY(targetMap.x,targetMap.z)'), 'encaixe conectado ainda arredonda a altura');
for(const token of ['buildWallType','findMatchingOpeningWall','findSupportingWall','if(buildWallType(edit.pieceId)&&!findSupportingFloor(edit))',"if(['door','window'].includes(edit.pieceId)&&!findMatchingOpeningWall(edit))","if(['roof','roofSloped'].includes(edit.pieceId)&&!findSupportingWall(edit))"])check(html.includes(token),`regra estrutural ausente: ${token}`);
for(const token of ['roofSloped','TETO RETO','TETO INCLINADO','const slope=.34'])check(html.includes(token),`tipo de teto ausente: ${token}`);
for(const token of ['forestTree01','renderForestTree','FLORESTA','ÁRVORE DE FLORESTA 01'])check(html.includes(token),`recurso de floresta ausente: ${token}`);
check(html.includes("data-build-tool=\"cancel\""),'cancelamento de construção ausente');
check(html.includes("data-build-tool=\"redo\""),'redo ausente');
check(html.includes("matchMedia('(pointer:coarse)').matches"),'confirmação mobile sem Pointer Lock');
check(fs.existsSync(path.join(root,'prototype/build-repository.js')),'repositório de construção ausente');
if(failures.length){console.error('validate-build-editor: FAIL');failures.forEach(f=>console.error('- '+f));process.exit(1)}
console.log('validate-build-editor: PASS');
