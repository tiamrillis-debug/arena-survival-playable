import * as THREE from 'three';

// Terreno topográfico original do Arena Survival. As coordenadas continuam em metros,
// com origem lógica no sudoeste e norte apontando para -Z no espaço local.
const world = (x, z) => new THREE.Vector3(x - 5000, 0, 5000 - z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gaussian = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) ** 2) / (2 * rx * rx) + ((z - cz) ** 2) / (2 * rz * rz)));

function terrainMask(x, z) {
  const main = 1 - Math.hypot((x - 4800) / 5000, (z - 4900) / 4200);
  const southwest = 1 - Math.hypot((x - 2100) / 1700, (z - 6900) / 1350);
  const southeast = 1 - Math.hypot((x - 8250) / 1850, (z - 6500) / 1500);
  const secondary = 1 - Math.hypot((x - 6150) / 1900, (z - 8500) / 1250);
  let mask = Math.max(main, southwest * .92, southeast * .9, secondary);
  // Baías e recortes costeiros impedem que o contorno fique oval ou artificial.
  mask -= .62 * gaussian(x, z, 6500, 6500, 780, 980);
  mask -= .54 * gaussian(x, z, 3350, 4050, 640, 850);
  mask -= .48 * gaussian(x, z, 7900, 3550, 650, 760);
  mask += .07 * Math.sin(x * .0021 + z * .0007) + .045 * Math.sin(z * .0032 - x * .0013);
  return mask;
}

const mountainHeight = (x, z) =>
  178 * gaussian(x, z, 2750, 2050, 650, 900) +
  215 * gaussian(x, z, 4050, 1750, 720, 880) +
  190 * gaussian(x, z, 5450, 2200, 760, 940) +
  150 * gaussian(x, z, 6800, 2700, 880, 980) +
  112 * gaussian(x, z, 7550, 4300, 900, 1050) +
  92 * gaussian(x, z, 3300, 4700, 1050, 1250) +
  120 * gaussian(x, z, 7550, 6200, 1000, 1150) +
  82 * gaussian(x, z, 4750, 7400, 1250, 1000) +
  74 * gaussian(x, z, 6150, 8500, 900, 700);

const valleyDepth = (x, z) =>
  26 * gaussian(x, z, 4700, 3900, 920, 2100) +
  22 * gaussian(x, z, 5850, 5350, 1150, 850) +
  18 * gaussian(x, z, 3900, 6500, 1200, 760);

const riverPath = [[3000, 1700], [3500, 2700], [4050, 3650], [4700, 4550], [5200, 5550], [5900, 6500], [6500, 7600]];
const riverBasin = (x, z) => riverPath.reduce((sum, [cx, cz]) => sum + 9 * gaussian(x, z, cx, cz, 150, 210), 0);

function heightAt(x, z) {
  const mask = terrainMask(x, z);
  if (mask < 0) return -14 + mask * 4;
  const land = smoothstep(0, .22, mask);
  const mountain = mountainHeight(x, z) * smoothstep(.08, .62, mask);
  const basin = valleyDepth(x, z) + riverBasin(x, z);
  const rolling = (6 * Math.sin(x * .00125 + z * .0006) + 4 * Math.sin(z * .0017 - x * .0008)) * land;
  return clamp(1.2 + land * 16 + mountain - basin + rolling, 0, 360);
}

function slopeAt(x, z) {
  const dx = (heightAt(x + 8, z) - heightAt(x - 8, z)) / 16;
  const dz = (heightAt(x, z + 8) - heightAt(x, z - 8)) / 16;
  return Math.atan(Math.hypot(dx, dz));
}

function terrainNormal(x, z) {
  const dx = (heightAt(x + 4, z) - heightAt(x - 4, z)) / 8;
  const dz = (heightAt(x, z + 4) - heightAt(x, z - 4)) / 8;
  return new THREE.Vector3(-dx, 1, -dz).normalize();
}

function terrainColor(height, slope, mask) {
  const color = mask < .08 || height < 5 ? new THREE.Color(0xb8a276) :
    height > 205 || slope > .68 ? new THREE.Color(0x706b62) :
    height > 125 ? new THREE.Color(0x66734e) :
    height > 65 ? new THREE.Color(0x718b55) : new THREE.Color(0x789957);
  const variation = Math.sin(height * .071 + mask * 38) * .035 + Math.sin(height * .19 + slope * 17) * .018;
  color.offsetHSL(variation * .22, variation * .55, variation);
  return color;
}

function makeTerrainBumpTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d'), image = ctx.createImageData(256, 256);
  let seed = 912731;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < image.data.length; i += 4) {
    const v = 112 + Math.floor(random() * 34);
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v; image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0); ctx.strokeStyle = '#9a9a9a'; ctx.globalAlpha = .28; ctx.lineWidth = 1;
  for (let i = 0; i < 180; i++) { const x = random() * 256, y = random() * 256; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + random() * 18 - 9, y + random() * 18 - 9); ctx.stroke(); }
  const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(28, 28); texture.anisotropy = 4; return texture;
}

function addRibbon(root, points, halfWidth, material, yOffset, heightAt, toWorld) {
  const verts = [], inds = [], dense = [];
  for (let s = 0; s < points.length - 1; s++) for (let j = 0; j < 12; j++) {
    const t = j / 12, a = points[s], b = points[s + 1];
    dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  dense.push(points.at(-1));
  for (let i = 0; i < dense.length; i++) {
    const [x, z] = dense[i], prev = dense[Math.max(0, i - 1)], next = dense[Math.min(dense.length - 1, i + 1)];
    const dx = next[0] - prev[0], dz = next[1] - prev[1], len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len * halfWidth, nz = dx / len * halfWidth;
    for (const sign of [-1, 1]) { const p = toWorld(x + nx * sign, z + nz * sign); verts.push(p.x, heightAt(x + nx * sign, z + nz * sign) + yOffset, p.z); }
    if (i < dense.length - 1) { const k = i * 2; inds.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(inds); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; mesh.renderOrder = 2; root.add(mesh); return mesh;
}

function addLake(root, x, z, width, depth, y, material, toWorld) {
  const p = toWorld(x, z), lake = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  lake.rotation.x = -Math.PI / 2; lake.position.set(p.x, y, p.z); lake.renderOrder = 3; root.add(lake); return lake;
}

// Imagem topográfica do relevo usada pelo minimapa: sombreamento por altitude,
// curvas de nível a cada 25 m, rios, lago e água costeira.
async function buildMinimapCanvas(size = 512, sampleHeight = heightAt) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), image = ctx.createImageData(size, size), data = image.data;
  const grid = size + 1, heights = new Float32Array(grid * grid), step = 10000 / size;
  const yieldFrame = () => new Promise(resolve => setTimeout(resolve, 0));
  for (let j = 0; j <= size; j++) {
    for (let i = 0; i <= size; i++) heights[j * grid + i] = sampleHeight(i * step, 10000 - j * step);
    if (j % 24 === 0) await yieldFrame();
  }
  const mainRiver = [[3000, 1700], [3500, 2700], [4050, 3650], [4700, 4550], [5200, 5550], [5900, 6500], [6500, 7600], [6900, 8350]];
  const branchRiver = [[7250, 2700], [6800, 3550], [6300, 4450], [5900, 5200]];
  const segments = [];
  for (const [path, width] of [[mainRiver, 25], [branchRiver, 16]]) for (let s = 0; s < path.length - 1; s++) segments.push([path[s][0], path[s][1], path[s + 1][0], path[s + 1][1], width]);
  const distanceToRiver = (x, z) => {
    let best = Infinity;
    for (const [ax, az, bx, bz, width] of segments) {
      const vx = bx - ax, vz = bz - az, len2 = vx * vx + vz * vz || 1;
      const t = clamp(((x - ax) * vx + (z - az) * vz) / len2, 0, 1);
      const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t)) - width;
      if (d < best) best = d;
    }
    return best;
  };
  const palette = (h) => h < 6 ? [205, 184, 138] : h < 24 ? [148, 168, 108] : h < 70 ? [110, 145, 84] : h < 120 ? [91, 124, 73] : h < 175 ? [124, 127, 94] : h < 230 ? [142, 136, 117] : [178, 174, 162];
  const light = { x: -.52, y: .76, z: -.38 }, lightLength = Math.hypot(light.x, light.y, light.z);
  for (let j = 0; j < size; j++) {
  for (let i = 0; i < size; i++) {
    const x = (i + .5) * step, z = 10000 - (j + .5) * step, h = heights[j * grid + i];
    const gx = (heights[j * grid + i + 1] - h) / step, gz = (h - heights[(j + 1) * grid + i]) / step;
    const normalLength = Math.hypot(gx, 1, gz), shade = clamp(((-gx * light.x + light.y - gz * light.z) / (normalLength * lightLength)) * 1.5, .5, 1.3);
    const lakeDistance = Math.hypot((x - 5950) / 210, (z - 5050) / 135);
    const water = h <= .8 || distanceToRiver(x, z) < 0 || lakeDistance < 1;
    let color;
    if (water) { const depth = clamp((h <= .8 ? -h : 2) / 14, 0, 1); color = [46 - 30 * depth, 108 - 48 * depth, 118 - 40 * depth]; }
    else {
      color = palette(h);
      const neighbourLevel = Math.floor(heights[j * grid + i + 1] / 25) !== Math.floor(h / 25) || Math.floor(heights[(j + 1) * grid + i] / 25) !== Math.floor(h / 25);
      const tint = 1 + Math.sin(x * .0023 + z * .0011) * .04;
      const contour = neighbourLevel ? .86 : 1;
      color = color.map(channel => channel * shade * tint * contour);
    }
    const k = (j * size + i) * 4;
    data[k] = clamp(color[0], 0, 255); data[k + 1] = clamp(color[1], 0, 255); data[k + 2] = clamp(color[2], 0, 255); data[k + 3] = 255;
  }
  if (j % 16 === 0) { ctx.putImageData(image, 0, 0); await yieldFrame(); }
  }
  ctx.putImageData(image, 0, 0); return canvas;
}

export function createIslandMap(scene, {manifest, sectors}) {
  const root = new THREE.Group();
  root.name = 'Arquipélago de Várzea — terreno topográfico';
  const grassTexture = new THREE.TextureLoader().load(new URL('./assets/grass-field.png', document.baseURI).href);
  grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping; grassTexture.repeat.set(240, 240); grassTexture.colorSpace = THREE.SRGBColorSpace; grassTexture.anisotropy = 8;
  const terrainBump = makeTerrainBumpTexture();
  const mats = {
    grass: new THREE.MeshStandardMaterial({map: grassTexture, bumpMap: terrainBump, bumpScale: .24, color: 0xffffff, vertexColors: true, roughness: .94, metalness: 0}),
    ocean: new THREE.MeshBasicMaterial({color: 0x2f8190, transparent: true, opacity: .86, side: THREE.DoubleSide, depthWrite: false}),
    water: new THREE.MeshBasicMaterial({color: 0x3b9aa4, transparent: true, opacity: .78, side: THREE.DoubleSide, depthWrite: false})
  };
  const toWorld = (x, z) => world(x, z);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(18000, 18000), mats.ocean);
  ocean.rotation.x = -Math.PI / 2; ocean.position.y = -1.8; ocean.renderOrder = -10; root.add(ocean);

  const divisions = 160, gridSize = divisions + 1, gridStep = 10000 / divisions;
  const heights = new Float32Array(gridSize * gridSize);
  const geo = new THREE.PlaneGeometry(10000, 10000, divisions, divisions), pa = geo.attributes.position, colors = [];
  for (let i = 0; i < pa.count; i++) {
    const ix = i % gridSize, iy = Math.floor(i / gridSize);
    // Depois da rotação da malha, o eixo local Y aponta para -Z no mundo; a coordenada
    // lógica de Z é 5000 + Y. Usar 5000 - Y invertia o relevo em relação à física.
    const x = pa.getX(i) + 5000, z = 5000 + pa.getY(i), mask = terrainMask(x, z), h = heightAt(x, z);
    heights[iy * gridSize + ix] = h;
    pa.setZ(i, h); const c = terrainColor(h, slopeAt(x, z), mask); colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, mats.grass); land.rotation.x = -Math.PI / 2; land.receiveShadow = true; land.name = 'relevo principal'; root.add(land);

  // A física lê a mesma malha renderizada, com interpolação nos mesmos triângulos.
  // Assim o personagem nunca afunda nem flutua em relação ao que aparece na tela.
  const terrainHeight = (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z) || x < 0 || x > 10000 || z < 0 || z > 10000) return -14;
    const gx = clamp(x / gridStep, 0, divisions - 1e-6), gz = clamp((10000 - z) / gridStep, 0, divisions - 1e-6);
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, base = iz * gridSize + ix;
    const h00 = heights[base], h10 = heights[base + 1], h01 = heights[base + gridSize], h11 = heights[base + gridSize + 1];
    return fx + fz <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fz : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  };

  const river = [[3000, 1700], [3500, 2700], [4050, 3650], [4700, 4550], [5200, 5550], [5900, 6500], [6500, 7600], [6900, 8350]];
  addRibbon(root, river, 25, mats.water, .45, terrainHeight, toWorld);
  addRibbon(root, [[7250, 2700], [6800, 3550], [6300, 4450], [5900, 5200]], 16, mats.water, .38, terrainHeight, toWorld);
  addLake(root, 5950, 5050, 420, 270, terrainHeight(5950, 5050) + .65, mats.water, toWorld);

  scene.add(root);
  const state = {
    root, terrainHeight, terrainMask, surfaceNormal: terrainNormal, terrainSlope: slopeAt,
    isWalkable: (x, z) => terrainMask(x + 5000, 5000 - z) >= 0 && slopeAt(x + 5000, 5000 - z) < Math.PI * .47,
    buildingColliders: [], poiById: new Map(), sectors, manifest, minimapCanvas: null,
    region: {colliders: [], updateAmbientVisibility() {}}, architecture: {colliders: [], doors: []}
  };
  // A imagem é gerada após a cena abrir para não atrasar a entrada no mapa.
  setTimeout(async () => { try { state.minimapCanvas = await buildMinimapCanvas(512, terrainHeight); } catch (error) { console.warn('Minimapa indisponível', error); } }, 60);
  return state;
}
