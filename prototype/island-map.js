import * as THREE from 'three';
import {createTerrainGrid, createTerrainMesh, createTerrainMaterial} from './world/terrain.js';
import {mountainHeightAt} from './world/mountain-relief.js';
import {createRegionTerrain} from './region-terrain.js';
import {createRegionArchitecture} from './region-architecture.js';

// Terreno topográfico original do Arena Survival. As coordenadas continuam em metros,
// com origem lógica no sudoeste e norte apontando para -Z no espaço local.
const world = (x, z) => new THREE.Vector3(x - 5000, 0, 5000 - z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gaussian = (x, z, cx, cz, rx, rz) => Math.exp(-.5 * (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));
const WALKABLE_SLOPE_LIMIT = Math.PI / 6; // 30°: encostas mais fortes exigem trilha ou rota alternativa.

// Silhueta cartográfica original do arquipélago: ilha principal, ilha ao sul
// e uma terceira ilha no sudeste. A referência orienta a leitura geral, não o
// contorno, a disposição exata ou os nomes de outro jogo.
const mainIsland = [[430,7600],[760,8500],[1180,9300],[2100,9550],[2850,9400],[3500,9750],[4300,9900],[5200,9750],[6000,9980],[6900,9850],[7600,9500],[8200,9250],[8750,8650],[9300,8200],[9800,7600],[9500,6900],[9750,6150],[9300,5550],[9600,4850],[9300,4150],[9700,3500],[9400,3150],[9000,2850],[8400,2700],[7800,2500],[7350,2250],[7200,1950],[6500,1770],[5700,1640],[5000,1790],[4400,1650],[3700,1770],[3100,2050],[2500,2350],[1900,2850],[1500,3500],[1180,4200],[1320,4950],[900,5650],[1250,6400],[780,6950]];
const southIsland = [[2820,1080],[3300,1450],[4000,1570],[4650,1490],[5350,1580],[6050,1470],[6800,1250],[7500,960],[7650,610],[7200,300],[6400,180],[5600,260],[4950,180],[4200,280],[3550,430],[3050,700]];
const southeastIsland = [[7300,1450],[7510,1900],[8010,2290],[8720,2450],[9470,2360],[9900,2020],[10000,1600],[9920,1180],[9680,900],[9320,740],[8900,800],[8500,1030],[8060,1240],[7700,1300]];
// Duas pontes elevadas conectam as margens sem aterrar as massas insulares.
export const SOUTHEAST_BRIDGE_PATH = [[9000,2880],[8950,2720],[8880,2550],[8820,2430],[8790,2400]];
export const SOUTH_BRIDGE_PATH = [[5700,1660],[5600,1635],[5500,1610],[5400,1500]];
const pointInPolygon = (x, z, polygon) => { let inside = false; for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) { const xi = polygon[i][0], zi = polygon[i][1], xj = polygon[j][0], zj = polygon[j][1], hit = ((zi > z) !== (zj > z)) && x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi; if (hit) inside = !inside; } return inside; };
const distanceToPolygon = (x, z, polygon) => { let best = Infinity; for (let i = 0; i < polygon.length; i++) { const [ax, az] = polygon[i], [bx, bz] = polygon[(i + 1) % polygon.length], vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1); best = Math.min(best, Math.hypot(x - (ax + vx * t), z - (az + vz * t))); } return best; };
function terrainMask(x, z) {
  const mainInside = pointInPolygon(x, z, mainIsland), southInside = pointInPolygon(x, z, southIsland), southeastInside = pointInPolygon(x, z, southeastIsland);
  const mainSigned = (mainInside ? 1 : -1) * distanceToPolygon(x, z, mainIsland);
  const southSigned = (southInside ? 1 : -1) * distanceToPolygon(x, z, southIsland);
  const southeastSigned = (southeastInside ? 1 : -1) * distanceToPolygon(x, z, southeastIsland);
  let mask = Math.max(mainSigned, southSigned, southeastSigned) / 520;
  // Pequenos recortes preservam baías reconhecíveis sem voltar ao contorno oval.
  mask -= .20 * gaussian(x, z, 6500, 6650, 520, 430);
  mask -= .16 * gaussian(x, z, 3000, 4100, 430, 520);
  mask -= .12 * gaussian(x, z, 8200, 3600, 420, 470);
  return clamp(mask, -1, 1);
}

const valleyDepth = (x, z) =>
  26 * gaussian(x, z, 4700, 3900, 920, 2100) +
  22 * gaussian(x, z, 5850, 5350, 1150, 850) +
  18 * gaussian(x, z, 3900, 6500, 1200, 760);

const riverPath = [[3200, 2150], [3650, 3000], [4200, 3900], [4750, 4800], [5300, 5700], [6000, 6600], [6500, 7600]];
const riverBasin = (x, z) => riverPath.reduce((sum, [cx, cz]) => sum + 9 * gaussian(x, z, cx, cz, 150, 210), 0);

// Platôs sob as construções da região 1 km: o relevo é nivelado na altura do
// centro de cada uma, com transição suave, para nada flutuar nem afundar.
const BUILDING_PADS = [
  [4325, 6125, 13], [4405, 6230, 14], [4265, 6255, 11], [4485, 6205, 12], [4345, 6310, 11],
  [4420, 5815, 22], [4935, 5780, 30], [5075, 5655, 16], [4570, 5450, 18]
].map(([x, z, r]) => ({x, z, r, h: baseHeightAt(x, z)}));

function heightAt(x, z) {
  let h = baseHeightAt(x, z);
  for (const pad of BUILDING_PADS) {
    const d = Math.hypot(x - pad.x, z - pad.z);
    if (d < pad.r + 26) h += (pad.h - h) * (1 - smoothstep(pad.r, pad.r + 26, d));
  }
  return h;
}

function baseHeightAt(x, z) {
  const mask = terrainMask(x, z);
  if (mask < 0) return -14 + mask * 4;
  const land = smoothstep(0, .22, mask);
  const mountain = mountainHeightAt(x, z) * smoothstep(.08, .62, mask);
  const basin = valleyDepth(x, z) + riverBasin(x, z);
  const rolling = (6 * Math.sin(x * .00125 + z * .0006) + 4 * Math.sin(z * .0017 - x * .0008)) * land;
  return clamp(1.2 + land * 16 + mountain - basin + rolling, 0, 480);
}

// Vias da região 1 km (mesmo traçado de region-terrain.js): sem árvores em cima.
const REGION_ROADS = [
  [[4200, 5855], [4450, 5830], [4700, 5840], [4950, 5865], [5200, 5850]],
  [[4780, 6340], [4765, 6170], [4750, 6000], [4700, 5840], [4685, 5660], [4665, 5480], [4650, 5340]],
  [[4350, 6325], [4405, 6240], [4490, 6155], [4580, 6080]], [[5200, 5740], [5080, 5750], [4960, 5780], [4870, 5820]],
  [[4208, 6320], [4235, 6280], [4285, 6240], [4345, 6210], [4415, 6188], [4485, 6168], [4545, 6138]]
];
function roadClearance(x, z) {
  if (x < 4150 || x > 5250 || z < 5290 || z > 6390) return 1;
  let d = Infinity;
  for (const road of REGION_ROADS) d = Math.min(d, distanceToPolyline(x, z, road));
  for (const p of BUILDING_PADS) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.r);
  return smoothstep(5, 14, d);
}

const branchRiverPath = [[8200, 2700], [7800, 3350], [7450, 4000], [7000, 4650], [6600, 5200]];
function distanceToPolyline(x, z, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1], vx = bx - ax, vz = bz - az;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - vx * t, z - az - vz * t));
  }
  return best;
}

// Camadas de solo por vértice: [areia, terra, umidade], de 0 a 1.
function surfaceAt(x, z, h) {
  const mask = terrainMask(x, z);
  const sand = mask < 0 ? 1 : (1 - smoothstep(.035, .09, mask)) * (1 - smoothstep(6, 11, h));
  const river = Math.min(distanceToPolyline(x, z, [...riverPath, [6900, 8350]]) - 25, distanceToPolyline(x, z, branchRiverPath) - 16);
  const lake = (Math.hypot((x - 6500) / 250, (z - 6500) / 165) - 1) * 200;
  const shore = Math.min(river, lake);
  const wet = 1 - smoothstep(0, 16, shore);
  const bank = 1 - smoothstep(4, 34, shore);
  let pad = 0;
  for (const p of BUILDING_PADS) pad = Math.max(pad, 1 - smoothstep(p.r * .7, p.r + 12, Math.hypot(x - p.x, z - p.z)));
  return [clamp(sand, 0, 1), clamp(Math.max(bank * .85, pad * .7), 0, 1), clamp(wet * .9, 0, 1)];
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

function addRibbon(root, points, halfWidth, material, yOffset, heightAt, toWorld) {
  const verts = [], inds = [], dense = [];
  // Um ponto a cada ~8 m: com amostras esparsas a faixa de água atravessava
  // morros e ficava suspensa no ar entre dois pontos.
  for (let s = 0; s < points.length - 1; s++) {
    const a = points[s], b = points[s + 1], steps = Math.max(12, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8));
    for (let j = 0; j < steps; j++) { const t = j / steps; dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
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

function createBridgeProfile(path) {
  const lengths = path.slice(1).map((point, i) => Math.hypot(point[0] - path[i][0], point[1] - path[i][1]));
  const totalLength = lengths.reduce((sum, length) => sum + length, 0);
  const startY = Math.max(2.2, baseHeightAt(...path[0]) + .35), endY = Math.max(2.2, baseHeightAt(...path.at(-1)) + .35);
  const project = (x, z) => {
    let best = {distance: Infinity, progress: 0};
    let travelled = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, az] = path[i], [bx, bz] = path[i + 1], vx = bx - ax, vz = bz - az;
      const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
      const distance = Math.hypot(x - ax - vx * t, z - az - vz * t);
      if (distance < best.distance) best = {distance, progress: (travelled + lengths[i] * t) / totalLength};
      travelled += lengths[i];
    }
    return best;
  };
  const heightAt = (x, z) => {
    const {distance, progress} = project(x, z);
    if (distance > 10.5) return null;
    return startY + (endY - startY) * progress + 6.5 * Math.sin(Math.PI * progress);
  };
  return {heightAt, contains: (x, z) => heightAt(x, z) !== null};
}

function addBridge(root, path, profile, roadMaterial, toWorld, label) {
  const heightAt = (x, z) => profile.heightAt(x, z) ?? baseHeightAt(x, z);
  const deck = addRibbon(root, path, 8.8, roadMaterial, 0, heightAt, toWorld);
  deck.name = `ponte elevada — travessia para ${label}`;
  const railMaterial = new THREE.MeshStandardMaterial({color: 0x646d69, roughness: .82, metalness: .28});
  const pierMaterial = new THREE.MeshStandardMaterial({color: 0x797f78, roughness: .95});
  const dense = [];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const steps = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 24));
    for (let j = 0; j < steps; j++) { const t = j / steps; dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  dense.push(path.at(-1));
  let travelled = 0;
  for (let i = 0; i < dense.length - 1; i++) {
    const [x, z] = dense[i], next = dense[i + 1], dx = next[0] - x, dz = next[1] - z, length = Math.hypot(dx, dz);
    const midX = (x + next[0]) / 2, midZ = (z + next[1]) / 2, mid = toWorld(midX, midZ), yaw = Math.atan2(dx, -dz);
    for (const side of [-1, 1]) {
      const offsetX = -dz / (length || 1) * 9.2 * side, offsetZ = dx / (length || 1) * 9.2 * side;
      const p = toWorld(midX + offsetX, midZ + offsetZ), rail = new THREE.Mesh(new THREE.BoxGeometry(.18, 1.05, length + .35), railMaterial);
      rail.position.set(p.x, heightAt(midX, midZ) + .7, p.z); rail.rotation.y = yaw; rail.castShadow = true; rail.receiveShadow = true; rail.name = 'guarda-corpo da ponte'; root.add(rail);
    }
    travelled += length;
    if (travelled > 75 && i < dense.length - 2) {
      const p = toWorld(midX, midZ), deckY = heightAt(midX, midZ), supportHeight = Math.max(2, deckY + 1.8);
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2, supportHeight, 8), pierMaterial);
      pier.position.set(p.x, (deckY - 1.8) / 2, p.z); pier.castShadow = true; pier.receiveShadow = true; pier.name = 'pilar de sustentação da ponte'; root.add(pier); travelled = 0;
    }
  }
  return deck;
}

// Água procedural leve: duas escalas de ondulação no vértice e brilho animado no
// fragmento. Não depende de textura externa e usa uma única camada por corpo d'água.
// Luz do dia (1) à noite (~.12), compartilhada por toda a água; vem do ciclo de dia e noite.
const waterDaylight = {value: 1};
function makeWaterMaterial(color, {flow = [0, 0], scale = .012, speed = 1, height = .12, style = 0, worldGeometry = false} = {}) {
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uTime: {value: 0}, uColor: {value: new THREE.Color(color)}, uFlow: {value: new THREE.Vector2(flow[0], flow[1])},
    uScale: {value: scale}, uSpeed: {value: speed}, uHeight: {value: height}, uStyle: {value: style}, uWorldGeometry: {value: worldGeometry ? 1 : 0}, uDaylight: waterDaylight
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime, uScale, uSpeed, uHeight, uWorldGeometry;
      uniform vec2 uFlow;
      varying float vWave;
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main(){
        vec3 p=position; float t=uTime*uSpeed;
        float a=sin((p.x*uScale+t*uFlow.x)+sin(p.y*uScale*.61-t*.37)*.8);
        float b=sin((p.y*uScale*1.73-t*uFlow.y)+p.x*uScale*.29);
        float c=sin((p.x+p.y)*uScale*3.1+t*1.7);
        float wave=(a*.55+b*.3+c*.15)*uHeight;
        if(uWorldGeometry>.5) p.y+=wave; else p.z+=wave; vWave=wave;
        vec4 worldPosition=modelMatrix*vec4(p,1.0); vWorld=worldPosition.xyz;
        vec4 mvPosition=modelViewMatrix*vec4(p,1.0);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime, uSpeed, uStyle, uDaylight;
      uniform vec2 uFlow;
      varying float vWave; varying vec3 vWorld;
      #include <fog_pars_fragment>
      void main(){
        float directional=sin((vWorld.x*uFlow.x+vWorld.z*uFlow.y)*.045+uTime*uSpeed*1.8);
        float crossWave=sin((vWorld.x-vWorld.z)*.018-uTime*uSpeed*.8);
        float glint=pow(max(0.0,directional*.62+crossWave*.38),18.0);
        float foam=pow(max(0.0,sin(vWorld.x*.008+vWorld.z*.011+uTime*uSpeed*1.35)),12.0);
        float shallow=uStyle<.5?0.0:abs(vWave)*2.5;
        vec3 deep=uColor*(.58+.12*sin(vWorld.x*.0017+vWorld.z*.0011));
        vec3 light=uColor*(1.08+shallow*.18);
        vec3 color=mix(deep,light,.5+.5*sin(vWave*8.0));
        color+=vec3(.22,.34,.32)*glint*uDaylight;
        color+=vec3(.16,.24,.22)*foam*(uStyle<.5?.35:.8)*uDaylight;
        // Cor linear: antes o shader escrevia direto na tela; agora passa por
        // tone mapping e sRGB como o resto da cena, e reflete o céu em ângulo raso.
        vec3 viewDir=normalize(cameraPosition-vWorld);
        float fresnel=pow(1.0-clamp(viewDir.y,0.0,1.0),4.0);
        color=mix(color*.42*uDaylight,fogColor*.92,fresnel*.55);
        gl_FragColor=vec4(color,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: THREE.DoubleSide, transparent: false, depthWrite: true, depthTest: true, toneMapped: true, fog: true
  });
  material.userData.waterUniforms = uniforms;
  return material;
}

// Imagem topográfica do relevo usada pelo minimapa: sombreamento por altitude,
// curvas de nível a cada 25 m, rios, lago e água costeira.
async function buildMinimapCanvas(size = 512, sampleHeight = heightAt, roads = [], pois = []) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), image = ctx.createImageData(size, size), data = image.data;
  const grid = size + 1, heights = new Float32Array(grid * grid), step = 10000 / size;
  const yieldFrame = () => new Promise(resolve => setTimeout(resolve, 0));
  for (let j = 0; j <= size; j++) {
    for (let i = 0; i <= size; i++) heights[j * grid + i] = sampleHeight(i * step, 10000 - j * step);
    if (j % 24 === 0) await yieldFrame();
  }
  const mainRiver = [[3200, 2150], [3650, 3000], [4200, 3900], [4750, 4800], [5300, 5700], [6000, 6600], [6500, 7600], [6900, 8350]];
  const branchRiver = [[8200, 2700], [7800, 3350], [7450, 4000], [7000, 4650], [6600, 5200]];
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
  const palette = (h) => h < 4 ? [188, 164, 116] : h < 18 ? [115, 137, 82] : h < 55 ? [73, 111, 68] : h < 110 ? [54, 91, 59] : h < 190 ? [66, 88, 66] : h < 285 ? [103, 110, 96] : h < 380 ? [140, 137, 125] : [177, 173, 162];
  const light = { x: -.52, y: .76, z: -.38 }, lightLength = Math.hypot(light.x, light.y, light.z);
  const noise = (x, z) => Math.sin(x * .013 + z * .007) * .55 + Math.sin(x * .031 - z * .019) * .3 + Math.sin(x * .071 + z * .043) * .15;
  for (let j = 0; j < size; j++) {
  for (let i = 0; i < size; i++) {
    const x = (i + .5) * step, z = 10000 - (j + .5) * step, h = heights[j * grid + i];
    const gx = (heights[j * grid + i + 1] - h) / step, gz = (h - heights[(j + 1) * grid + i]) / step;
    const normalLength = Math.hypot(gx, 1, gz), shade = clamp(((-gx * light.x + light.y - gz * light.z) / (normalLength * lightLength)) * 1.5, .5, 1.3);
    const lakeDistance = Math.hypot((x - 6500) / 250, (z - 6500) / 165);
    const water = h <= .8 || distanceToRiver(x, z) < 0 || lakeDistance < 1;
    let color;
    if (water) {
      const depth = clamp((h <= .8 ? -h : 2) / 14, 0, 1), ripple = noise(x, z) * 3;
      color = [24 - 11 * depth + ripple, 91 - 31 * depth + ripple, 111 - 31 * depth + ripple];
    }
    else {
      color = palette(h);
      const tint = 1 + noise(x, z) * .045;
      const contour = Math.abs((h % 40) - 20) < 1.5 ? .88 : 1;
      color = color.map(channel => channel * shade * tint * contour);
    }
    const k = (j * size + i) * 4;
    data[k] = clamp(color[0], 0, 255); data[k + 1] = clamp(color[1], 0, 255); data[k + 2] = clamp(color[2], 0, 255); data[k + 3] = 255;
  }
  if (j % 16 === 0) { ctx.putImageData(image, 0, 0); await yieldFrame(); }
  }
  ctx.putImageData(image, 0, 0);
  // As estradas vêm dos mesmos dados do mundo 3D. São desenhadas como uma
  // sobreposição cartográfica discreta, sem alterar a máscara do terreno.
  if (Array.isArray(roads) && roads.length && Array.isArray(pois) && pois.length) {
    const byId = new Map(pois.map(p => [p.id, p.center]));
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const road of roads) {
      const a = byId.get(road.from_poi), b = byId.get(road.to_poi); if (!a || !b) continue;
      // O catálogo ainda contém alguns POIs de um blockout anterior; não deixe
      // uma rota antiga atravessar o oceano depois da nova silhueta cartográfica.
      if (sampleHeight(a.x, a.z) < -.35 || sampleHeight(b.x, b.z) < -.35) continue;
      const path = Array.isArray(road.path_m) && road.path_m.length >= 2 ? road.path_m : [[a.x, a.z], [b.x, b.z]];
      const width = Math.max(1.2, Number(road.width_m || (road.class === 'primary' ? 10 : 7)) * size / 10000);
      const isBridge = road.kind === 'bridge';
      ctx.strokeStyle = isBridge ? 'rgba(228,190,119,.98)' : road.class === 'primary' ? 'rgba(249,244,220,.88)' : 'rgba(230,224,202,.72)';
      ctx.lineWidth = isBridge ? Math.max(width, 3) : width;
      ctx.setLineDash(isBridge ? [5, 2] : []);
      ctx.beginPath(); path.forEach(([x, z], i) => { const px = x / 10000 * size, py = (1 - z / 10000) * size; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }); ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const poi of pois) {
      const x = poi.center.x / 10000 * size, y = (1 - poi.center.z / 10000) * size;
      ctx.beginPath(); ctx.arc(x, y, Math.max(2, size / 150), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250,241,211,.98)'; ctx.fill(); ctx.lineWidth = Math.max(1, size / 300); ctx.strokeStyle = 'rgba(37,48,38,.95)'; ctx.stroke();
      const label = poi.id.replace('POI_', ''); ctx.font = `bold ${Math.max(7, size / 64)}px sans-serif`;
      ctx.lineWidth = Math.max(2, size / 180); ctx.strokeStyle = 'rgba(25,35,31,.92)'; ctx.fillStyle = '#fff5d7';
      ctx.strokeText(label, x + 4, y - 4); ctx.fillText(label, x + 4, y - 4);
    }
    ctx.restore();
  }
  return canvas;
}

export async function createIslandMap(scene, {manifest, sectors, roads = [], pois = [], onProgress = () => {}}) {
  const root = new THREE.Group();
  root.name = 'Arquipélago de Várzea — terreno topográfico';
  const surfaceTexture = file => {
    const texture = new THREE.TextureLoader().load(new URL('./assets/terrain/' + file, import.meta.url).href);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; return texture;
  };
  // Materiais-base usados pelas vias e construções da região 1 km.
  const mats = {
    splatTerrain: true,
    grass: new THREE.MeshStandardMaterial({map: surfaceTexture('grass_albedo.jpg'), roughness: .95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}),
    riverBank: new THREE.MeshStandardMaterial({map: surfaceTexture('dirt_albedo.jpg'), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}),
    road: new THREE.MeshStandardMaterial({map: surfaceTexture('asphalt_albedo.jpg'), roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}),
    secondary: new THREE.MeshStandardMaterial({map: surfaceTexture('dirt_albedo.jpg'), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}),
    ocean: makeWaterMaterial(0x246d82, {flow: [.7, -.25], scale: .009, speed: .65, height: .16, style: 0}),
    water: makeWaterMaterial(0x3195a0, {flow: [1.7, -.65], scale: .026, speed: 1.9, height: .045, style: 1, worldGeometry: true}),
    lake: makeWaterMaterial(0x3195a0, {flow: [.35, -.2], scale: .018, speed: .8, height: .055, style: 1})
  };
  const toWorld = (x, z) => world(x, z);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(18000, 18000, 96, 96), mats.ocean);
  ocean.rotation.x = -Math.PI / 2; ocean.position.y = -1.8; ocean.renderOrder = -10; root.add(ocean);

  // Etapa 2: grade de 15,6 m (antes 62,5 m), blocos de 1 km com LOD e material em camadas.
  const grid = await createTerrainGrid({size: 10000, resolution: 640, heightAt, surfaceAt, onProgress});
  const terrainMaterial = createTerrainMaterial(new URL('./assets/terrain/', import.meta.url));
  const terrain = createTerrainMesh(root, grid, terrainMaterial);
  const bridgeProfiles = [
    {path: SOUTH_BRIDGE_PATH, profile: createBridgeProfile(SOUTH_BRIDGE_PATH), label: 'Ilha Meridional'},
    {path: SOUTHEAST_BRIDGE_PATH, profile: createBridgeProfile(SOUTHEAST_BRIDGE_PATH), label: 'Ilha do Sudeste'}
  ];
  const terrainHeight = grid.terrainHeight;
  const mapHeightAt = (x, z) => {
    const ground = grid.terrainHeight(x, z);
    for (const bridge of bridgeProfiles) { const deck = bridge.profile.heightAt(x, z); if (deck !== null) return Math.max(ground, deck); }
    return ground;
  };
  for (const bridge of bridgeProfiles) addBridge(root, bridge.path, bridge.profile, mats.road, toWorld, bridge.label);

  // Densidade de vegetação por ponto (coordenadas lógicas), lida da grade já
  // calculada: altura, inclinação e camadas de solo. Valores de 0 a 1.
  const gridAt = (x, z) => {
    const gx = clamp(Math.round(x / grid.step), 1, grid.resolution - 1), gz = clamp(Math.round((10000 - z) / grid.step), 1, grid.resolution - 1);
    return gz * grid.verts + gx;
  };
  const densityAt = (x, z) => {
    const k = gridAt(x, z), h = grid.heights[k];
    if (h < 2.5) return {tree: 0, scrub: 0, grass: 0, rock: 0, dry: 0};
    const dx = (grid.heights[k + 1] - grid.heights[k - 1]) / (2 * grid.step), dz = (grid.heights[k + grid.verts] - grid.heights[k - grid.verts]) / (2 * grid.step);
    const slope = Math.hypot(dx, dz), sand = grid.surfaces[k * 3] / 255, dirt = grid.surfaces[k * 3 + 1] / 255, wet = grid.surfaces[k * 3 + 2] / 255;
    // Manchas de mata: ruído de baixa frequência, mais denso nas encostas médias.
    const forest = smoothstep(.15, .55, .5 + .32 * Math.sin(x * .0021 + Math.sin(z * .0013) * 2.1) + .26 * Math.sin(z * .0027 - x * .0009 + 1.7) + .18 * Math.sin((x + z) * .0061));
    const altitudeOk = 1 - smoothstep(190, 250, h);
    const ground = (1 - sand) * (1 - wet * .8) * (1 - smoothstep(.55, .85, slope));
    const nearRoad = roadClearance(x, z);
    const tree = clamp(forest * ground * altitudeOk * (1 - dirt) * nearRoad * (.35 + .65 * smoothstep(12, 40, h)), 0, 1);
    const scrub = clamp((.25 + forest * .75) * ground * nearRoad * (1 - dirt * .7), 0, 1);
    const grass = clamp((1 - sand) * (1 - smoothstep(.45, .7, slope)) * (1 - dirt * .85) * (1 - wet) * nearRoad * (1 - smoothstep(170, 230, h) * .6), 0, 1);
    const rock = clamp((.15 + smoothstep(.3, .7, slope) * .85 + sand * .2) * nearRoad, 0, 1);
    return {tree, scrub, grass, rock, dry: .15 + smoothstep(60, 160, h) * .35};
  };

  const river = [...riverPath, [6900, 8350]];
  addRibbon(root, river, 25, mats.water, .45, mapHeightAt, toWorld);
  addRibbon(root, branchRiverPath, 16, mats.water, .38, mapHeightAt, toWorld);
  addLake(root, 6500, 6500, 500, 330, mapHeightAt(6500, 6500) + .65, mats.lake, toWorld);

  // Região 1 km (vila, posto, galpão, checkpoint), desligada desde a troca do relevo.
  const regionState = createRegionTerrain(root, mapHeightAt, toWorld, mats);
  const architectureState = createRegionArchitecture(root, mapHeightAt, toWorld, mats);

  scene.add(root);
  const state = {
    root, terrainHeight: mapHeightAt, terrainMask, surfaceNormal: terrainNormal, terrainSlope: slopeAt,
    isWalkable: (x, z) => bridgeProfiles.some(bridge => bridge.profile.contains(x + 5000, 5000 - z)) || (terrainMask(x + 5000, 5000 - z) >= 0 && slopeAt(x + 5000, 5000 - z) < WALKABLE_SLOPE_LIMIT),
    buildingColliders: [...regionState.colliders, ...architectureState.colliders], poiById: new Map(), sectors, manifest, minimapCanvas: null,
    region: regionState, architecture: architectureState, terrain, densityAt,
    updateView(cameraPosition) { terrain.update(cameraPosition); },
    updateWater(dt, daylight) { if (Number.isFinite(daylight)) waterDaylight.value = daylight; const t = Number(dt) || 0; for (const material of [mats.ocean, mats.water, mats.lake]) material.userData.waterUniforms.uTime.value += t; }
  };
  // A imagem é gerada após a cena abrir para não atrasar a entrada no mapa.
  setTimeout(async () => { try { state.minimapCanvas = await buildMinimapCanvas(512, mapHeightAt, roads, pois); } catch (error) { console.warn('Minimapa indisponível', error); } }, 60);
  return state;
}
