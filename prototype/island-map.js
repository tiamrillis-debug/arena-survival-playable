import * as THREE from 'three';
import {GLTFLoader} from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
import {createRegionTerrain} from './region-terrain.js';
import {createRegionArchitecture} from './region-architecture.js';

// Blockout data remains in the documented southwest-origin, meter-based coordinate system.
// Convert to the prototype's local convention (north is -Z, camera yaw 0 points north).
const world = (x, z) => new THREE.Vector3(x - 5000, 0, 5000 - z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function grassTiledTexture(seed) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); let n = seed >>> 0;
  const rand = () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
  g.fillStyle = '#3f6738'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512, y = rand() * 512, r = 3 + rand() * 18;
    g.fillStyle = rand() > .5 ? 'rgba(112,145,65,.28)' : 'rgba(25,62,35,.24)';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 1500; i++) {
    const x = rand() * 512, y = rand() * 512, h = 4 + rand() * 16;
    g.strokeStyle = rand() > .52 ? 'rgba(159,191,91,.72)' : 'rgba(30,83,42,.76)';
    g.lineWidth = .7 + rand() * 1.6; g.beginPath();
    g.moveTo(x, y + h); g.lineTo(x + (rand() - .5) * 6, y); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function tiledTexture(base, seed, detail = '#6f8a4c') {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); let n = seed >>> 0;
  const rand = () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1900; i++) {
    const x = rand() * 256, y = rand() * 256, a = .035 + rand() * .13;
    g.fillStyle = `rgba(${rand() > .5 ? 255 : 0},${rand() > .45 ? 255 : 30},${rand() > .5 ? 210 : 20},${a})`;
    g.fillRect(x, y, 1 + rand() * 4, 1 + rand() * 4);
  }
  g.strokeStyle = detail; g.globalAlpha = .42; g.lineWidth = 1;
  for (let i = 0; i < 250; i++) {
    const x = rand() * 256, y = rand() * 256, h = 2 + rand() * 7;
    g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + (rand() - .5) * 3, y); g.stroke();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; return t;
}

export function createIslandMap(scene, {manifest, pois, sectors, roads}) {
  const root = new THREE.Group();
  root.name = 'Ilha de Várzea — visual pass 1.1';
  const grassTexture = new THREE.TextureLoader().load(new URL('./assets/grass-field.png', document.baseURI).href); grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping; grassTexture.repeat.set(900, 900); grassTexture.colorSpace = THREE.SRGBColorSpace; grassTexture.anisotropy = 8;
  const dirtTexture = tiledTexture('#665c46', 9017, '#9a865a'); dirtTexture.repeat.set(18, 42);
  const roadTexture = tiledTexture('#4e5148', 2011, '#777766'); roadTexture.repeat.set(10, 32);
  const mats = {
    grass: new THREE.MeshStandardMaterial({map: grassTexture, color: 0xffffff, vertexColors: true, roughness: .96}),
    // A água cobre 18 km; o material iluminado podia ficar quase preto sob neblina/sombra.
    ocean: new THREE.MeshBasicMaterial({color: 0x2f8190, transparent: true, opacity: .86, side: THREE.DoubleSide, depthWrite: false}),
    river: new THREE.MeshStandardMaterial({color: 0x3c8994, roughness: .12, metalness: .12, transparent: true, opacity: .86}),
    riverBank: new THREE.MeshStandardMaterial({map: dirtTexture, color: 0xc3ae78, roughness: 1}),
    road: new THREE.MeshStandardMaterial({map: roadTexture, color: 0xaaa98b, roughness: 1}),
    secondary: new THREE.MeshStandardMaterial({map: roadTexture, color: 0x8f8c70, roughness: 1}),
    roof: new THREE.MeshStandardMaterial({color: 0x4a4039, roughness: .9}),
    concrete: new THREE.MeshStandardMaterial({color: 0x96978b, roughness: .92}),
    glass: new THREE.MeshStandardMaterial({color: 0x45747b, roughness: .22, metalness: .18}),
    trunk: new THREE.MeshStandardMaterial({color: 0x4b3826, roughness: 1}),
    leaves: new THREE.MeshStandardMaterial({color: 0x2f6338, roughness: 1}),
    leavesLight: new THREE.MeshStandardMaterial({color: 0x4d8245, roughness: 1}),
    industrial: new THREE.MeshStandardMaterial({color: 0x68746f, roughness: .78, metalness: .12}),
    sand: new THREE.MeshStandardMaterial({map: dirtTexture, color: 0xc7b47f, roughness: 1}),
    highlight: new THREE.MeshStandardMaterial({color: 0xcea35b, roughness: .7, emissive: 0x241507})
  };
  const poiById = new Map(pois.map(p => [p.id, p]));
  const toWorld = (x, z) => world(x, z);
  const terrainHeight = (x, z) => {
    const dx = (x - 5000) / 4950, dz = (z - 5000) / 4800, radius = Math.sqrt(dx * dx + dz * dz), edge = 1 - radius;
    if (edge < 0) return -14;
    let h = 3 + Math.min(15, edge * 180);
    const hills = [[2600,7600,155,980],[4200,8500,95,720],[9000,9000,115,700],[7900,2600,48,850],[6800,1500,25,900],[3700,2200,35,900]];
    for (const [cx, cz, peak, r] of hills) { const d = Math.hypot(x - cx, z - cz); h += peak * Math.exp(-(d * d) / (2 * r * r)); }
    h += 7 * Math.sin(x * .0011 + z * .0004) + 5 * Math.sin(z * .0014 - x * .0005);
    return clamp(h, 0, 360);
  };
  const pos = (x, z, y = terrainHeight(x, z)) => { const p = toWorld(x, z); p.y = y; return p; };

  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(18000, 18000), mats.ocean);
  ocean.rotation.x = -Math.PI / 2; ocean.position.y = -1.8; ocean.renderOrder = -10; ocean.receiveShadow = false; root.add(ocean);
  const n = 96, geo = new THREE.PlaneGeometry(10000, 10000, n, n), pa = geo.attributes.position, colors = [];
  for (let i = 0; i < pa.count; i++) {
    const wx = pa.getX(i), wz = -pa.getY(i), x = wx + 5000, z = 5000 - wz, h = terrainHeight(x, z);
    pa.setZ(i, h);
    const edge = 1 - Math.hypot((x - 5000) / 4950, (z - 5000) / 4800);
    const c = edge < .025 ? new THREE.Color(0xb7a47a) : new THREE.Color(0x789457);
    const forest = (x > 1500 && x < 4000 && z > 6200) || (x > 6400 && x < 9000 && z < 3600);
    if (forest && edge > .05) c.lerp(new THREE.Color(0x416438), .45);
    if (h > 80) c.lerp(new THREE.Color(0x766b4f), Math.min(.42, h / 600));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, mats.grass); land.rotation.x = -Math.PI / 2; land.receiveShadow = true; root.add(land);

  const riverPts = [[3000,9300],[3500,8000],[3900,6900],[4500,6100],[5000,5200],[5250,4050],[5900,3150],[6650,2250],[7000,1000]];
  addRibbon(root, riverPts, 34, mats.riverBank, .15, terrainHeight, toWorld);
  addRibbon(root, riverPts, 22, mats.river, 2.6, terrainHeight, toWorld);
  for (const rd of roads.roads) {
    const a = poiById.get(rd.from_poi), b = poiById.get(rd.to_poi); if (!a || !b) continue;
    const ax = a.center.x, az = a.center.z, bx = b.center.x, bz = b.center.z;
    const mx = (ax + bx) / 2 + (bz - az) * .055, mz = (az + bz) / 2 - (bx - ax) * .055;
    const pts = [[ax, az], [mx, mz], [bx, bz]], width = rd.width_m / 2;
    addRibbon(root, pts, width + 2.5, mats.riverBank, .42, terrainHeight, toWorld);
    addRibbon(root, pts, width, rd.class === 'primary' ? mats.road : mats.secondary, .75, terrainHeight, toWorld);
  }

  // Fase 1 — Setor Aurora: módulo independente de 1 km², sobreposto ao mapa global.
  // O terreno distante, POIs existentes e os sistemas do protótipo continuam intactos.
  const regionState = createRegionTerrain(root, terrainHeight, toWorld, mats);
  const architectureState = createRegionArchitecture(root, terrainHeight, toWorld, mats);

  addVegetation(root, terrainHeight, toWorld, pois, mats, 41029);
  const buildingColliders = [...regionState.colliders, ...architectureState.colliders];
  for (const poi of pois) {
    const x = poi.center.x, z = poi.center.z, p = toWorld(x, z), baseY = terrainHeight(x, z);
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 1.2, 16), mats.highlight); marker.position.set(p.x, baseY + .6, p.z); root.add(marker);
    addLandmark(root, poi, p, baseY, mats);
    const type = poi.poi_type, count = type === 'urban_city' ? 17 : (type === 'industrial_logistics' || type === 'airport' ? 9 : (type === 'agricultural' || type === 'coastal_village' ? 7 : 4));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (poi.id.charCodeAt(5) || 0) * .08, radius = (type === 'urban_city' ? 95 : 65) + ((i % 3) * 22);
      const bx = x + Math.cos(angle) * radius, bz = z + Math.sin(angle) * radius, bp = toWorld(bx, bz), h = terrainHeight(bx, bz);
      const w = type === 'industrial_logistics' || type === 'airport' ? 34 : 15 + (i % 3) * 4, d = type === 'industrial_logistics' || type === 'airport' ? 25 : 13 + (i % 2) * 4, bh = type === 'urban_city' ? 12 + (i % 4) * 4 : (type === 'industrial_logistics' || type === 'airport' ? 9 : 6 + (i % 2) * 2);
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), type.includes('industrial') || type === 'airport' ? mats.industrial : mats.concrete);
      body.position.set(bp.x, h + bh / 2, bp.z); body.castShadow = true; body.receiveShadow = true; root.add(body);
      addWindows(root, bp.x, h, bp.z, w, d, bh, mats);
      if (!['airport', 'industrial_logistics', 'energy_utility'].includes(type)) { const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * .78, Math.max(3, bh * .34), 4), mats.roof); roof.position.set(bp.x, h + bh + Math.max(1, bh * .17), bp.z); roof.rotation.y = Math.PI / 4; root.add(roof); }
      buildingColliders.push({x: bp.x, z: bp.z, w: w + 2, d: d + 2});
    }
    if (type === 'airport') { const runway = new THREE.Mesh(new THREE.BoxGeometry(70, .22, 1500), mats.road); runway.position.set(p.x, baseY + .18, p.z); root.add(runway); for (let i = -8; i <= 8; i++) { const stripe = new THREE.Mesh(new THREE.BoxGeometry(2, .25, 32), mats.sand); stripe.position.set(p.x, baseY + .33, p.z + i * 82); root.add(stripe); } }
    if (type === 'river_crossing') { const bridge = new THREE.Mesh(new THREE.BoxGeometry(120, .9, 18), mats.concrete); bridge.position.set(p.x, baseY + 5, p.z); bridge.castShadow = true; root.add(bridge); }
  }
  scene.add(root);
  return {root, terrainHeight, buildingColliders, poiById, sectors, manifest, region: regionState, architecture: architectureState};
}

function addVegetation(root, terrainHeight, toWorld, pois, mats, seed) {
  const rng = seeded(seed), dummy = new THREE.Object3D();
  const treeA = new THREE.InstancedMesh(new THREE.CylinderGeometry(.7, 1.3, 9, 6), mats.trunk, 220);
  const treeB = new THREE.InstancedMesh(new THREE.ConeGeometry(5.5, 15, 7), mats.leaves, 220);
  const treeC = new THREE.InstancedMesh(new THREE.ConeGeometry(3.9, 10, 7), mats.leavesLight, 220);
  let count = 0;
  while (count < 220) {
    const x = 300 + rng() * 9400, z = 300 + rng() * 9400;
    const region = (x < 4200 && z > 6100) || (x > 6200 && z < 3600) || (x > 7000 && z > 7600) || (x < 1800 && z < 3000);
    if (!region || terrainHeight(x, z) < 3 || pois.some(p => Math.hypot(x - p.center.x, z - p.center.z) < 260)) continue;
    const y = terrainHeight(x, z), p = toWorld(x, z), sc = .7 + rng() * .9;
    dummy.position.set(p.x, y + 4.5, p.z); dummy.rotation.y = rng() * 6.28; dummy.scale.setScalar(sc); dummy.updateMatrix(); treeA.setMatrixAt(count, dummy.matrix);
    dummy.position.y = y + 12; dummy.scale.setScalar(.65 + rng() * .75); dummy.updateMatrix(); treeB.setMatrixAt(count, dummy.matrix);
    dummy.position.y = y + 10.7; dummy.scale.setScalar(.7 + rng() * .7); dummy.updateMatrix(); treeC.setMatrixAt(count, dummy.matrix); count++;
  }
  treeA.count = treeB.count = treeC.count = count; treeA.instanceMatrix.needsUpdate = treeB.instanceMatrix.needsUpdate = treeC.instanceMatrix.needsUpdate = true; root.add(treeA, treeB, treeC);

  // Fallback procedural: permanece ativo para manter cobertura em caso de falha de rede/asset.
  const rockMat = new THREE.MeshStandardMaterial({color: 0x65675b, roughness: .96, vertexColors: true});
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rockMat, 300); count = 0;
  while (count < 300) { const x = 180 + rng() * 9640, z = 180 + rng() * 9640, y = terrainHeight(x, z); if (y < 3 || pois.some(p => Math.hypot(x - p.center.x, z - p.center.z) < 150)) continue; const p = toWorld(x, z), sx = .18 + rng() * .9; dummy.position.set(p.x, y + sx * .34, p.z); dummy.rotation.set(rng() * .35, rng() * 6.28, rng() * .25); dummy.scale.set(sx, sx * (.55 + rng() * .7), sx * (.75 + rng() * .55)); dummy.updateMatrix(); rocks.setMatrixAt(count++, dummy.matrix); }
  rocks.instanceMatrix.needsUpdate = true; root.add(rocks);

  const bladeTexture = new THREE.TextureLoader().load(new URL('./assets/grass-blade.png', import.meta.url).href); bladeTexture.colorSpace = THREE.SRGBColorSpace; bladeTexture.anisotropy = 4;
  const bladeGeo = new THREE.PlaneGeometry(.72, 1, 1, 2); bladeGeo.translate(0, .5, 0);
  const bladeMat = new THREE.MeshStandardMaterial({map: bladeTexture, color: 0xffffff, transparent: true, alphaTest: .32, side: THREE.DoubleSide, roughness: 1});
  const bladeMatDark = new THREE.MeshStandardMaterial({map: bladeTexture, color: 0x71954a, transparent: true, alphaTest: .32, side: THREE.DoubleSide, roughness: 1});
  const grassA = new THREE.InstancedMesh(bladeGeo, bladeMat, 6000), grassB = new THREE.InstancedMesh(bladeGeo, bladeMatDark, 6000), grassCrossA = new THREE.InstancedMesh(bladeGeo, bladeMat, 6000), grassCrossB = new THREE.InstancedMesh(bladeGeo, bladeMatDark, 6000), groups = [[], [], [], []];
  for (let cluster = 0; cluster < 1200; cluster++) { const x = 180 + rng() * 9640, z = 180 + rng() * 9640, y = terrainHeight(x, z); if (y < 3 || pois.some(p => Math.hypot(x - p.center.x, z - p.center.z) < 180)) { cluster--; continue; } const blades = 4 + Math.floor(rng() * 7); for (let j = 0; j < blades; j++) { const bx = x + (rng() - .5) * 5.2, bz = z + (rng() - .5) * 5.2, by = terrainHeight(bx, bz), bp = toWorld(bx, bz); dummy.position.set(bp.x, by, bp.z); const sc = .62 + rng() * 1.25; dummy.rotation.set(0, rng() * 6.28, (rng() - .5) * .12); dummy.scale.set(sc, sc * (.8 + rng() * .55), sc); dummy.updateMatrix(); const idx = rng() > .42 ? 0 : 1; groups[idx].push(dummy.matrix.clone()); dummy.rotation.y += Math.PI / 2; dummy.updateMatrix(); groups[idx + 2].push(dummy.matrix.clone()); } }
  const meshes = [grassA, grassB, grassCrossA, grassCrossB]; for (let k = 0; k < meshes.length; k++) { meshes[k].count = Math.min(groups[k].length, 6000); for (let i = 0; i < meshes[k].count; i++) meshes[k].setMatrixAt(i, groups[k][i]); meshes[k].instanceMatrix.needsUpdate = true; root.add(meshes[k]); }

  // Prefabs reais do Quaternius: modelos próximos ao jogador, com escala normalizada e distribuição por bioma.
  loadExternalVegetation(root, terrainHeight, toWorld, pois, seed + 77);
}

function loadExternalVegetation(root, terrainHeight, toWorld, pois, seed) {
  const loader = new GLTFLoader(), base = new URL('./assets/vegetation/', import.meta.url).href;
  const specs = [
    ['tree', ['CommonTree_1.gltf', 'CommonTree_2.gltf'], 24, [15, 24], ['forest', 'edge']],
    ['bush', ['Bush_Common.gltf'], 32, [2.2, 4.6], ['field', 'edge']],
    ['fern', ['Fern_1.gltf'], 28, [1.1, 2.5], ['river', 'field']],
    ['plant', ['Plant_1_Big.gltf'], 36, [1.8, 3.8], ['field', 'river']],
    ['grass', ['Grass_Common_Tall.gltf', 'Grass_Wispy_Tall.gltf'], 70, [1.1, 2.4], ['field', 'edge']],
    ['rock', ['Pebble_Round_1.gltf', 'Rock_Medium_1.gltf'], 44, [.7, 2.5], ['field', 'edge', 'river']]
  ];
  const loaded = specs.map(([kind, files, amount, heights, biomes]) => Promise.all(files.map(file => loadPrefab(loader, base + file).catch(err => { console.warn('[vegetation] falha ao carregar', file, err); return null; }))).then(models => {
    const valid = models.filter(Boolean); if (!valid.length) return;
    const rng = seeded(seed + kind.length * 991), group = new THREE.Group(); group.name = `Quaternius ${kind}`; root.add(group);
    for (let i = 0; i < amount; i++) {
      let x, z, biome, tries = 0;
      do { x = 180 + rng() * 9640; z = 180 + rng() * 9640; biome = classifyBiome(x, z); tries++; } while (tries < 60 && (!biomes.includes(biome) || terrainHeight(x, z) < 3 || pois.some(p => Math.hypot(x - p.center.x, z - p.center.z) < (kind === 'tree' ? 270 : 150))));
      if (tries >= 60) continue;
      const y = terrainHeight(x, z), p = toWorld(x, z), source = valid[i % valid.length], item = source.clone(true), height = heights[0] + rng() * (heights[1] - heights[0]);
      item.scale.multiplyScalar(height / source.userData.normalizedHeight); item.position.set(p.x, y - source.userData.minY * item.scale.y, p.z); item.rotation.y = rng() * Math.PI * 2;
      item.traverse(o => { if (!o.isMesh) return; o.castShadow = kind === 'tree' || kind === 'bush'; o.receiveShadow = true; o.frustumCulled = true; }); group.add(item);
    }
  }));
  Promise.allSettled(loaded).then(() => { root.userData.externalVegetationLoaded = true; });
}

function loadPrefab(loader, url) {
  return new Promise((resolve, reject) => loader.load(url, gltf => {
    const model = gltf.scene; const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    model.userData.minY = box.min.y; model.userData.normalizedHeight = Math.max(size.y, .001); resolve(model);
  }, undefined, reject));
}

function classifyBiome(x, z) {
  if ((x > 2800 && x < 5400 && z > 6500) || (x > 6200 && x < 9000 && z < 3600) || (x > 7000 && z > 7600)) return 'forest';
  if (x < 2100 || z < 1700 || x > 8700 || z > 8600) return 'edge';
  if (Math.abs(x - (3000 + (z - 9300) * .55)) < 115) return 'river';
  return 'field';
}

function addWindows(root, x, y, z, w, d, h, mats) {
  const glassMat = mats.glass;
  for (const side of [-1, 1]) { const win = new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.2, w * .18), Math.max(1.2, h * .2), .06), glassMat); win.position.set(x + side * w * .22, y + h * .58, z - d / 2 - .035); root.add(win); }
  if (w > 20) { const door = new THREE.Mesh(new THREE.BoxGeometry(Math.min(3, w * .12), Math.min(5, h * .58), .08), mats.roof); door.position.set(x, y + Math.min(2.5, h * .29), z + d / 2 + .04); root.add(door); }
}

function addRibbon(root, points, halfWidth, material, yOffset, heightAt, toWorld) {
  const verts = [], inds = [], dense = [];
  for (let s = 0; s < points.length - 1; s++) for (let j = 0; j < 12; j++) { const t = j / 12, a = points[s], b = points[s + 1]; dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  dense.push(points.at(-1));
  for (let i = 0; i < dense.length; i++) { const [x, z] = dense[i], prev = dense[Math.max(0, i - 1)], next = dense[Math.min(dense.length - 1, i + 1)], dx = next[0] - prev[0], dz = next[1] - prev[1], len = Math.hypot(dx, dz) || 1, nx = -dz / len * halfWidth, nz = dx / len * halfWidth; for (const sign of [-1, 1]) { const xx = x + nx * sign, zz = z + nz * sign, p = toWorld(xx, zz); verts.push(p.x, heightAt(xx, zz) + yOffset, p.z); } if (i < dense.length - 1) { const k = i * 2; inds.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(inds); geo.computeVertexNormals(); const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; root.add(mesh);
}

function addLandmark(root, poi, p, y, m) {
  const g = new THREE.Group(); g.position.set(p.x, y, p.z); root.add(g);
  const box = (w, h, d, x, y0, z, mat) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y0, z); o.castShadow = true; g.add(o); };
  if (poi.poi_type === 'coastal_village') { const tower = new THREE.Mesh(new THREE.CylinderGeometry(7, 10, 48, 10), m.concrete); tower.position.y = 24; g.add(tower); const cap = new THREE.Mesh(new THREE.ConeGeometry(11, 12, 10), m.roof); cap.position.y = 54; g.add(cap); }
  else if (poi.poi_type === 'agricultural') { for (const x of [-25, 25]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 32, 16), m.industrial); s.position.set(x, 16, 0); g.add(s); const roof = new THREE.Mesh(new THREE.ConeGeometry(12, 9, 16), m.roof); roof.position.set(x, 36, 0); g.add(roof); } }
  else if (poi.poi_type === 'communications_highland') { for (let i = 0; i < 3; i++) box(.6, 48 - i * 5, .6, 0, 24 - i * 2, 0, m.industrial); }
  else if (poi.poi_type === 'airport') box(80, 8, 45, 0, 4, 80, m.glass);
  else if (poi.poi_type === 'river_crossing') box(130, 2, 18, 0, 7, 0, m.concrete);
  else if (poi.poi_type === 'quarry') for (let i = 0; i < 4; i++) { const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(22 + i * 4, 0), m.concrete); rock.position.set((i - 1.5) * 26, 12, 20); rock.castShadow = true; g.add(rock); }
}
function seeded(seed) { let x = seed >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
