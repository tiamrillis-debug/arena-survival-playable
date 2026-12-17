import * as THREE from 'three';

const REGION = Object.freeze({minX: 4200, maxX: 5200, minZ: 5340, maxZ: 6340});

export function createRegionArchitecture(root, terrainHeight, toWorld, baseMats) {
  const architecture = new THREE.Group();
  architecture.name = 'REGION_01 — arquitetura externa Fase 1';
  const colliders = [];
  const doors = [];
  const lights = [];
  const lootSpawns = [];
  const mats = makeArchitectureMaterials(baseMats);

  // Vila rural: três fachadas distintas, com varanda, beiral, chaminé e volumes de apoio.
  addHouse(architecture, colliders, doors, lights, lootSpawns, 4325, 6125, 15, 11, 0, terrainHeight, toWorld, mats, 'casa azul');
  addHouse(architecture, colliders, doors, lights, lootSpawns, 4405, 6230, 17, 12, -Math.PI * .12, terrainHeight, toWorld, mats, 'casa varanda');
  addHouse(architecture, colliders, doors, lights, lootSpawns, 4265, 6255, 12, 10, Math.PI * .22, terrainHeight, toWorld, mats, 'casa pequena');
  addHouse(architecture, colliders, doors, lights, lootSpawns, 4485, 6205, 14, 10, -Math.PI * .18, terrainHeight, toWorld, mats, 'casa do pomar');
  addHouse(architecture, colliders, doors, lights, lootSpawns, 4345, 6310, 13, 9, Math.PI * .08, terrainHeight, toWorld, mats, 'casa de madeira');
  addFenceLine(architecture, 4230, 6045, 125, 0, terrainHeight, toWorld, mats);
  addFenceLine(architecture, 4425, 6265, 58, 18, terrainHeight, toWorld, mats);
  addFenceLine(architecture, 4310, 6340, 48, 92, terrainHeight, toWorld, mats);

  // Posto/oficina: loja baixa, cobertura para bombas e uma baia mecânica lateral.
  addGasStation(architecture, colliders, doors, lights, lootSpawns, 4420, 5815, terrainHeight, toWorld, mats);

  // Galpão industrial: nave longa, cobertura serrilhada, doca de carga e pátio técnico.
  addWarehouse(architecture, colliders, doors, lights, lootSpawns, 4935, 5780, 42, 28, terrainHeight, toWorld, mats);
  addStorageShed(architecture, colliders, doors, 5075, 5655, 21, 16, terrainHeight, toWorld, mats);
  addMilitaryCheckpoint(architecture, colliders, doors, lights, lootSpawns, 4570, 5450, terrainHeight, toWorld, mats);

  architecture.userData.assetPolicy = {
    status: 'modular_blockout_original',
    selectedSources: ['Quaternius Farm Buildings Pack CC0', 'Kenney City Kit Industrial CC0'],
    finalExternalAssetsImported: false
  };
  architecture.userData.poiIds = ['R01_VILA_RURAL', 'R01_POSTO_OFICINA', 'R01_GALPAO_INDUSTRIAL', 'R01_INSTALACAO_MILITAR'];
  architecture.userData.interactionStatus = {doors: doors.length, lights: lights.length, lootSpawns: lootSpawns.length};
  root.add(architecture);
  return {root: architecture, colliders, doors, lights, lootSpawns, bounds: REGION};
}

function makeArchitectureMaterials(base) {
  return {
    wall: new THREE.MeshStandardMaterial({color: 0xb6aa8b, roughness: .92}),
    wallLight: new THREE.MeshStandardMaterial({color: 0xc9c0a3, roughness: .9}),
    blue: new THREE.MeshStandardMaterial({color: 0x526d76, roughness: .82}),
    brick: new THREE.MeshStandardMaterial({color: 0x824e3c, roughness: .94}),
    plaster: new THREE.MeshStandardMaterial({color: 0xd0c6ae, roughness: .9}),
    wood: new THREE.MeshStandardMaterial({color: 0x67472e, roughness: .96}),
    roof: new THREE.MeshStandardMaterial({color: 0x3d4240, roughness: .86, metalness: .12}),
    roofRust: new THREE.MeshStandardMaterial({color: 0x684a3a, roughness: .9, metalness: .08}),
    frame: new THREE.MeshStandardMaterial({color: 0x222a29, roughness: .72, metalness: .48}),
    glass: new THREE.MeshStandardMaterial({color: 0x55818a, roughness: .2, metalness: .15, transparent: true, opacity: .84}),
    concrete: new THREE.MeshStandardMaterial({color: 0x9d9a8f, roughness: .96}),
    yellow: new THREE.MeshStandardMaterial({color: 0xd79a3a, roughness: .72, metalness: .1}),
    red: new THREE.MeshStandardMaterial({color: 0x9b3f2d, roughness: .82}),
    dark: new THREE.MeshStandardMaterial({color: 0x252b2b, roughness: .78, metalness: .32}),
    base
  };
}

function shellWalls(group, w, h, d, material, frontOpenings = [], offsetX = 0, offsetZ = 0) {
  const t = .24, add = (gw, gh, gd, x, y, z) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), material); mesh.position.set(x + offsetX, y, z + offsetZ); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); };
  add(t, h, d, -w / 2, h / 2, 0); add(t, h, d, w / 2, h / 2, 0); add(w, h, t, 0, h / 2, -d / 2);
  const openings = [...frontOpenings].sort((a, b) => a.center - b.center);
  let cursor = -w / 2;
  for (const opening of openings) { const left = opening.center - opening.width / 2; if (left > cursor) add(left - cursor, h, t, (cursor + left) / 2, h / 2, d / 2); cursor = opening.center + opening.width / 2; }
  if (cursor < w / 2) add(w / 2 - cursor, h, t, (cursor + w / 2) / 2, h / 2, d / 2);
}

function addPerimeterColliders(colliders, x, z, w, d, frontOpenings = [], toWorld) {
  const t = .7;
  colliders.push(mapCollider(toWorld(x - w / 2, z), t, d));
  colliders.push(mapCollider(toWorld(x + w / 2, z), t, d));
  colliders.push(mapCollider(toWorld(x, z - d / 2), w, t));
  const openings = [...frontOpenings].sort((a, b) => a.center - b.center);
  let cursor = -w / 2;
  // A fachada é +Z no grupo Three.js; world() converte esse lado para z-d/2 no mapa.
  for (const opening of openings) { const left = opening.center - opening.width / 2; if (left > cursor) colliders.push(mapCollider(toWorld(x + (cursor + left) / 2, z - d / 2), left - cursor, t)); cursor = opening.center + opening.width / 2; }
  if (cursor < w / 2) colliders.push(mapCollider(toWorld(x + (cursor + w / 2) / 2, z - d / 2), w / 2 - cursor, t));
}

function addDoor(group, doors, colliders, name, prompt, x, z, w, h, material, scenePosition, openAngle = 1.2, colliderWidth = w) {
  const hinge = new THREE.Group(); hinge.position.set(x - w / 2, .05, z); group.add(hinge);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, .14), material); mesh.position.set(w / 2, h / 2, 0); mesh.castShadow = true; hinge.add(mesh);
  const collider = {x: scenePosition.x, z: scenePosition.z, w: colliderWidth, d: .72, active: true, door: true}; colliders.push(collider);
  const stableName = String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const id = `native-door-${stableName}-${Math.round(scenePosition.x * 100)}-${Math.round(scenePosition.z * 100)}`;
  doors.push({id, name, prompt, group: hinge, collider, open: false, closedRotation: 0, openRotation: -openAngle});
}

function addInteriorLight(group, lights, x, y, z, color, distance) { const light = new THREE.PointLight(color, 3.2, distance, 2); light.position.set(x, y, z); light.castShadow = false; group.add(light); lights.push(light); }

function mapCollider(position, w, d) { return localCollider(position, w, d); }

function addFloor(group, w, d, material, y = .03, x = 0, z = 0) { const floor = new THREE.Mesh(new THREE.BoxGeometry(w, .12, d), material); floor.position.set(x, y, z); floor.receiveShadow = true; group.add(floor); }

function addInteriorFurniture(group, w, d, m, label) {
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.1, .32, 3.4), m.wood); bed.position.set(-w * .22, .55, -d * .18); bed.castShadow = true; group.add(bed);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.85, .22, 3.05), m.wallLight); mattress.position.set(bed.position.x, .82, bed.position.z); group.add(mattress);
  const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, .12, 1.1), m.wood); table.position.set(w * .22, 1.1, -d * .1); group.add(table);
  for (const x of [table.position.x - .9, table.position.x + .9]) for (const z of [table.position.z - .4, table.position.z + .4]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.05, .1), m.wood); leg.position.set(x, .56, z); group.add(leg); }
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.9, .25), m.wood); shelf.position.set(0, 1.15, -d / 2 + .65); shelf.castShadow = true; group.add(shelf);
  if (label.includes('azul')) { const stove = new THREE.Mesh(new THREE.BoxGeometry(.85, .9, .72), m.dark); stove.position.set(w * .27, .48, d * .25); group.add(stove); }
}

function addCounter(group, x, z, w, m) { const counter = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, .72), m.wood); counter.position.set(x, .55, z); counter.castShadow = true; group.add(counter); }

function addInteriorWorkbench(group, x, z, m) { const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, .12, 1.0), m.wood); bench.position.set(x, 1.1, z); bench.castShadow = true; group.add(bench); for (const dx of [-1.35, 1.35]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.05, .12), m.frame); leg.position.set(x + dx, .55, z); group.add(leg); } }

function addInteriorRacks(group, w, d, m) { for (const x of [-w * .34, -w * .08, w * .18, w * .42]) { const rack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, .5), m.frame); rack.position.set(x, 1.35, -d * .2); rack.castShadow = true; group.add(rack); const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.45, .1, 1.2), m.wood); shelf.position.set(x, .75, -d * .2); group.add(shelf); } }

function addAmbientLootMarker(root, lootSpawns, position, groundY, label) {
  const group = new THREE.Group(); group.name = 'Loot ambiental — ' + label; group.position.set(position.x, groundY + .06, position.z);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(.62, .38, .48), new THREE.MeshStandardMaterial({color: 0x9a713e, roughness: .9})); crate.position.y = .2; crate.castShadow = true; group.add(crate);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(.66, .045, .5), new THREE.MeshStandardMaterial({color: 0xd5b46d, roughness: .76})); stripe.position.y = .42; group.add(stripe);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.48, .035, 6, 18), new THREE.MeshBasicMaterial({color: 0xd5ad59, transparent: true, opacity: .72})); ring.rotation.x = Math.PI / 2; ring.position.y = .04; group.add(ring);
  root.add(group); lootSpawns.push({group, position: group.position, label, kind: 'ammo', amount: 6, collected: false});
}

function addHouse(root, colliders, doors, lights, lootSpawns, x, z, w, d, rotation, terrainHeight, toWorld, m, label) {
  const p = toWorld(x, z), y = terrainHeight(x, z), g = new THREE.Group(); g.name = `R01 ${label}`; g.position.set(p.x, y, p.z); g.rotation.y = rotation;
  shellWalls(g, w, 3.2, d, label.includes('azul') ? m.blue : m.plaster, [{center: 0, width: 1.3}]);
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, .28, d + 1.1), m.concrete); foundation.position.y = .14; foundation.receiveShadow = true; g.add(foundation);
  addFloor(g, w - .5, d - .5, m.wood, .3);
  const roofA = new THREE.Mesh(new THREE.BoxGeometry(w + 1.8, .18, d * .72), m.roofRust); roofA.position.set(0, 3.65, -d * .21); roofA.rotation.z = -.47; roofA.castShadow = true; g.add(roofA);
  const roofB = new THREE.Mesh(new THREE.BoxGeometry(w + 1.8, .18, d * .72), m.roofRust); roofB.position.set(0, 3.65, d * .21); roofB.rotation.z = .47; roofB.castShadow = true; g.add(roofB);
  const porch = new THREE.Mesh(new THREE.BoxGeometry(Math.min(7, w * .52), .18, 2.15), m.wood); porch.position.set(0, .62, d / 2 + 1.2); porch.receiveShadow = true; g.add(porch);
  for (const px of [-Math.min(3, w * .22), Math.min(3, w * .22)]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, 2.35, 8), m.wood); post.position.set(px, 1.7, d / 2 + 1.75); post.castShadow = true; g.add(post); }
  addWindow(g, -w * .23, 1.85, d / 2 + .035, 1.45, 1.05, m.glass, m.wood);
  addWindow(g, w * .23, 1.85, d / 2 + .035, 1.45, 1.05, m.glass, m.wood);
  addWindow(g, -w / 2 - .035, 1.85, 0, 1.25, 1.0, m.glass, m.wood, Math.PI / 2);
  addDoor(g, doors, colliders, 'Entrada ' + label, 'Entrar na construção', 0, d / 2 + .06, 1.15, 2.25, m.wood, toWorld(x, z - d / 2), .86, 1.15);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(.72, 1.25, .72), m.brick); chimney.position.set(w * .25, 4.1, -d * .15); chimney.castShadow = true; g.add(chimney);
  addInteriorFurniture(g, w, d, m, label);
  addInteriorLight(g, lights, 0, 2.4, 0, 0xffd4a0, 3.5);
  addAmbientLootMarker(root, lootSpawns, toWorld(x + .8, z - .2), terrainHeight(x + .8, z - .2), 'suprimentos domésticos');
  root.add(g); addPerimeterColliders(colliders, x, z, w, d, [{center: 0, width: 1.3}], toWorld);
}

function addGasStation(root, colliders, doors, lights, lootSpawns, x, z, terrainHeight, toWorld, m) {
  const p = toWorld(x, z), y = terrainHeight(x, z), g = new THREE.Group(); g.name = 'R01 Posto Aurora e Oficina'; g.position.set(p.x, y, p.z);
  shellWalls(g, 18, 4.1, 11, m.plaster, [{center: 5.5, width: 1.3}], 0, 2.6);
  addFloor(g, 17.5, 10.5, m.concrete, .03, 0, 2.6);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(18.2, .34, 11.2), m.yellow); stripe.position.set(0, 3.2, 2.6); g.add(stripe);
  addWindow(g, -5.5, 2.1, 8.1, 3.2, 1.25, m.glass, m.frame);
  addWindow(g, 0, 2.1, 8.1, 2.4, 1.25, m.glass, m.frame);
  addDoor(g, doors, colliders, 'Porta da loja', 'Entrar na loja do posto', 5.5, 8.1, 1.3, 2.45, m.dark, toWorld(x + 5.5, z - 8.1), 1.0, 1.3);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(24, .32, 14), m.roof); canopy.position.set(0, 5.0, -7.4); canopy.castShadow = true; g.add(canopy);
  for (const cx of [-9.5, 9.5]) for (const cz of [-12.5, -2.3]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, 5, 10), m.frame); col.position.set(cx, 2.5, cz); col.castShadow = true; g.add(col); }
  for (const px of [-5.5, 5.5]) { const pump = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.5, .65), m.red); pump.position.set(px, .75, -7.1); pump.castShadow = true; g.add(pump); const hose = new THREE.Mesh(new THREE.TorusGeometry(.42, .035, 6, 14, Math.PI), m.dark); hose.rotation.z = Math.PI / 2; hose.position.set(px + .55, 1.1, -7.1); g.add(hose); }
  shellWalls(g, 12, 4.5, 9, m.brick, [{center: -3, width: 4.2}, {center: 3, width: 4.2}], 15, 1.5);
  addFloor(g, 11.5, 8.5, m.concrete, .04, 15, 1.5);
  for (const bx of [12, 18]) addDoor(g, doors, colliders, 'Porta da oficina', 'Abrir baia mecânica', bx - 15, 6.05, 4.2, 3.4, m.dark, toWorld(x + bx, z - 1.5 - 4.5), .95, 4.2);
  addCounter(g, -2.5, 1.1, 2.8, m.wood); addInteriorWorkbench(g, 14, 2.0, m);
  addInteriorLight(g, lights, 0, 3.3, 2.6, 0xffd09b, 5.5); addInteriorLight(g, lights, 15, 3.4, 1.5, 0xffc483, 5.0);
  addAmbientLootMarker(root, lootSpawns, toWorld(x - 2.5, z + 2.6 + 1.1), terrainHeight(x - 2.5, z + 2.6 + 1.1), 'caixa do balcão');
  root.add(g); addPerimeterColliders(colliders, x, z + 2.6, 18, 11, [{center: 5.5, width: 1.3}], toWorld); addPerimeterColliders(colliders, x + 15, z + 1.5, 12, 9, [{center: -3, width: 4.2}, {center: 3, width: 4.2}], toWorld);
}

function addWarehouse(root, colliders, doors, lights, lootSpawns, x, z, w, d, terrainHeight, toWorld, m) {
  const p = toWorld(x, z), y = terrainHeight(x, z), g = new THREE.Group(); g.name = 'R01 Galpão Industrial Aurora'; g.position.set(p.x, y, p.z);
  shellWalls(g, w, 5.4, d, m.roof, [{center: -w * .3, width: 7.2}, {center: 0, width: 7.2}, {center: w * .3, width: 7.2}]);
  addFloor(g, w - 1, d - 1, m.concrete, .05);
  for (let px = -w / 2 + 4; px < w / 2; px += 6) { const rib = new THREE.Mesh(new THREE.BoxGeometry(.16, 5.2, d + .22), m.frame); rib.position.set(px, 2.7, 0); rib.castShadow = true; g.add(rib); }
  const roofA = new THREE.Mesh(new THREE.BoxGeometry(w + 1, .2, d * .58), m.roofRust); roofA.position.set(0, 5.7, -d * .18); roofA.rotation.z = -.24; roofA.castShadow = true; g.add(roofA);
  const roofB = new THREE.Mesh(new THREE.BoxGeometry(w + 1, .2, d * .58), m.roofRust); roofB.position.set(0, 5.7, d * .18); roofB.rotation.z = .24; roofB.castShadow = true; g.add(roofB);
  for (const dx of [-w * .3, 0, w * .3]) { addDoor(g, doors, colliders, 'Doca do galpão', 'Abrir acesso da doca', dx, d / 2 + .08, 7.2, 4.2, m.dark, toWorld(x + dx, z - d / 2), 2.8, 7.2); const header = new THREE.Mesh(new THREE.BoxGeometry(7.5, .25, .25), m.yellow); header.position.set(dx, 4.35, d / 2 + .18); g.add(header); }
  const dock = new THREE.Mesh(new THREE.BoxGeometry(w + 5, .45, 3.6), m.concrete); dock.position.set(0, .26, d / 2 + 2.1); dock.receiveShadow = true; g.add(dock);
  for (const dx of [-w * .34, -w * .1, w * .14, w * .38]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.16, 2.4, .16), m.yellow); post.position.set(dx, 1.2, d / 2 + 3.6); g.add(post); }
  addInteriorRacks(g, w, d, m); addInteriorWorkbench(g, -w * .28, -d * .18, m);
  addInteriorLight(g, lights, -10, 4.2, 0, 0xffd19c, 10); addInteriorLight(g, lights, 10, 4.2, 0, 0xffd19c, 10);
  addAmbientLootMarker(root, lootSpawns, toWorld(x - 8, z + 2), terrainHeight(x - 8, z + 2), 'caixa técnica do galpão');
  root.add(g); addPerimeterColliders(colliders, x, z, w, d, [{center: -w * .3, width: 7.2}, {center: 0, width: 7.2}, {center: w * .3, width: 7.2}], toWorld);
}

function addStorageShed(root, colliders, doors, x, z, w, d, terrainHeight, toWorld, m) {
  const p = toWorld(x, z), y = terrainHeight(x, z), g = new THREE.Group(); g.name = 'R01 Depósito técnico'; g.position.set(p.x, y, p.z);
  shellWalls(g, w, 3.4, d, m.brick, [{center: -w * .28, width: 3.6}, {center: w * .28, width: 3.6}]);
  addFloor(g, w - .5, d - .5, m.concrete, .03);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, .22, d + 1.2), m.roofRust); roof.position.y = 3.55; roof.rotation.z = .08; roof.castShadow = true; g.add(roof);
  for (const dx of [-w * .28, w * .28]) addDoor(g, doors, colliders, 'Porta do depósito', 'Abrir depósito técnico', dx, d / 2 + .08, 3.6, 2.55, m.dark, toWorld(x + dx, z - d / 2), 1.7, 3.6);
  root.add(g); addPerimeterColliders(colliders, x, z, w, d, [{center: -w * .28, width: 3.6}, {center: w * .28, width: 3.6}], toWorld);
}

function addMilitaryCheckpoint(root, colliders, doors, lights, lootSpawns, x, z, terrainHeight, toWorld, m) {
  const p = toWorld(x, z), y = terrainHeight(x, z), g = new THREE.Group(); g.name = 'R01 Instalação militar — guarita'; g.position.set(p.x, y, p.z);
  shellWalls(g, 8, 3.1, 6, m.dark, [{center: 0, width: 1.1}]);
  addFloor(g, 7.5, 5.5, m.concrete, .03);
  addWindow(g, -2.1, 1.8, 3.035, 1.45, 1.05, m.glass, m.frame);
  addWindow(g, 2.1, 1.8, 3.035, 1.45, 1.05, m.glass, m.frame);
  addDoor(g, doors, colliders, 'Entrada da guarita', 'Entrar na guarita militar', 0, 3.06, 1.1, 2.25, m.yellow, toWorld(x, z - 3), .82, 1.1);
  addCounter(g, 1.7, -.8, 2.4, m.wood);
  addInteriorWorkbench(g, -1.7, -1.0, m);
  addInteriorLight(g, lights, 0, 2.45, 0, 0xb9d7e5, 4.2);
  addAmbientLootMarker(root, lootSpawns, toWorld(x + 1.8, z + .2), terrainHeight(x + 1.8, z + .2), 'rádio da guarita');
  root.add(g); addPerimeterColliders(colliders, x, z, 8, 6, [{center: 0, width: 1.1}], toWorld);
  addWatchTower(root, colliders, x + 13, z + 2, terrainHeight, toWorld, m);
  addFenceLine(root, x - 13, z + 1, 22, 0, terrainHeight, toWorld, m);
  addMilitaryDepot(root, colliders, doors, lights, lootSpawns, x, z + 12, terrainHeight, toWorld, m);
  addMilitaryCover(root, colliders, x, z - 8, terrainHeight, toWorld, m);
}

function addMilitaryDepot(root, colliders, doors, lights, lootSpawns, x, z, terrainHeight, toWorld, m) {
  const p = toWorld(x, z), y = terrainHeight(x, z), g = new THREE.Group(); g.name = 'R01 Instalação militar — depósito técnico'; g.position.set(p.x, y, p.z);
  shellWalls(g, 7, 3.2, 5, m.brick, [{center: 0, width: 1.2}]);
  addFloor(g, 6.5, 4.5, m.concrete, .03);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(8, .22, 6), m.roofRust); roof.position.y = 3.35; roof.rotation.z = .04; roof.castShadow = true; g.add(roof);
  addDoor(g, doors, colliders, 'Porta do depósito militar', 'Abrir depósito militar', 0, 2.56, 1.2, 2.35, m.yellow, toWorld(x, z - 2.5), .95, 1.2);
  addInteriorRacks(g, 6.2, 4.2, m);
  addInteriorLight(g, lights, 0, 2.45, 0, 0xb9d7e5, 4.5);
  addAmbientLootMarker(root, lootSpawns, toWorld(x - 1.6, z + .3), terrainHeight(x - 1.6, z + .3), 'suprimentos do depósito militar');
  root.add(g); addPerimeterColliders(colliders, x, z, 7, 5, [{center: 0, width: 1.2}], toWorld);
}

function addMilitaryCover(root, colliders, x, z, terrainHeight, toWorld, m) {
  const cover = new THREE.Group(); cover.name = 'R01 Instalação militar — cobertura do acesso';
  for (const dx of [-3.2, 0, 3.2]) {
    const p = toWorld(x + dx, z), y = terrainHeight(x + dx, z);
    const block = new THREE.Mesh(new THREE.BoxGeometry(2.5, .82, .72), m.concrete); block.position.set(p.x, y + .41, p.z); block.rotation.y = dx === 0 ? 0 : (dx < 0 ? -.08 : .08); block.castShadow = true; block.receiveShadow = true; cover.add(block);
    colliders.push({x: p.x, z: p.z, w: 2.5, d: .72, region: true, architecture: true});
  }
  root.add(cover);
}

function addWatchTower(root, colliders, x, z, terrainHeight, toWorld, m) {
  const p = toWorld(x, z), y = terrainHeight(x, z), g = new THREE.Group(); g.name = 'R01 Instalação militar — torre'; g.position.set(p.x, y, p.z);
  for (const [dx, dz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.22, 6.2, .22), m.frame); post.position.set(dx, 3.1, dz); post.castShadow = true; g.add(post); }
  const platform = new THREE.Mesh(new THREE.BoxGeometry(4.4, .22, 4.4), m.wood); platform.position.y = 5.75; platform.castShadow = true; g.add(platform);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.5, 4), m.roofRust); roof.position.y = 8.1; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(.25, .4, .25), m.yellow); beacon.position.y = 7.25; g.add(beacon);
  root.add(g); colliders.push({x: p.x, z: p.z, w: 4.6, d: 4.6, region: true, architecture: true});
}

function addWindow(group, x, y, z, w, h, glass, frame, rotation = 0) {
  const win = new THREE.Mesh(new THREE.BoxGeometry(w, h, .08), glass); win.position.set(x, y, z); win.rotation.y = rotation; group.add(win);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + .18, .11, .13), frame); top.position.set(x, y + h / 2, z); top.rotation.y = rotation; group.add(top);
  const bottom = top.clone(); bottom.position.y = y - h / 2; group.add(bottom);
}

function addFenceLine(root, x, z, length, rotation, terrainHeight, toWorld, m) {
  const p = toWorld(x, z), y = terrainHeight(x, z), g = new THREE.Group(); g.name = 'R01 cerca da vila'; g.position.set(p.x, y, p.z); g.rotation.y = rotation;
  const posts = Math.max(2, Math.floor(length / 8));
  for (let i = 0; i <= posts; i++) { const post = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.45, .14), m.wood); post.position.set(-length / 2 + i * length / posts, .72, 0); post.castShadow = true; g.add(post); }
  for (const yy of [.45, 1.05]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(length, .075, .075), m.wood); rail.position.y = yy; rail.castShadow = true; g.add(rail); }
  root.add(g);
}

function localCollider(p, w, d) { return {x: p.x, z: p.z, w, d, region: true, architecture: true}; }
