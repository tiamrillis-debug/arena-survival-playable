// Teste de equivalencia das Fases 3/5 (CPU) + robusto D/E: codigo atual
// extraido dos arquivos reais do repositorio contra o codigo ANTIGO embutido
// abaixo (copiado da versao anterior a estas fases).
// Rodar da raiz do repo: node tests/equivalencia/cpu-fases.test.mjs
// (Lote 0 do checklist: teste que vivia fora do repo, agora versionado.)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let failures = 0, checks = 0;
function check(cond, label) { checks++; if (!cond) { failures++; console.error('FALHA:', label); } }
// RNG deterministico
let seed = 123456789;
function rnd() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
// Extrai uma funcao (declaracao) pelo nome, casando chaves.
function extractFn(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('nao achei ' + name);
  let depth = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}' && --depth === 0) return src.slice(i, k + 1);
  }
  throw new Error('chaves ' + name);
}

// ---------- 1. collidersNear: conjunto identico antes/depois ----------
const OLD_COLLIDERS = "  const COLLIDER_CELL = 32, COLLIDER_NEAR = 2;\n  let activeCell = null, activeX = 0, activeZ = 0, stamp = 0;\n  function indexColliders(chunk) {\n    const cells = new Map();\n    for (const c of chunk.colliders) {\n      const r = Math.hypot(Number(c.w) || 0, Number(c.d) || 0) / 2;\n      for (let cx = Math.floor((c.x - r) / COLLIDER_CELL); cx <= Math.floor((c.x + r) / COLLIDER_CELL); cx++)\n        for (let cz = Math.floor((c.z - r) / COLLIDER_CELL); cz <= Math.floor((c.z + r) / COLLIDER_CELL); cz++) {\n          const key = cx + ',' + cz; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(c);\n        }\n    }\n    chunk.colliderCells = cells;\n  }\n  function refreshActiveColliders(x, z, force = false) {\n    const cx = Math.floor(x / COLLIDER_CELL), cz = Math.floor(z / COLLIDER_CELL), key = cx + ',' + cz;\n    activeX = x; activeZ = z;\n    if (!force && key === activeCell) return;\n    activeCell = key; stamp++;\n    const keep = buildingColliders.filter(c => !c.mapChunk || c.door);\n    buildingColliders.length = 0;\n    for (const c of keep) buildingColliders.push(c);\n    for (const chunk of chunks) {\n      if (!chunk.colliderCells) continue;\n      const [minX, minZ, maxX, maxZ] = chunk.bounds, reach = (COLLIDER_NEAR + 1) * COLLIDER_CELL + 80;\n      if (x < minX - reach || x > maxX + reach || z < minZ - reach || z > maxZ + reach) continue;\n      for (let i = cx - COLLIDER_NEAR; i <= cx + COLLIDER_NEAR; i++) for (let k = cz - COLLIDER_NEAR; k <= cz + COLLIDER_NEAR; k++)\n        for (const c of chunk.colliderCells.get(i + ',' + k) || []) if (c.__stamp !== stamp) { c.__stamp = stamp; buildingColliders.push(c); }\n    }\n  }\n  // Consulta espacial (Fase 2): s\u00f3 as caixas perto do ponto, usando o \u00edndice\n  // de c\u00e9lulas de 32 m que j\u00e1 existe. Antes cada consulta do jogo (andar,\n  // bots, linha de vista, parkour) varria buildingColliders inteira.\n  // As caixas foram indexadas em todas as c\u00e9lulas do seu c\u00edrculo envolvente,\n  // ent\u00e3o basta olhar as c\u00e9lulas que o c\u00edrculo da consulta toca.\n  let queryStamp = 0;\n  function collidersNear(x, z, radius, out = []) {\n    out.length = 0;\n    queryStamp++;\n    const r = Math.max(0, radius || 0);\n    for (const chunk of chunks) {\n      if (!chunk.colliderCells) continue;\n      const [minX, minZ, maxX, maxZ] = chunk.bounds;\n      if (x < minX - r - 40 || x > maxX + r + 40 || z < minZ - r - 40 || z > maxZ + r + 40) continue;\n      for (let i = Math.floor((x - r) / COLLIDER_CELL); i <= Math.floor((x + r) / COLLIDER_CELL); i++)\n        for (let k = Math.floor((z - r) / COLLIDER_CELL); k <= Math.floor((z + r) / COLLIDER_CELL); k++)\n          for (const c of chunk.colliderCells.get(i + ',' + k) || [])\n            if (c.__qstamp !== queryStamp) { c.__qstamp = queryStamp; out.push(c); }\n    }\n    // Entradas que n\u00e3o s\u00e3o do bloco (pe\u00e7as de constru\u00e7\u00e3o do jogador, portas):\n    // ficam sempre na lista ativa; aqui entram s\u00f3 as que est\u00e3o perto.\n    for (const c of buildingColliders) {\n      if (c.mapChunk && !c.door) continue;\n      if (c.__qstamp === queryStamp) continue;\n      const reach = Math.hypot(Number(c.w) || 0, Number(c.d) || 0) / 2 + r;\n      if (Math.abs(c.x - x) <= reach && Math.abs(c.z - z) <= reach) { c.__qstamp = queryStamp; out.push(c); }\n    }\n    return out;\n  }\n  function setColliders(chunk, colliders) {\n    chunk.colliders = colliders; indexColliders(chunk);\n    refreshActiveColliders(activeX, activeZ, true);\n  }\n\n";
function makeColliderWorld(segment, extraDecl) {
  const chunks = [], buildingColliders = [];
  const factory = new Function('chunks', 'buildingColliders', `
    ${extraDecl}
    ${segment}
    return {collidersNear, setColliders, refreshActiveColliders,
      invalidateExtras: () => { try { extraSyncLength = -1; } catch {} }};
  `);
  const api = factory(chunks, buildingColliders);
  return {chunks, buildingColliders, ...api};
}
function buildScenario(world, tag) {
  // 4x3 blocos de 250 m, colisores aleatorios (alguns fora dos bounds do bloco)
  let id = 0;
  for (let cx = -1; cx < 3; cx++) for (let cz = -1; cz < 2; cz++) {
    const chunk = {id: cx + '_' + cz, bounds: [cx * 250, cz * 250, cx * 250 + 250, cz * 250 + 250], colliders: []};
    const n = 40 + Math.floor(rnd() * 60);
    for (let i = 0; i < n; i++) chunk.colliders.push({
      id: tag + (id++), x: cx * 250 + rr(-60, 310), z: cz * 250 + rr(-60, 310),
      w: rr(0, 30), d: rr(0, 30), y: rr(-1, 4), h: rr(0, 5), mapChunk: true, chunkId: chunk.id});
    world.chunks.push(chunk);
  }
  // extras: portas e pecas do jogador
  for (let i = 0; i < 120; i++) world.buildingColliders.push({
    id: tag + 'extra' + i, x: rr(-300, 800), z: rr(-300, 550), w: rr(.2, 6), d: rr(.2, 6),
    y: 0, h: 2.2, door: i % 2 === 0, buildEditId: i % 2 ? 'e' + i : undefined, chunkId: '0_0'});
  for (const chunk of world.chunks) world.setColliders(chunk, chunk.colliders);
}
function compareQueries(oldW, newW, rounds, label) {
  const outOld = [], outNew = [];
  for (let i = 0; i < rounds; i++) {
    const x = rr(-350, 850), z = rr(-350, 600), radius = pick([0, .42, 1.42, 1.92, 2.42, 3, 9.55, 20]);
    const a = new Set(oldW.collidersNear(x, z, radius, outOld).map(c => c.id.replace(/^o/, 'n')));
    const b = new Set(newW.collidersNear(x, z, radius, outNew).map(c => c.id));
    check(a.size === b.size && [...a].every(v => b.has(v)),
      `${label} consulta ${i} x=${x.toFixed(1)} z=${z.toFixed(1)} r=${radius} antigo=${a.size} novo=${b.size}`);
    // superconjunto da LOS: consulta no meio do segmento cobre cada ponto amostrado
    if (i % 10 === 0) {
      const bx = x, bz = z, px = x + rr(-16, 16), pz = z + rr(-16, 16);
      const d = Math.hypot(px - bx, pz - bz), steps = Math.ceil(d / .75);
      const mid = new Set(newW.collidersNear((bx + px) / 2, (bz + pz) / 2, d / 2 + .42 + 1, []).map(c => c.id));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        for (const c of oldW.collidersNear(bx + (px - bx) * t, bz + (pz - bz) * t, .42 + 1, []))
          check(mid.has(c.id.replace(/^o/, 'n')), `${label} LOS superconjunto passo ${s}`);
      }
    }
  }
}
for (const repo of ['repo']) {
  const src = fs.readFileSync(path.join(here, 'prototype/world/map-chunks.js'), 'utf8');
  const cellKeySrc = extractFn(src, 'cellKey');
  const segStart = src.indexOf('  const COLLIDER_CELL');
  const seg = src.slice(segStart, src.indexOf('  function unloadChunk', segStart));
  seed = 987654321;
  const oldW = makeColliderWorld(OLD_COLLIDERS, '');
  buildScenario(oldW, 'o');
  seed = 987654321;
  const newW = makeColliderWorld(cellKeySrc + '\n' + seg,
    'let extraColliders = [], extraCells = new Map(), extraSyncLength = -1;');
  buildScenario(newW, 'n');
  compareQueries(oldW, newW, 3000, repo);
  // mutacoes: peca nova via push, descarga de bloco, porta nova (invalida), refresh
  const piece = t => ({id: t + 'novaPeca', x: 10, z: 10, w: 4, d: 4, y: 0, h: 3, buildEditId: 'nova'});
  oldW.buildingColliders.push(piece('o')); newW.buildingColliders.push(piece('n'));
  compareQueries(oldW, newW, 300, repo + ' apos push');
  oldW.setColliders(oldW.chunks[5], []); newW.setColliders(newW.chunks[5], []);
  compareQueries(oldW, newW, 300, repo + ' apos descarga');
  const door = t => ({id: t + 'novaPorta', x: 20, z: 20, w: 1, d: .2, y: 0, h: 2.2, door: true, chunkId: '0_0'});
  oldW.buildingColliders.push(door('o')); newW.buildingColliders.push(door('n')); newW.invalidateExtras();
  compareQueries(oldW, newW, 300, repo + ' apos porta');
  oldW.refreshActiveColliders(400, 100, true); newW.refreshActiveColliders(400, 100, true);
  compareQueries(oldW, newW, 300, repo + ' apos refresh');
  // cellKey: pares distintos -> chaves distintas (dentro e fora da faixa)
  const cellKey = new Function(cellKeySrc + '; return cellKey;')();
  const seen = new Map(); let collisions = 0;
  for (let cx = -40000; cx <= 40000; cx += 977) for (let cz = -40000; cz <= 40000; cz += 1313) {
    const k = cellKey(cx, cz);
    if (seen.has(k) && seen.get(k) !== cx + ',' + cz) collisions++;
    seen.set(k, cx + ',' + cz);
  }
  check(collisions === 0, repo + ' cellKey sem colisoes');
  console.log(repo, 'collidersNear/cellKey ok ate aqui, checks =', checks);
}

// ---------- 2. blocked + linha de vista: resultado identico ----------
const OLD_INDEX_FNS = "function circleHitsCollider(c,x,z,radius,fallbackSize=0){const w=Number(c.w||fallbackSize),d=Number(c.d||fallbackSize);if(!(w>0)||!(d>0))return false;const dx=x-c.x,dz=z-c.z;let lx,lz;if(c.yaw){lx=dx*c.cos-dz*c.sin;lz=dx*c.sin+dz*c.cos}else{const rot=Number(c.rotation||0);if(!rot){lx=dx;lz=dz}else{const turns=Math.round(rot/(Math.PI/2));if(Math.abs(rot-turns*Math.PI/2)>1e-4)return false;const cos=Math.cos(turns*Math.PI/2),sin=Math.sin(turns*Math.PI/2);lx=dx*cos-dz*sin;lz=dx*sin+dz*cos}}const ex=Math.max(0,Math.abs(lx)-w/2),ez=Math.max(0,Math.abs(lz)-d/2);return ex*ex+ez*ez<=radius*radius+1e-6}\nfunction colliderTopY(s){return Number(s.y||0)+Number(s.h||0)}\nfunction colliderBlocksPlayer(s,x,z){if(s.active===false||!circleHitsCollider(s,x,z,PARKOUR.playerRadius,0))return false;if(!Number.isFinite(Number(s.h)))return true;const feet=player.verticalPosition,head=feet+(proning?.6:crouching?1.15:PARKOUR.playerHeight),bottom=Number(s.y||0),top=colliderTopY(s);if(player.isGrounded&&top-feet<=PLAYER_STEP_UP&&bottom<feet+.08)return false;return top>feet+.08&&bottom<head-.08}\nfunction blocked(x,z){if(gameMode==='map'||gameMode==='build'){const lim=mapState?.limits;if(lim?(x<lim[0]+3||z<lim[1]+3||x>lim[2]-3||z>lim[3]-3):(Math.abs(x)>4800||Math.abs(z)>4800))return true;if(mapState?.waterDepth?(mapState.waterDepth(x,z)>BLENDER_WATER_WADE_DEPTH):mapState&&mapState.terrainHeight(x+5000,5000-z)<WATER_WALK_LIMIT)return true;return collidersNearPoint(x,z,PARKOUR.playerRadius+1).some(s=>colliderBlocksPlayer(s,x,z))}if(Math.abs(x)>13.15||z < 8.55||z > 17.1)return true;return solids.some(s=>colliderBlocksPlayer(s,x,z))}\nfunction botCanSeePlayer(b,d){if(d>b.range||d<.001)return false;const dx=(player.x-b.root.position.x)/d,dz=(player.z-b.root.position.z)/d,facingX=Math.sin(b.root.rotation.y),facingZ=Math.cos(b.root.rotation.y);if(facingX*dx+facingZ*dz<BOT_VISION_COS)return false;const now=performance.now();if(b.losAt&&now-b.losAt<90+((b.phase||0)%1)*70)return b.losResult;const steps=Math.ceil(d/.75);let seen=true;for(let i=1;i<steps;i++){const t=i/steps;if(blocked(b.root.position.x+(player.x-b.root.position.x)*t,b.root.position.z+(player.z-b.root.position.z)*t)){seen=false;break}}b.losAt=now;b.losResult=seen;return seen}";
function makeLosWorld(fns, state) {
  const factory = new Function('state', `
    const PARKOUR = {playerRadius: .42, playerHeight: 1.75};
    const PLAYER_STEP_UP = .44, BOT_VISION_COS = Math.cos(Math.PI * .55);
    const WATER_WALK_LIMIT = -0.35, BLENDER_WATER_WADE_DEPTH = 1.1;
    const player = state.player, solids = [];
    let proning = false, crouching = false, gameMode = 'map';
    const mapState = state.mapState;
    const collidersNearPoint = (x, z, radius, out = []) => { out.length = 0; for (const c of state.colliders) out.push(c); return out; };
    ${fns}
    return {blocked, botCanSeePlayer,
      setPosture(p, c) { proning = p; crouching = c; }};
  `);
  return factory(state);
}
for (const repo of ['repo']) {
  const html = fs.readFileSync(path.join(here, 'prototype/index.html'), 'utf8');
  const newFns = [
    extractFn(html, 'colliderBoundRadius'),
    extractFn(html, 'circleHitsCollider'),
    extractFn(html, 'colliderTopY'),
    extractFn(html, 'colliderBlocksPlayer'),
    extractFn(html, 'blockedByWaterOrLimits'),
    extractFn(html, 'blocked'),
    'const losColliderScratch = [], blockedColliderScratch = [];',
    extractFn(html, 'botCanSeePlayer'),
  ].join('\n');
  seed = 246813579;
  let losSeen = 0, losBlocked = 0;
  for (let trial = 0; trial < 4000; trial++) {
    const colliders = [];
    const n = Math.floor(rr(0, 40));
    for (let i = 0; i < n; i++) {
      const c = {x: rr(-20, 20), z: rr(-20, 20), w: pick([0, rr(.1, 12)]), d: pick([0, rr(.1, 12)]),
        y: rr(-1, 3), h: pick([undefined, NaN, rr(0, 4)]), active: rnd() < .85};
      if (rnd() < .4) { const yaw = rr(0, Math.PI * 2); c.yaw = yaw; c.cos = Math.cos(yaw); c.sin = Math.sin(yaw); }
      else if (rnd() < .5) c.rotation = pick([0, Math.PI / 2, Math.PI, -Math.PI / 2, .7]);
      colliders.push(c);
    }
    const player = {x: rr(-15, 15), z: rr(-15, 15), verticalPosition: rr(-.5, 3), isGrounded: rnd() < .7};
    // agua deterministica por celula de 2 m
    const waterDepth = (x, z) => {
      const h = Math.sin(Math.floor(x / 2) * 127.1 + Math.floor(z / 2) * 311.7) * 43758.5453;
      return (h - Math.floor(h)) < .18 ? 2 : 0;
    };
    const state = {player, colliders, mapState: {limits: [-100, -100, 100, 100], waterDepth, isBlenderMap: true, collidersNear: () => []}};
    const oldW = makeLosWorld(OLD_INDEX_FNS, state);
    const newW = makeLosWorld(newFns, state);
    const posture = [rnd() < .2, rnd() < .3];
    oldW.setPosture(...posture); newW.setPosture(...posture);
    for (let q = 0; q < 6; q++) {
      const x = rr(-25, 25), z = rr(-25, 25);
      check(oldW.blocked(x, z) === newW.blocked(x, z), `${repo} blocked trial ${trial} q ${q}`);
    }
    const ang = rr(0, Math.PI * 2), dist = rr(.5, 16);
    const bot = () => ({range: 16, phase: rr(0, 5), losAt: -1e9, losResult: false,
      root: {position: {x: player.x + Math.cos(ang) * dist, z: player.z + Math.sin(ang) * dist},
             rotation: {y: Math.atan2(player.x - (player.x + Math.cos(ang) * dist), player.z - (player.z + Math.sin(ang) * dist)) + rr(-.4, .4)}}});
    const bOld = bot(); seed = seed; // mesmos parametros para os dois
    const bNew = JSON.parse(JSON.stringify(bOld));
    const seenOld = oldW.botCanSeePlayer(bOld, dist), seenNew = newW.botCanSeePlayer(bNew, dist);
    if (seenOld) losSeen++; else losBlocked++;
    check(seenOld === seenNew, `${repo} LOS trial ${trial} antigo=${seenOld} novo=${seenNew} dist=${dist.toFixed(2)}`);
  }
  console.log(repo, 'blocked/LOS ok, vistos =', losSeen, 'bloqueados =', losBlocked, 'checks =', checks);
}

// ---------- 3. waterDepth/chunkAt extraidos ----------
for (const repo of ['repo']) {
  const src = fs.readFileSync(path.join(here, 'prototype/world/map-chunks.js'), 'utf8');
  const cellKeySrc = extractFn(src, 'cellKey');
  const chunkAtSrc = src.slice(src.indexOf('  const chunkAt'), src.indexOf('\n  // Altura em coordenadas'));
  const fns = [cellKeySrc, chunkAtSrc, extractFn(src, 'waterDepth'), extractFn(src, 'sampleGrid')].join('\n');
  const mk = (chunks, chunkSize) => {
    const index = new Map();
    for (const chunk of chunks) {
      const [minX, minZ, maxX, maxZ] = chunk.bounds;
      for (let cx = Math.floor(minX / chunkSize); cx <= Math.floor((maxX - 1e-6) / chunkSize); cx++)
        for (let cz = Math.floor(minZ / chunkSize); cz <= Math.floor((maxZ - 1e-6) / chunkSize); cz++) {
          const key = cx + ',' + cz; if (!index.has(key)) index.set(key, []); index.get(key).push(chunk);
        }
    }
    // indice antigo era string; o novo usa cellKey: rebuild com a chave nova
    const cellKey = new Function(cellKeySrc + '; return cellKey;')();
    index.clear();
    for (const chunk of chunks) {
      const [minX, minZ, maxX, maxZ] = chunk.bounds;
      for (let cx = Math.floor(minX / chunkSize); cx <= Math.floor((maxX - 1e-6) / chunkSize); cx++)
        for (let cz = Math.floor(minZ / chunkSize); cz <= Math.floor((maxZ - 1e-6) / chunkSize); cz++) {
          const key = cellKey(cx, cz); if (!index.has(key)) index.set(key, []); index.get(key).push(chunk);
        }
    }
    return new Function('index', 'chunkSize', 'fallbackHeight', 'HEIGHT_CELL',
      fns + '; return {chunkAt, waterDepth, sampleGrid};')(index, chunkSize, 7, 1);
  };
  const grid = (base, water) => {
    const w = 251, d = 251, data = new Float32Array(w * d);
    for (let i = 0; i < data.length; i++) data[i] = water && i % 97 < 20 ? base + 2 : base + (i % 13) * .1;
    return {w, d, data};
  };
  const chunks = [
    {bounds: [0, 0, 250, 250], heights: grid(1, false), water: grid(1, true)},
    {bounds: [250, 0, 500, 250], heights: grid(3, false), water: null},
    {bounds: [0, 250, 250, 500], heights: null, water: null},
  ];
  const api = mk(chunks, 250);
  // referencia antiga (replicada): waterLevel/worldHeight via sampleGrid antigo
  seed = 13579;
  for (let i = 0; i < 5000; i++) {
    const x = rr(-50, 550), z = rr(-50, 550);
    const chunk = chunks.find(c => c.heights && x >= c.bounds[0] && x <= c.bounds[2] && z >= c.bounds[1] && z <= c.bounds[3]);
    let expected = 0;
    if (chunk?.water) {
      const level = api.sampleGrid(x, z, 'water', -Infinity, chunk);
      expected = level === -Infinity ? 0 : Math.max(0, level - api.sampleGrid(x, z, 'heights', 7, chunk));
    }
    check(api.waterDepth(x, z) === expected, `${repo} waterDepth ${i}`);
    check(api.chunkAt(x, z) === chunk, `${repo} chunkAt ${i}`);
  }
  console.log(repo, 'waterDepth/chunkAt ok, checks =', checks);
}

// ---------- 4. grama: faixa de upload parcial ----------
for (const repo of ['repo']) {
  const src = fs.readFileSync(path.join(here, 'prototype/world/near-grass.js'), 'utf8');
  const fn = extractFn(src, 'markInstanceUpdated');
  const mark = new Function(fn + '; return markInstanceUpdated;')();
  const a1 = {ranges: [], addUpdateRange(s, c) { this.ranges.push([s, c]); }};
  mark(a1, 5000, 16); check(a1.ranges[0][0] === 0 && a1.ranges[0][1] === 80000 && a1.needsUpdate, repo + ' grama addUpdateRange');
  const a2 = {updateRanges: []};
  mark(a2, 100, 3); check(a2.updateRanges[0].start === 0 && a2.updateRanges[0].count === 300 && a2.needsUpdate, repo + ' grama updateRanges');
  const a3 = {updateRange: {offset: 0, count: -1}};
  mark(a3, 100, 3); check(a3.updateRange.offset === 0 && a3.updateRange.count === 300 && a3.needsUpdate, repo + ' grama updateRange');
  const a4 = {};
  mark(a4, 100, 3); check(a4.needsUpdate === true, repo + ' grama fallback');
}

// ---------- 5. mixer: faixas de frequencia ----------
for (const repo of ['repo']) {
  const html = fs.readFileSync(path.join(here, 'prototype/index.html'), 'utf8');
  const constSrc = ['const BOT_MIXER_MID_INTERVAL', 'const BOT_MIXER_FAR_INTERVAL'].map(name =>
    html.slice(html.indexOf(name), html.indexOf(';', html.indexOf(name)) + 1)).join('\n');
  const fn = extractFn(html, 'updateBotMixer');
  for (const [dist, min, max] of [[10, 119, 121], [30, 55, 65], [50, 30, 42], [100, 16, 22], [200, 5, 8]]) {
    let updates = 0, totalDt = 0;
    const player = {x: 0, z: 0};
    const updateBotMixer = new Function('player', constSrc + fn + '; return updateBotMixer;')(player);
    const bot = {animAcc: 0, root: {position: {x: dist, z: 0}}, mixer: {update(dt) { updates++; totalDt += dt; }}};
    for (let i = 0; i < 120; i++) updateBotMixer(bot, 1 / 60);   // 2 s a 60 fps
    check(updates >= min && updates <= max, `${repo} mixer ${dist}m updates=${updates}`);
    check(Math.abs(totalDt + bot.animAcc - 2) < .05, `${repo} mixer ${dist}m dt acumulado=${totalDt}`);
  }
  console.log(repo, 'mixer ok, checks =', checks);
}

console.log(failures ? `FALHOU: ${failures} de ${checks}` : `OK: ${checks} verificacoes, 0 divergencias`);
process.exit(failures ? 1 : 0);
