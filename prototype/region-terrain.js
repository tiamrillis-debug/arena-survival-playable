import * as THREE from 'three';

const REGION = Object.freeze({minX: 4200, maxX: 5200, minZ: 5340, maxZ: 6340});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createRegionTerrain(root, terrainHeight, toWorld, mats) {
  const region = new THREE.Group();
  region.name = 'REGION_01 — Setor Aurora — terreno Fase 1';
  region.userData.bounds = {...REGION};
  region.userData.splatTerrain = mats.splatTerrain === true;
  region.userData.areaM2 = 1000000;
  region.userData.grid = {columns: 4, rows: 4, cellSize: 250};
  const colliders = [];

  // Texturas da etapa 2 já trazem a cor; o tom aqui só diferencia cada piso.
  // polygonOffset faz a via vencer o terreno no teste de profundidade, sem piscar.
  const surface = (map, color, roughness) => new THREE.MeshStandardMaterial({map, color, roughness, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  const soil = surface(mats.riverBank.map, 0xd2bea0, 1);
  const field = surface(mats.grass.map, 0xc8d2b0, 1);
  const mud = surface(mats.riverBank.map, 0x8e8270, 1);
  const gravel = surface(mats.secondary.map, 0xc4bcae, 1);
  const asphalt = surface(mats.road.map, 0xffffff, .9);
  const concrete = surface(mats.road.map, 0xffffff, .93);
  concrete.color.setRGB(1.6, 1.58, 1.5);
  const marker = new THREE.MeshBasicMaterial({color: 0xb88a51, transparent: true, opacity: .12, depthWrite: false});

  // Ground-cover zones: subtle material changes define the planned sectors without a hard map seam.
  addPatch(region, [4208, 4442, 5960, 6328], field, terrainHeight, toWorld, .035, 8);
  addPatch(region, [4458, 4688, 5960, 6328], soil, terrainHeight, toWorld, .045, 8);
  addPatch(region, [4210, 4440, 5350, 5688], mud, terrainHeight, toWorld, .04, 8);
  addPatch(region, [4710, 5188, 5710, 5940], gravel, terrainHeight, toWorld, .045, 10);
  addPatch(region, [4460, 5188, 5350, 5688], concrete, terrainHeight, toWorld, .04, 10);

  // A faint sector grid is kept below the terrain surface as metadata/debug geometry, not as a gameplay wall.
  for (let i = 1; i < 4; i++) {
    addRibbon(region, [[4200 + i * 250, 5340], [4200 + i * 250, 6340]], .16, marker, .06, terrainHeight, toWorld);
    addRibbon(region, [[4200, 5340 + i * 250], [5200, 5340 + i * 250]], .16, marker, .06, terrainHeight, toWorld);
  }

  // Primary road: the navigable east-west spine connecting spawn, village, service area and military edge.
  addRibbon(region, [[4200, 5855], [4450, 5830], [4700, 5840], [4950, 5865], [5200, 5850]], 5.2, asphalt, .24, terrainHeight, toWorld);
  addRoadShoulders(region, [[4200, 5855], [4450, 5830], [4700, 5840], [4950, 5865], [5200, 5850]], 6.7, gravel, terrainHeight, toWorld);

  // North-south connector with a shallow military checkpoint approach.
  addRibbon(region, [[4780, 6340], [4765, 6170], [4750, 6000], [4700, 5840], [4685, 5660], [4665, 5480], [4650, 5340]], 4.1, asphalt, .25, terrainHeight, toWorld);
  addRoadShoulders(region, [[4780, 6340], [4765, 6170], [4750, 6000], [4700, 5840], [4685, 5660], [4665, 5480], [4650, 5340]], 5.45, gravel, terrainHeight, toWorld);

  // Farm lane and industrial access route are deliberately narrower and use different materials.
  addRibbon(region, [[4350, 6325], [4405, 6240], [4490, 6155], [4580, 6080]], 2.65, soil, .20, terrainHeight, toWorld);
  addRibbon(region, [[5200, 5740], [5080, 5750], [4960, 5780], [4870, 5820]], 3.1, concrete, .23, terrainHeight, toWorld);

  // Vila rural: malha de acesso com curvas suaves, ramais e largos de pedestres.
  // O traçado evita o aspecto de linhas soltas e conecta as casas a uma via legível.
  const villageLane = [[4208, 6320], [4235, 6280], [4285, 6240], [4345, 6210], [4415, 6188], [4485, 6168], [4545, 6138]];
  addRibbon(region, villageLane, 2.9, soil, .22, terrainHeight, toWorld);
  addRibbon(region, villageLane, 2.35, concrete, .28, terrainHeight, toWorld);
  addRoadShoulders(region, [[4280, 6245], [4320, 6200], [4380, 6165]], 3.45, gravel, terrainHeight, toWorld);
  addRibbon(region, [[4380, 6165], [4405, 6115], [4440, 6078]], 1.35, concrete, .29, terrainHeight, toWorld);
  addRibbon(region, [[4250, 6288], [4300, 6310], [4355, 6318]], 1.25, concrete, .29, terrainHeight, toWorld);

  // Visible but low-relief drainage ditches keep the farm edge from reading as a flat plane.
  addRibbon(region, [[4470, 6320], [4540, 6235], [4620, 6155], [4700, 6095]], 1.15, mud, -.12, terrainHeight, toWorld);
  addRibbon(region, [[4300, 5700], [4390, 5650], [4480, 5605]], .9, mud, -.10, terrainHeight, toWorld);

  // Small berms and concrete slabs provide early combat-readable cover without introducing buildings yet.
  addBerm(region, 4875, 5505, 72, 3.2, 0.9, gravel, terrainHeight, toWorld, colliders);
  addBerm(region, 5035, 5525, 58, 2.8, 0.75, gravel, terrainHeight, toWorld, colliders);
  addSlab(region, 5005, 5685, 92, 38, concrete, terrainHeight, toWorld);

  // Fase 1 — ambientação própria: cobertura curta e objetos de leitura por setor.
  const propMats = makePropMaterials();
  const ambientProps = [];
  const localLights = [];
  addBarrierLine(region, ambientProps, colliders, 4635, 5488, 3, 16, propMats.concrete, terrainHeight, toWorld);
  addBarrierLine(region, ambientProps, colliders, 4760, 5480, 2, -20, propMats.concrete, terrainHeight, toWorld);
  addPalletStack(region, ambientProps, 5015, 5730, 2, propMats.wood, propMats.dark, terrainHeight, toWorld);
  addPalletStack(region, ambientProps, 5090, 5755, 3, propMats.wood, propMats.dark, terrainHeight, toWorld);
  addBarrelCluster(region, ambientProps, 4442, 5803, propMats.barrel, terrainHeight, toWorld);
  addCrateCluster(region, ambientProps, 4285, 5485, propMats.crate, propMats.dark, terrainHeight, toWorld);
  addScrapPile(region, ambientProps, 4350, 5450, propMats.scrap, terrainHeight, toWorld);
  addLocalLighting(region, localLights, 4438, 5804, 0xffc27b, 1.15, 22, terrainHeight, toWorld, propMats);
  addLocalLighting(region, localLights, 5008, 5750, 0xffb56f, .9, 20, terrainHeight, toWorld, propMats);
  addLocalLighting(region, localLights, 4640, 5486, 0xb8d4df, .72, 24, terrainHeight, toWorld, propMats);
  region.userData.localLights = localLights;
  region.userData.ambientProps = ambientProps;
  const ambientVisibility = createAmbientVisibility(ambientProps, localLights);
  const ambientSectorGroups = groupAmbientTargetsBySector(region, ambientVisibility.targets);
  region.userData.visibilityTargetsBySector = ambientVisibility.sectorCounts;
  region.userData.ambientSectorGroups = ambientSectorGroups;
  region.userData.renderBudget = {
    sectorCellSizeM: 250,
    frustumCulling: true,
    ambientProps: ambientProps.length,
    localLights: localLights.length,
    dynamicLightShadows: false,
    ambientCullDistanceM: 420,
    ambientCullHysteresisM: 60,
    visibilityTargetsBySector: ambientVisibility.sectorCounts,
    ambientSectorGroups: Object.keys(ambientSectorGroups).length,
    streaming: 'ambient_distance_culling_only'
  };

  // Sector labels are metadata for later streaming and acceptance checks.
  region.userData.sectors = [
    ['R01_NW', 4200, 5950, 4450, 6340, 'vila rural'],
    ['R01_NC', 4450, 5950, 4700, 6340, 'fazenda'],
    ['R01_NE', 4700, 5950, 5200, 6340, 'mata e margem do rio'],
    ['R01_WC', 4200, 5700, 4450, 5950, 'estrada e posto'],
    ['R01_CC', 4450, 5700, 4700, 5950, 'cruzamento habitado'],
    ['R01_EC', 4700, 5700, 5200, 5950, 'área industrial'],
    ['R01_SW', 4200, 5340, 4450, 5700, 'terreno abandonado'],
    ['R01_SE', 4450, 5340, 5200, 5700, 'instalação militar']
  ].map(([id, minX, minZ, maxX, maxZ, identity]) => ({id, bounds: {minX, minZ, maxX, maxZ}, identity}));

  root.add(region);
  return {root: region, colliders, bounds: REGION, sectors: region.userData.sectors, ambientProps, localLights, ambientSectorGroups, updateAmbientVisibility: ambientVisibility.update, visibilityTargets: ambientVisibility.targets, visibilityTargetsBySector: ambientVisibility.sectorCounts};
}

function makePropMaterials() {
  return {
    concrete: new THREE.MeshStandardMaterial({color: 0x777c76, roughness: .96}),
    wood: new THREE.MeshStandardMaterial({color: 0x765238, roughness: .98}),
    crate: new THREE.MeshStandardMaterial({color: 0x8a633b, roughness: .94}),
    barrel: new THREE.MeshStandardMaterial({color: 0x4d5a55, roughness: .72, metalness: .3}),
    dark: new THREE.MeshStandardMaterial({color: 0x262c2a, roughness: .82, metalness: .18}),
    scrap: new THREE.MeshStandardMaterial({color: 0x4e514d, roughness: .88, metalness: .42})
  };
}

function propMesh(root, props, geometry, material, position, rotation = 0, name = 'objeto ambiental') {
  const mesh = new THREE.Mesh(geometry, material); mesh.position.copy(position); mesh.rotation.y = rotation; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = true; mesh.name = name; root.add(mesh); props.push(mesh); return mesh;
}

function addBarrierLine(root, props, colliders, x, z, count, rotation, material, terrainHeight, toWorld) {
  const spacing = 3.1, rad = rotation * Math.PI / 180, dx = Math.cos(rad) * spacing, dz = Math.sin(rad) * spacing;
  for (let i = 0; i < count; i++) {
    const cx = x + (i - (count - 1) / 2) * dx, cz = z + (i - (count - 1) / 2) * dz, p = toWorld(cx, cz), y = terrainHeight(cx, cz);
    const barrier = propMesh(root, props, new THREE.BoxGeometry(2.35, .82, .72), material, new THREE.Vector3(p.x, y + .41, p.z), -rad, 'barreira militar de concreto');
    barrier.userData.alwaysVisible = true;
    colliders.push({x: p.x, z: p.z, w: 2.5, d: 1.05, region: true, ambient: true});
  }
}

function addPalletStack(root, props, x, z, count, wood, dark, terrainHeight, toWorld) {
  for (let i = 0; i < count; i++) {
    const px = x + (i % 2) * 1.25, pz = z + Math.floor(i / 2) * .95, p = toWorld(px, pz), y = terrainHeight(px, pz);
    propMesh(root, props, new THREE.BoxGeometry(1.05, .16, .82), wood, new THREE.Vector3(p.x, y + .08 + Math.floor(i / 2) * .18, p.z), (i % 2) * .08, 'pallet de carga');
    for (const sx of [-.32, 0, .32]) propMesh(root, props, new THREE.BoxGeometry(.07, .15, .7), dark, new THREE.Vector3(p.x + sx, y + .18 + Math.floor(i / 2) * .18, p.z), (i % 2) * .08, 'travessa de pallet');
  }
}

function addBarrelCluster(root, props, x, z, material, terrainHeight, toWorld) {
  for (const [dx, dz, rot] of [[0, 0, 0], [1.05, .2, .15], [.35, 1.05, -.08]]) {
    const p = toWorld(x + dx, z + dz), y = terrainHeight(x + dx, z + dz);
    propMesh(root, props, new THREE.CylinderGeometry(.38, .42, .9, 12), material, new THREE.Vector3(p.x, y + .45, p.z), rot, 'barril metálico');
  }
}

function addCrateCluster(root, props, x, z, material, dark, terrainHeight, toWorld) {
  for (const [dx, dz, h] of [[0, 0, .45], [1.0, .1, .45], [.45, .92, .9]]) {
    const p = toWorld(x + dx, z + dz), y = terrainHeight(x + dx, z + dz);
    propMesh(root, props, new THREE.BoxGeometry(.9, h, .9), material, new THREE.Vector3(p.x, y + h / 2, p.z), (dx + dz) * .12, 'caixa de suprimentos');
    propMesh(root, props, new THREE.BoxGeometry(.94, .045, .94), dark, new THREE.Vector3(p.x, y + h + .025, p.z), (dx + dz) * .12, 'faixa da caixa');
  }
}

function addScrapPile(root, props, x, z, material, terrainHeight, toWorld) {
  for (let i = 0; i < 6; i++) {
    const dx = (i % 3) * .8, dz = Math.floor(i / 3) * .72, p = toWorld(x + dx, z + dz), y = terrainHeight(x + dx, z + dz), s = .45 + (i % 2) * .18;
    propMesh(root, props, new THREE.DodecahedronGeometry(s, 0), material, new THREE.Vector3(p.x, y + s * .55, p.z), i * .3, 'sucata metálica');
  }
}

function addLocalLighting(root, lights, x, z, color, intensity, distance, terrainHeight, toWorld, mats) {
  const p = toWorld(x, z), y = terrainHeight(x, z), pole = new THREE.Group();
  pole.position.set(p.x, y, p.z); pole.name = 'luminária local — Setor Aurora'; root.add(pole);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .11, 4.4, 8), mats.dark); post.position.y = 2.2; post.castShadow = true; pole.add(post);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(.72, .08, .08), mats.dark); arm.position.set(.28, 4.28, 0); pole.add(arm);
  const glowMat = new THREE.MeshStandardMaterial({color, emissive: color, emissiveIntensity: 2.1, roughness: .35});
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), glowMat); lamp.position.set(.62, 4.12, 0); lamp.frustumCulled = true; pole.add(lamp);
  const light = new THREE.PointLight(color, intensity, distance, 2); light.position.set(.62, 4.08, 0); light.castShadow = false; pole.add(light); lights.push(light);
}

function createAmbientVisibility(props, lights) {
  const targets = [];
  const sectorCounts = {};
  const addTarget = (object, x, z) => { const sectorId = sectorForLocalPosition(x, z); targets.push({object, x, z, sectorId}); if (sectorId) sectorCounts[sectorId] = (sectorCounts[sectorId] || 0) + 1; };
  for (const object of props) addTarget(object, object.position.x, object.position.z);
  for (const light of lights) { const object = light.parent; addTarget(object, object.position.x, object.position.z); }
  const hideDistance = 420, showDistance = 360, hideDistance2 = hideDistance * hideDistance, showDistance2 = showDistance * showDistance;
  const update = (playerX, playerZ) => {
    for (const target of targets) {
      if (target.object.userData.alwaysVisible) continue;
      const dx = target.x - playerX, dz = target.z - playerZ, d2 = dx * dx + dz * dz;
      if (target.object.visible ? d2 > hideDistance2 : d2 < showDistance2) target.object.visible = d2 <= hideDistance2;
    }
  };
  return {targets, update, sectorCounts};
}

function groupAmbientTargetsBySector(root, targets) {
  const groups = {};
  for (const target of targets) {
    if (!target.sectorId) continue;
    const group = groups[target.sectorId] ||= new THREE.Group();
    group.name = `ambientação ${target.sectorId}`;
    group.userData.sectorId = target.sectorId;
    if (!group.parent) { group.position.set(0, 0, 0); root.add(group); }
    group.add(target.object);
  }
  return groups;
}

function sectorForLocalPosition(localX, localZ) {
  const x = localX + 5000, z = 5000 - localZ;
  const col = Math.floor((x - REGION.minX) / 250), row = Math.floor((REGION.maxZ - z) / 250);
  if (col < 0 || col >= 4 || row < 0 || row >= 4) return null;
  return `R01_G${row + 1}${col + 1}`;
}

function addPatch(root, bounds, material, terrainHeight, toWorld, yOffset, subdivisions) {
  // Com o terreno em camadas (etapa 2), as zonas de solo vêm do próprio shader;
  // a sobreposição de malhas lisas causava faixas de cor chapada.
  if (root.userData.splatTerrain) return;
  const [minX, maxX, minZ, maxZ] = bounds;
  const verts = [], indices = [];
  for (let iz = 0; iz <= subdivisions; iz++) for (let ix = 0; ix <= subdivisions; ix++) {
    const x = minX + (maxX - minX) * ix / subdivisions;
    const z = minZ + (maxZ - minZ) * iz / subdivisions;
    const p = toWorld(x, z); verts.push(p.x, terrainHeight(x, z) + yOffset, p.z);
  }
  for (let iz = 0; iz < subdivisions; iz++) for (let ix = 0; ix < subdivisions; ix++) {
    const a = iz * (subdivisions + 1) + ix, b = a + 1, c = a + subdivisions + 1, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(indices); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; mesh.frustumCulled = true; root.add(mesh);
}

function addRibbon(root, points, halfWidth, material, yOffset, terrainHeight, toWorld) {
  const dense = [];
  // Um ponto a cada ~4 m: a via acompanha os triângulos de 15,6 m do terreno sem afundar.
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1], steps = Math.max(8, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
    for (let j = 0; j < steps; j++) { const t = j / steps; dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  dense.push(points.at(-1));
  const verts = [], indices = [], uvs = [];
  let travelled = 0;
  for (let i = 0; i < dense.length; i++) {
    const [x, z] = dense[i], prev = dense[Math.max(0, i - 1)], next = dense[Math.min(dense.length - 1, i + 1)];
    const dx = next[0] - prev[0], dz = next[1] - prev[1], len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len * halfWidth, nz = dx / len * halfWidth;
    if (i > 0) travelled += Math.hypot(x - dense[i - 1][0], z - dense[i - 1][1]);
    // UV em metros (1 repetição a cada 4 m) para a textura não esticar ao longo da via.
    for (const sign of [-1, 1]) { const p = toWorld(x + nx * sign, z + nz * sign); verts.push(p.x, terrainHeight(x + nx * sign, z + nz * sign) + yOffset, p.z); uvs.push((sign + 1) * halfWidth / 8, travelled / 4); }
    if (i < dense.length - 1) { const k = i * 2; indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(indices); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; mesh.frustumCulled = true; mesh.renderOrder = 1; root.add(mesh);
}

function addRoadShoulders(root, points, width, material, terrainHeight, toWorld) { addRibbon(root, points, width, material, .16, terrainHeight, toWorld); }

function addBerm(root, x, z, length, width, height, material, terrainHeight, toWorld, colliders) {
  const p = toWorld(x, z), y = terrainHeight(x, z);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), material);
  mesh.position.set(p.x, y + height / 2, p.z); mesh.rotation.y = .08; mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh);
  colliders.push({x: p.x, z: p.z, w: width + 1.2, d: length + 1.2, region: true});
}

function addSlab(root, x, z, width, depth, material, terrainHeight, toWorld) {
  const p = toWorld(x, z), y = terrainHeight(x, z);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, .16, depth), material);
  mesh.position.set(p.x, y + .08, p.z); mesh.receiveShadow = true; root.add(mesh);
}

export function isInsideRegion(x, z) { return x >= REGION.minX && x <= REGION.maxX && z >= REGION.minZ && z <= REGION.maxZ; }
