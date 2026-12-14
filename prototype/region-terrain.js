import * as THREE from 'three';

const REGION = Object.freeze({minX: 4200, maxX: 5200, minZ: 5340, maxZ: 6340});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createRegionTerrain(root, terrainHeight, toWorld, mats) {
  const region = new THREE.Group();
  region.name = 'REGION_01 — Setor Aurora — terreno Fase 1';
  region.userData.bounds = {...REGION};
  region.userData.areaM2 = 1000000;
  region.userData.grid = {columns: 4, rows: 4, cellSize: 250};
  const colliders = [];

  const soil = new THREE.MeshStandardMaterial({map: mats.riverBank.map, color: 0x8f744e, roughness: 1});
  const field = new THREE.MeshStandardMaterial({map: mats.grass.map, color: 0x718c4d, roughness: 1});
  const mud = new THREE.MeshStandardMaterial({map: mats.riverBank.map, color: 0x5f5848, roughness: 1});
  const gravel = new THREE.MeshStandardMaterial({map: mats.secondary.map, color: 0x817765, roughness: 1});
  const asphalt = new THREE.MeshStandardMaterial({map: mats.road.map, color: 0x6a6c60, roughness: .96});
  const concrete = new THREE.MeshStandardMaterial({map: mats.road.map, color: 0x99958a, roughness: .93});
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

  // Visible but low-relief drainage ditches keep the farm edge from reading as a flat plane.
  addRibbon(region, [[4470, 6320], [4540, 6235], [4620, 6155], [4700, 6095]], 1.15, mud, -.12, terrainHeight, toWorld);
  addRibbon(region, [[4300, 5700], [4390, 5650], [4480, 5605]], .9, mud, -.10, terrainHeight, toWorld);

  // Small berms and concrete slabs provide early combat-readable cover without introducing buildings yet.
  addBerm(region, 4875, 5505, 72, 3.2, 0.9, gravel, terrainHeight, toWorld, colliders);
  addBerm(region, 5035, 5525, 58, 2.8, 0.75, gravel, terrainHeight, toWorld, colliders);
  addSlab(region, 5005, 5685, 92, 38, concrete, terrainHeight, toWorld);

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
  return {root: region, colliders, bounds: REGION, sectors: region.userData.sectors};
}

function addPatch(root, bounds, material, terrainHeight, toWorld, yOffset, subdivisions) {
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
  for (let i = 0; i < points.length - 1; i++) for (let j = 0; j < 8; j++) {
    const t = j / 8, a = points[i], b = points[i + 1]; dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  dense.push(points.at(-1));
  const verts = [], indices = [];
  for (let i = 0; i < dense.length; i++) {
    const [x, z] = dense[i], prev = dense[Math.max(0, i - 1)], next = dense[Math.min(dense.length - 1, i + 1)];
    const dx = next[0] - prev[0], dz = next[1] - prev[1], len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len * halfWidth, nz = dx / len * halfWidth;
    for (const sign of [-1, 1]) { const p = toWorld(x + nx * sign, z + nz * sign); verts.push(p.x, terrainHeight(x + nx * sign, z + nz * sign) + yOffset, p.z); }
    if (i < dense.length - 1) { const k = i * 2; indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(indices); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; mesh.frustumCulled = true; root.add(mesh);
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
