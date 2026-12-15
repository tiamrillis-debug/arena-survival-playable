import * as THREE from 'three';

// Terreno topográfico original do Arena Survival. As coordenadas continuam em metros,
// com origem lógica no sudoeste e norte apontando para -Z no espaço local.
const world = (x, z) => new THREE.Vector3(x - 5000, 0, 5000 - z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gaussian = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) ** 2) / (2 * rx * rx) + ((z - cz) ** 2) / (2 * rz * rz)));

// Silhueta cartográfica do arquipélago: ilha principal larga e irregular ao norte,
// com a ilha separada ao sul, seguindo a proporção e a composição da referência.
const mainIsland = [[430,7600],[760,8500],[1180,9300],[2100,9550],[2850,9400],[3500,9750],[4300,9900],[5200,9750],[6000,9980],[6900,9850],[7600,9500],[8200,9250],[8750,8650],[9300,8200],[9800,7600],[9500,6900],[9750,6150],[9300,5550],[9600,4850],[9300,4150],[9700,3500],[9200,2900],[8500,2650],[7900,2250],[7200,1950],[6500,1770],[5700,1640],[5000,1790],[4400,1650],[3700,1770],[3100,2050],[2500,2350],[1900,2850],[1500,3500],[1180,4200],[1320,4950],[900,5650],[1250,6400],[780,6950]];
const southIsland = [[3820,1080],[4300,1450],[5000,1570],[5650,1490],[6350,1580],[7050,1470],[7800,1250],[8500,960],[8650,610],[8200,300],[7400,180],[6600,260],[5950,180],[5200,280],[4550,430],[4050,700]];
const pointInPolygon = (x, z, polygon) => { let inside = false; for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) { const xi = polygon[i][0], zi = polygon[i][1], xj = polygon[j][0], zj = polygon[j][1], hit = ((zi > z) !== (zj > z)) && x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi; if (hit) inside = !inside; } return inside; };
const distanceToPolygon = (x, z, polygon) => { let best = Infinity; for (let i = 0; i < polygon.length; i++) { const [ax, az] = polygon[i], [bx, bz] = polygon[(i + 1) % polygon.length], vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1); best = Math.min(best, Math.hypot(x - (ax + vx * t), z - (az + vz * t))); } return best; };
function terrainMask(x, z) {
  const mainInside = pointInPolygon(x, z, mainIsland), southInside = pointInPolygon(x, z, southIsland);
  const mainSigned = (mainInside ? 1 : -1) * distanceToPolygon(x, z, mainIsland);
  const southSigned = (southInside ? 1 : -1) * distanceToPolygon(x, z, southIsland);
  let mask = Math.max(mainSigned, southSigned) / 520;
  // Pequenos recortes preservam baías reconhecíveis sem voltar ao contorno oval.
  mask -= .20 * gaussian(x, z, 6500, 6650, 520, 430);
  mask -= .16 * gaussian(x, z, 3000, 4100, 430, 520);
  mask -= .12 * gaussian(x, z, 8200, 3600, 420, 470);
  return clamp(mask, -1, 1);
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

// Água procedural leve: duas escalas de ondulação no vértice e brilho animado no
// fragmento. Não depende de textura externa e usa uma única camada por corpo d'água.
function makeWaterMaterial(color, {flow = [0, 0], scale = .012, speed = 1, height = .12, style = 0, worldGeometry = false} = {}) {
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uTime: {value: 0}, uColor: {value: new THREE.Color(color)}, uFlow: {value: new THREE.Vector2(flow[0], flow[1])},
    uScale: {value: scale}, uSpeed: {value: speed}, uHeight: {value: height}, uStyle: {value: style}, uWorldGeometry: {value: worldGeometry ? 1 : 0}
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
      uniform vec3 uColor; uniform float uTime, uSpeed, uStyle;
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
        color+=vec3(.22,.34,.32)*glint;
        color+=vec3(.16,.24,.22)*foam*(uStyle<.5?.35:.8);
        // Cor linear: antes o shader escrevia direto na tela; agora passa por
        // tone mapping e sRGB como o resto da cena, e reflete o céu em ângulo raso.
        vec3 viewDir=normalize(cameraPosition-vWorld);
        float fresnel=pow(1.0-clamp(viewDir.y,0.0,1.0),4.0);
        color=mix(color*.42,fogColor*.92,fresnel*.55);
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
  const palette = (h) => h < 4 ? [188, 164, 116] : h < 18 ? [115, 137, 82] : h < 55 ? [73, 111, 68] : h < 105 ? [54, 91, 59] : h < 170 ? [82, 91, 70] : h < 235 ? [119, 116, 101] : [164, 158, 143];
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
      const ax = a.x / 10000 * size, ay = (1 - a.z / 10000) * size, bx = b.x / 10000 * size, by = (1 - b.z / 10000) * size;
      const width = Math.max(1.2, Number(road.width_m || (road.class === 'primary' ? 10 : 7)) * size / 10000);
      ctx.strokeStyle = road.class === 'primary' ? 'rgba(249,244,220,.88)' : 'rgba(230,224,202,.62)'; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(ax, ay); const bend = ((Number(road.id?.slice(-3)) || 1) % 5 - 2) * 9;
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1; ctx.quadraticCurveTo((ax + bx) / 2 - dy / len * bend, (ay + by) / 2 + dx / len * bend, bx, by); ctx.stroke();
    }
    ctx.restore();
  }
  return canvas;
}

export function createIslandMap(scene, {manifest, sectors, roads = [], pois = []}) {
  const root = new THREE.Group();
  root.name = 'Arquipélago de Várzea — terreno topográfico';
  const grassTexture = new THREE.TextureLoader().load(new URL('./assets/grass-field.png', document.baseURI).href);
  grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping; grassTexture.repeat.set(240, 240); grassTexture.colorSpace = THREE.SRGBColorSpace; grassTexture.anisotropy = 8;
  const terrainBump = makeTerrainBumpTexture();
  const mats = {
    grass: new THREE.MeshStandardMaterial({map: grassTexture, bumpMap: terrainBump, bumpScale: .24, color: 0xffffff, vertexColors: true, roughness: .94, metalness: 0}),
    ocean: makeWaterMaterial(0x246d82, {flow: [.7, -.25], scale: .009, speed: .65, height: .16, style: 0}),
    water: makeWaterMaterial(0x3195a0, {flow: [1.7, -.65], scale: .026, speed: 1.9, height: .045, style: 1, worldGeometry: true}),
    lake: makeWaterMaterial(0x3195a0, {flow: [.35, -.2], scale: .018, speed: .8, height: .055, style: 1})
  };
  const toWorld = (x, z) => world(x, z);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(18000, 18000, 96, 96), mats.ocean);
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
  addLake(root, 6500, 6500, 500, 330, terrainHeight(6500, 6500) + .65, mats.lake, toWorld);

  scene.add(root);
  const state = {
    root, terrainHeight, terrainMask, surfaceNormal: terrainNormal, terrainSlope: slopeAt,
    isWalkable: (x, z) => terrainMask(x + 5000, 5000 - z) >= 0 && slopeAt(x + 5000, 5000 - z) < Math.PI * .47,
    buildingColliders: [], poiById: new Map(), sectors, manifest, minimapCanvas: null,
    region: {colliders: [], updateAmbientVisibility() {}}, architecture: {colliders: [], doors: []},
    updateWater(dt) { const t = Number(dt) || 0; for (const material of [mats.ocean, mats.water, mats.lake]) material.userData.waterUniforms.uTime.value += t; }
  };
  // A imagem é gerada após a cena abrir para não atrasar a entrada no mapa.
  setTimeout(async () => { try { state.minimapCanvas = await buildMinimapCanvas(512, terrainHeight, roads, pois); } catch (error) { console.warn('Minimapa indisponível', error); } }, 60);
  return state;
}
