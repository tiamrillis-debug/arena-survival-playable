import * as THREE from 'three';
import {detectDoors, buildDoors} from './map-doors.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

// Mapa feito no Blender, exportado em blocos .glb e carregado por distância.
// O formato está descrito em docs/MAPA_BLENDER_EXPORTACAO.md.
//
// Este módulo devolve a mesma interface do mapa procedural (island-map.js):
// root, terrainHeight(x, z) em coordenadas lógicas (0..10000, norte = +z),
// buildingColliders (caixas alinhadas aos eixos) e minimapCanvas.

const GROUND_NAME = /^(ground|terrain|terreno|chao|chão)/i;
const COLLIDER_NAME = /^(col|colisao|colisão)[_\-. ]/i;
const WATER_NAME = /^(water|agua|água)[_\-. ]/i;
const LOOT_NAME = /^loot[_\-. ]/i;
const ROAD_NAME = /^(road|bridge|estrada|ponte)[_\-. ]/i;
// Calçadas e pisos da praça (urbanismo P2): o jogador anda em cima (entram na altura) e não nasce grama.
const SIDEWALK_NAME = /^calcada[_\-. ]/i;
// Máscara por célula de 1 m: onde não nasce grama.
const MASK_ROAD = 1, MASK_STRUCTURE = 2;
const HEIGHT_CELL = 1;            // m: resolução da grade de altura extraída do chão
const MAX_PARALLEL_LOADS = 2;
// Fase 5 (CPU): no maximo um inicio de carga por updateView. O paralelismo
// continua 2; so os comecos sao espalhados entre chamadas (o mais perto
// primeiro), para nao disparar dois parses no mesmo quadro. O preload inicial
// nao passa por aqui. Reverter: subir para MAX_PARALLEL_LOADS.
const MAX_LOAD_STARTS_PER_UPDATE = 1;

// Detalhe de perto no chão: a textura do bloco tem ~0,5 m por pixel, então de
// perto ela é modulada por uma textura de grama repetida a cada 3 m, que some
// com a distância. Uma textura e um programa de shader para todos os blocos.
const detailTextures = new Map();
function detailTexture(file, baseUrl) {
  if (!detailTextures.has(file)) {
    const texture = new THREE.TextureLoader().load(new URL('../terrain/' + file, baseUrl).href);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    detailTextures.set(file, texture);
  }
  return detailTextures.get(file);
}

// Detalhe de perto em coordenadas do mundo, multiplicado sobre a textura do bloco:
// a textura do Blender cobre muitos metros por pixel e fica borrada de perto.
// file: textura de detalhe; scale: metros por repetição; strength: força do detalhe.
function addGroundDetail(material, baseUrl, {file = 'grass_albedo.jpg', scale = 3, strength = .55, wear = 0, key = 'ground'} = {}) {
  if (!material || material.userData.groundDetail) return;
  material.userData.groundDetail = true;
  const texture = detailTexture(file, baseUrl);
  material.customProgramCacheKey = () => 'arena-detail-' + key;
  material.onBeforeCompile = shader => {
    shader.uniforms.tGroundDetail = {value: texture};
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGroundWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tGroundDetail;\nvarying vec2 vGroundWorld;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec2 duv = vGroundWorld / ${scale.toFixed(2)};
          vec3 detail = texture2D(tGroundDetail, duv).rgb;
          vec3 detailMean = textureLod(tGroundDetail, duv, 12.0).rgb + 1e-3;
          // Variação larga (manchas de desgaste), para a repetição não aparecer.
          float wear = texture2D(tGroundDetail, vGroundWorld / ${(scale * 9.7).toFixed(2)}).g / detailMean.g;
          float near = 1.0 - smoothstep(35.0, 120.0, length(vViewPosition));
          diffuseColor.rgb *= mix(vec3(1.0), clamp(detail / detailMean, 0.45, 1.7), ${strength.toFixed(2)} * near);
          diffuseColor.rgb *= mix(1.0, clamp(wear, .8, 1.25), ${wear.toFixed(2)});
        }`);
  };
  material.needsUpdate = true;
}

// Asfalto: algumas ruas saíram do Blender com as faces viradas para baixo
// (normais e ordem dos vértices invertidas). Vista de cima, a face de cima era
// descartada e só a lateral aparecia, como uma linha preta na borda. Aqui a malha
// é desvirada e todas as normais apontam para cima, para a lateral da pista
// receber a mesma luz do asfalto.
function fixRoadMesh(mesh) {
  const geometry = mesh.geometry, normal = geometry?.attributes.normal;
  if (!normal || geometry.userData.roadFixed) return;
  let down = 0, up = 0;
  for (let i = 0; i < normal.count; i++) { const y = normal.getY(i); if (y < -.5) down++; else if (y > .5) up++; }
  if (down > up) {
    if (geometry.index) {
      const index = geometry.index.array;
      for (let i = 0; i < index.length; i += 3) { const t = index[i + 1]; index[i + 1] = index[i + 2]; index[i + 2] = t; }
      geometry.index.needsUpdate = true;
    } else {
      for (const attribute of Object.values(geometry.attributes)) {
        const n = attribute.itemSize, a = attribute.array, tmp = new a.constructor(n);
        for (let i = 0; i < attribute.count; i += 3) { tmp.set(a.subarray((i + 1) * n, (i + 2) * n)); a.copyWithin((i + 1) * n, (i + 2) * n, (i + 3) * n); a.set(tmp, (i + 2) * n); }
        attribute.needsUpdate = true;
      }
    }
  }
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0);
  normal.needsUpdate = true; geometry.userData.roadFixed = true;
}

const GLASS_MATERIAL = /vidro|glass|janela_vidro/i;

// Lote 2 (memória GPU): cada bloco .glb embute as MESMAS texturas (telha,
// tijolo, rebocos, asfalto, atlas de árvores...). Sem compartilhar, cada bloco
// carregado sobe uma cópia própria para a GPU (~21 MiB por bloco na amostra
// medida: 12 texturas 512² + atlas 1024², com mipmaps). Aqui o material do
// bloco é trocado por um compartilhado entre blocos, com a mesma aparência:
// a chave é nome do material + nome/dimensões/parâmetros de cada textura +
// propriedades do material. Fica de fora o chão do bloco (textura única por
// bloco, M_ground_<x>_<z>) e qualquer material já compartilhado (casas, vias,
// portas). Contagem de referências por bloco: quando o último bloco que usa
// o material descarrega, ele e as texturas são liberados da GPU.
const sharedChunkMaterials = new Map();   // chave -> material
const TEXTURE_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'displacementMap', 'lightMap', 'envMap', 'specularMap'];
function sharedMaterialKey(material) {
  const name = material?.name || '';
  if (!name || /ground|terreno/i.test(name) || material.userData?.shared) return null;
  const parts = [name, material.type,
    material.color?.getHexString?.() || '', material.emissive?.getHexString?.() || '',
    material.roughness ?? '', material.metalness ?? '', material.opacity ?? '',
    material.transparent ? 1 : 0, material.side ?? '', material.alphaTest ?? '',
    material.vertexColors ? 1 : 0, material.flatShading ? 1 : 0, material.envMapIntensity ?? '',
    material.normalScale?.x ?? '', material.normalScale?.y ?? '', material.bumpScale ?? '',
    material.aoMapIntensity ?? '', material.emissiveIntensity ?? '', material.metalnessMap ? 1 : 0];
  for (const slot of TEXTURE_SLOTS) {
    const texture = material[slot];
    if (!texture) continue;
    // Sem nome estável da imagem não há como provar que é a mesma textura.
    if (!texture.name || /ground|terreno/i.test(texture.name)) return null;
    const image = texture.image || {};
    parts.push(slot, texture.name, image.width || 0, image.height || 0,
      texture.colorSpace || '', texture.wrapS, texture.wrapT, texture.flipY ? 1 : 0,
      texture.repeat?.x ?? 1, texture.repeat?.y ?? 1, texture.offset?.x ?? 0, texture.offset?.y ?? 0,
      texture.rotation ?? 0, texture.anisotropy ?? 1, texture.channel ?? 0);
  }
  return parts.join('|');
}
// Troca os materiais do bloco pelos compartilhados e devolve o conjunto usado
// (para a contagem de referências no descarte). Idempotente por cena.
function shareChunkMaterials(sceneRoot) {
  if (sceneRoot.userData.sharedChunkMaterials) return sceneRoot.userData.sharedChunkMaterials;
  const used = new Set();
  sceneRoot.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const swap = material => {
      const key = sharedMaterialKey(material);
      if (!key) return material;
      let shared = sharedChunkMaterials.get(key);
      if (!shared) {
        shared = material;
        shared.userData.shared = true;
        shared.userData.chunkRefs = 0;
        shared.userData.chunkKey = key;
        sharedChunkMaterials.set(key, shared);
      }
      used.add(shared);
      return shared;
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
  for (const material of used) material.userData.chunkRefs++;
  sceneRoot.userData.sharedChunkMaterials = used;
  return used;
}
function releaseChunkMaterials(sceneRoot) {
  const used = sceneRoot.userData.sharedChunkMaterials;
  if (!used) return;
  sceneRoot.userData.sharedChunkMaterials = null;
  for (const material of used) {
    material.userData.chunkRefs = Math.max(0, (material.userData.chunkRefs || 1) - 1);
    if (material.userData.chunkRefs > 0) continue;
    sharedChunkMaterials.delete(material.userData.chunkKey);
    for (const slot of TEXTURE_SLOTS) material[slot]?.dispose?.();
    material.dispose();
  }
}
function makeGlass(material) {
  if (material.userData.glass) return;
  material.userData.glass = true;
  material.transparent = true;
  material.opacity = .18;
  material.depthWrite = false;
  material.side = THREE.DoubleSide;
  material.color?.setRGB(.55, .66, .68);
  material.roughness = .05; material.metalness = 0;
  material.needsUpdate = true;
}

// Fase 2 (CPU): o bloco do mapa nunca se move depois de carregado. Congelar a
// matriz local de cada no evita recalcular matrizes de milhares de nos estaticos
// a cada renderizacao (principal, sombra, luneta). Filhos dinamicos (portas,
// moveis) continuam livres: so o pai fica fixo. Ossos ficam de fora por seguranca.
function freezeStatic(root) {
  root.traverse(o => { if (o.isBone) return; o.matrixAutoUpdate = false; o.updateMatrix(); });
}

// Fase 4 (CPU): miudeza/interior/vidro nao projeta sombra perceptivel (o texel
// da sombra do sol tem ~6-7 cm); fora do shadow pass, sem mudar a imagem.
const NO_SHADOW_NAME = /(^|[_\-. ])(interior|interno|tapete|rug|quadro|poster|detalhe|miudeza|decoracao|decoração)([_\-. ]|$)/i;
const NO_SHADOW_MATERIAL = /(^|[_\-. ])(interno|interior)([_\-. ]|$)/i;
function isTinyMesh(mesh) {
  const geometry = mesh.geometry; if (!geometry) return false;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const b = geometry.boundingBox, e = mesh.matrixWorld.elements;
  const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]);
  return (b.max.x - b.min.x) * sx <= .12 && (b.max.y - b.min.y) * sy <= .12 && (b.max.z - b.min.z) * sz <= .12;
}

// Fase 3 (CPU): chave numerica de celula em vez de string "cx,cz" nas consultas
// quentes (colisores, chunkAt). Fora da faixa +-32768 celulas cai para a string
// antiga: o Map aceita chaves mistas e o resultado e identico para qualquer entrada.
function cellKey(cx, cz) {
  return cx >= -32768 && cx < 32768 && cz >= -32768 && cz < 32768
    ? (cx + 32768) * 65536 + (cz + 32768)
    : cx + ',' + cz;
}

export async function loadMapManifest(url) {
  const response = await fetch(url, {cache: 'no-cache'});
  if (!response.ok) return null;
  const manifest = await response.json();
  if (!manifest || !Array.isArray(manifest.chunks) || !manifest.chunks.length) throw new Error('manifesto do mapa sem blocos');
  // Aceita também os nomes em português que o exportador do Blender usa.
  if (!manifest.chunkSize && manifest.tamanhoPedaco) manifest.chunkSize = manifest.tamanhoPedaco;
  if (!manifest.name && manifest.regiao) manifest.name = manifest.regiao;
  if (!manifest.bounds && manifest.limites?.min && manifest.limites?.max) manifest.bounds = [...manifest.limites.min, ...manifest.limites.max];
  return manifest;
}

export function createChunkedMap(scene, manifest, {baseUrl, renderer, construcoes = null, vias = null} = {}) {
  const root = new THREE.Group(); root.name = `mapa Blender — ${manifest.name || 'sem nome'}`;
  scene.add(root);
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const chunkSize = Number(manifest.chunkSize) || 250;
  const radii = {load: 450, lod1: 900, unload: 1200, ...(manifest.streaming || {})};
  const fallbackHeight = Number(manifest.defaultHeight) || 0;
  const buildingColliders = [];
  const chunks = manifest.chunks.map(c => ({
    ...c, state: 'idle', lod: -1, group: null, heights: null, colliders: [],
    bounds: c.bounds || (c.min && c.max ? [c.min[0], c.min[1], c.max[0], c.max[1]] : null) || [(c.x ?? c.cx) * chunkSize, (c.z ?? c.cz) * chunkSize, ((c.x ?? c.cx) + 1) * chunkSize, ((c.z ?? c.cz) + 1) * chunkSize]
  }));
  // Limites do mapa inteiro (o jogador não sai deles).
  const limits = manifest.bounds || chunks.reduce((r, c) => [Math.min(r[0], c.bounds[0]), Math.min(r[1], c.bounds[1]), Math.max(r[2], c.bounds[2]), Math.max(r[3], c.bounds[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  // Índice espacial: célula do tamanho do bloco -> blocos que a cobrem.
  const index = new Map();
  for (const chunk of chunks) {
    const [minX, minZ, maxX, maxZ] = chunk.bounds;
    for (let cx = Math.floor(minX / chunkSize); cx <= Math.floor((maxX - 1e-6) / chunkSize); cx++)
      for (let cz = Math.floor(minZ / chunkSize); cz <= Math.floor((maxZ - 1e-6) / chunkSize); cz++) {
        const key = cellKey(cx, cz); if (!index.has(key)) index.set(key, []); index.get(key).push(chunk);
      }
  }
  const chunkAt = (x, z) => {
    const list = index.get(cellKey(Math.floor(x / chunkSize), Math.floor(z / chunkSize)));
    if (!list) return undefined;
    for (const c of list) if (c.heights && x >= c.bounds[0] && x <= c.bounds[2] && z >= c.bounds[1] && z <= c.bounds[3]) return c;
    return undefined;
  };

  // Altura em coordenadas do mundo do jogo (x leste, z sul).
  function worldHeight(x, z) { return sampleGrid(x, z, 'heights', fallbackHeight); }
  // Altura da superfície da água no ponto (ou -Infinity onde não há água).
  function waterLevel(x, z) { return sampleGrid(x, z, 'water', -Infinity); }
  // Fase 3 (CPU): blocked() chama isto a cada consulta. Bloco sem agua
  // (chunk.water null) responde 0 so com a busca do bloco, sem amostrar as
  // grades de agua/altura; com agua, uma busca de bloco serve as duas grades.
  function waterDepth(x, z) {
    const chunk = chunkAt(x, z);
    if (!chunk?.water) return 0;
    const level = sampleGrid(x, z, 'water', -Infinity, chunk);
    return level === -Infinity ? 0 : Math.max(0, level - sampleGrid(x, z, 'heights', fallbackHeight, chunk));
  }
  // Grama no ponto (mundo): 0 onde não nasce (rua, casa, água, fora dos blocos
  // completos); senão a densidade, pela cor do chão, e a cor para tingir o tufo.
  const grassSample = {density: 0, r: 1, g: 1, b: 1};
  function grassAt(x, z) {
    grassSample.density = 0;
    const chunk = chunkAt(x, z);
    if (!chunk?.mask) return grassSample;
    const h = chunk.heights, gx = Math.round((x - chunk.bounds[0]) / HEIGHT_CELL), gz = Math.round((z - chunk.bounds[1]) / HEIGHT_CELL);
    if (gx < 0 || gz < 0 || gx >= h.w || gz >= h.d) return grassSample;
    const k = gz * h.w + gx;
    if (chunk.mask[k]) return grassSample;
    if (chunk.water && chunk.water.data[k] > h.data[k] - .1) return grassSample;
    const color = chunk.groundColor;
    if (!color) { grassSample.density = .7; return grassSample; }
    const r = color[k * 3] / 255, g = color[k * 3 + 1] / 255, b = color[k * 3 + 2] / 255;
    // Verde e claro o bastante = campo; marrom/escuro = terra, cascalho, chão de mata.
    const green = g - Math.max(r * .92, b), light = (r + g + b) / 3;
    grassSample.density = Math.max(0, Math.min(1, green * 9 + .15)) * Math.min(1, Math.max(0, (light - .08) * 8));
    grassSample.r = r; grassSample.g = g; grassSample.b = b;
    return grassSample;
  }
  function sampleGrid(x, z, key, fallback, knownChunk) {
    const chunk = knownChunk === undefined ? chunkAt(x, z) : knownChunk;
    if (!chunk || !chunk[key]) return fallback;
    const h = chunk[key], gx = (x - chunk.bounds[0]) / HEIGHT_CELL, gz = (z - chunk.bounds[1]) / HEIGHT_CELL;
    const ix = Math.max(0, Math.min(h.w - 2, Math.floor(gx))), iz = Math.max(0, Math.min(h.d - 2, Math.floor(gz)));
    const fx = Math.max(0, Math.min(1, gx - ix)), fz = Math.max(0, Math.min(1, gz - iz)), k = iz * h.w + ix;
    const a = h.data[k], b = h.data[k + 1], c = h.data[k + h.w], d = h.data[k + h.w + 1];
    if (key === 'water') { const m = Math.max(a, b, c, d); return m; }
    return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
  }
  // Mesma convenção do mapa procedural: x lógico = x + 5000, z lógico = 5000 - z.
  const terrainHeight = (x, z) => (Number.isFinite(x) && Number.isFinite(z) ? worldHeight(x - 5000, 5000 - z) : fallbackHeight);

  function extractChunkData(chunk, gltfScene) {
    gltfScene.updateMatrixWorld(true);
    const [minX, minZ, maxX, maxZ] = chunk.bounds;
    const w = Math.round((maxX - minX) / HEIGHT_CELL) + 1, d = Math.round((maxZ - minZ) / HEIGHT_CELL) + 1;
    const data = new Float32Array(w * d).fill(-Infinity);
    let water = null, groundUv = null;
    const mask = new Uint8Array(w * d), groundObjects = [];
    const colliders = [], loot = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const position3 = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale3 = new THREE.Vector3(), euler = new THREE.Euler();
    gltfScene.traverse(object => {
      const name = object.name || object.parent?.name || '';
      const extras = {...(object.parent?.userData || {}), ...(object.userData || {})};
      if (!object.isMesh) {
        // Pontos de loot: nós vazios LOOT_* com extras loot_tier / loot_local.
        if (LOOT_NAME.test(object.name || '')) {
          object.getWorldPosition(position3);
          loot.push({x: position3.x, y: position3.y, z: position3.z, tier: extras.loot_tier || 'comum', local: extras.loot_local || '', id: object.name, chunkId: chunk.id});
        }
        return;
      }
      if (COLLIDER_NAME.test(name) || extras.arena_collider) {
        // Caixa orientada: o cubo do Blender com escala e rotação só em Y.
        object.matrixWorld.decompose(position3, quaternion, scale3);
        const geometry = object.geometry; if (!geometry.boundingBox) geometry.computeBoundingBox();
        const gb = geometry.boundingBox, center = gb.getCenter(new THREE.Vector3()).multiply(scale3).applyQuaternion(quaternion).add(position3);
        const sw = (gb.max.x - gb.min.x) * Math.abs(scale3.x), sh = (gb.max.y - gb.min.y) * Math.abs(scale3.y), sd = (gb.max.z - gb.min.z) * Math.abs(scale3.z);
        const yaw = euler.setFromQuaternion(quaternion, 'YXZ').y;
        const collider = {x: center.x, z: center.z, w: sw, d: sd, y: center.y - sh / 2, h: sh, chunkId: chunk.id, mapChunk: true, name: object.name};
        if (Math.abs(Math.sin(yaw)) > 1e-3) { collider.yaw = yaw; collider.cos = Math.cos(yaw); collider.sin = Math.sin(yaw); }
        colliders.push(collider);
        object.visible = false;
        return;
      }
      object.castShadow = extras.arena_cast_shadow !== false; object.receiveShadow = true;
      const isWater = WATER_NAME.test(name);
      if (isWater) { object.castShadow = false; if (!water) water = new Float32Array(w * d).fill(-Infinity); rasterize(object, water); return; }
      if (ROAD_NAME.test(name)) { rasterize(object, null, null, MASK_ROAD); return; }
      if (SIDEWALK_NAME.test(name) && /_top/i.test(name)) { rasterize(object, data); rasterize(object, null, null, MASK_STRUCTURE); return; }
      if (!(GROUND_NAME.test(name) || extras.arena_ground)) return;
      if (!groundUv && object.geometry.attributes.uv) groundUv = new Float32Array(w * d * 2).fill(-1);
      groundObjects.push(object);
      rasterize(object, data, object.geometry.attributes.uv ? groundUv : null);
    });
    // Rasteriza os triângulos vistos de cima, guardando a maior altura por célula.
    // data: grade de altura (guarda a maior); uvOut: UV do chão na célula; maskBit: só marca a máscara.
    function rasterize(object, data, uvOut = null, maskBit = 0) {
      const geometry = object.geometry, position = geometry.attributes.position, idx = geometry.index, uv = geometry.attributes.uv;
      const count = idx ? idx.count : position.count;
      for (let i = 0; i < count; i += 3) {
        const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
        a.fromBufferAttribute(position, i0).applyMatrix4(object.matrixWorld);
        b.fromBufferAttribute(position, i1).applyMatrix4(object.matrixWorld);
        c.fromBufferAttribute(position, i2).applyMatrix4(object.matrixWorld);
        const x0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - minX) / HEIGHT_CELL)), x1 = Math.min(w - 1, Math.floor((Math.max(a.x, b.x, c.x) - minX) / HEIGHT_CELL));
        const z0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) - minZ) / HEIGHT_CELL)), z1 = Math.min(d - 1, Math.floor((Math.max(a.z, b.z, c.z) - minZ) / HEIGHT_CELL));
        const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
        if (Math.abs(det) < 1e-9) continue;
        for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) {
          const px = minX + gx * HEIGHT_CELL, pz = minZ + gz * HEIGHT_CELL;
          const l1 = ((b.z - c.z) * (px - c.x) + (c.x - b.x) * (pz - c.z)) / det;
          const l2 = ((c.z - a.z) * (px - c.x) + (a.x - c.x) * (pz - c.z)) / det;
          const l3 = 1 - l1 - l2;
          if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
          const k = gz * w + gx;
          if (maskBit) { mask[k] |= maskBit; continue; }
          const y = l1 * a.y + l2 * b.y + l3 * c.y;
          if (y > data[k]) {
            data[k] = y;
            if (uvOut) { uvOut[k * 2] = l1 * uv.getX(i0) + l2 * uv.getX(i1) + l3 * uv.getX(i2); uvOut[k * 2 + 1] = l1 * uv.getY(i0) + l2 * uv.getY(i1) + l3 * uv.getY(i2); }
          }
        }
      }
    }
    // Construções novas no lugar das casas antigas (colisões, portas e loot).
    construcoes?.applyToChunkData(chunk, gltfScene, colliders, loot);
    // Células sem chão (buracos, bordas): copia a vizinha mais próxima já preenchida.
    let filled = 0;
    for (let i = 0; i < data.length; i++) if (data[i] !== -Infinity) filled++;
    if (!filled) data.fill(fallbackHeight);
    else for (let pass = 0; pass < 64 && filled < data.length; pass++) {
      const copy = data.slice();
      for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
        const k = z * w + x; if (copy[k] !== -Infinity) continue;
        let sum = 0, n = 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= w || nz >= d) continue; const v = copy[nz * w + nx]; if (v !== -Infinity) { sum += v; n++; } }
        if (n) { data[k] = sum / n; filled++; }
      }
    }
    for (let i = 0; i < data.length; i++) if (data[i] === -Infinity) data[i] = fallbackHeight;
    // Pisos e paredes no nível do chão: sem grama dentro das casas nem encostada na
    // parede (o tufo tem ~0,6 m de raio e atravessaria a parede para dentro).
    for (const col of colliders) {
      const ground = data[Math.max(0, Math.min(d - 1, Math.round((col.z - minZ) / HEIGHT_CELL))) * w + Math.max(0, Math.min(w - 1, Math.round((col.x - minX) / HEIGHT_CELL)))];
      if (col.y > ground + 1.2) continue;
      const reach = Math.hypot(col.w, col.d) / 2 + .9, cos = col.cos ?? 1, sin = col.sin ?? 0;
      const gx0 = Math.max(0, Math.floor((col.x - reach - minX) / HEIGHT_CELL)), gx1 = Math.min(w - 1, Math.ceil((col.x + reach - minX) / HEIGHT_CELL));
      const gz0 = Math.max(0, Math.floor((col.z - reach - minZ) / HEIGHT_CELL)), gz1 = Math.min(d - 1, Math.ceil((col.z + reach - minZ) / HEIGHT_CELL));
      for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
        const dx = minX + gx * HEIGHT_CELL - col.x, dz = minZ + gz * HEIGHT_CELL - col.z;
        if (Math.abs(dx * cos - dz * sin) <= col.w / 2 + .75 && Math.abs(dx * sin + dz * cos) <= col.d / 2 + .75) mask[gz * w + gx] |= MASK_STRUCTURE;
      }
    }
    // Móveis não entram na busca de portas (não são verga, parede nem peitoril).
    const doors = detectDoors(colliders.filter(c => !c.movel));
    return {heights: {w, d, data}, water: water ? {w, d, data: water} : null, colliders, loot, mask, doors, color: groundColor(groundObjects, groundUv, w * d)};
  }

  // Cor do chão em cada célula (lida da textura do próprio bloco): define onde
  // a grama nasce e de que cor ela fica.
  function groundColor(objects, uvs, cells) {
    const image = objects.map(o => (Array.isArray(o.material) ? o.material[0] : o.material)?.map?.image).find(Boolean);
    if (!image || !uvs) return null;
    try {
      const iw = image.width, ih = image.height, canvas = document.createElement('canvas'); canvas.width = iw; canvas.height = ih;
      const g = canvas.getContext('2d', {willReadFrequently: true}); g.drawImage(image, 0, 0);
      const pixels = g.getImageData(0, 0, iw, ih).data, color = new Uint8Array(cells * 3);
      for (let k = 0; k < cells; k++) {
        const u = uvs[k * 2], v = uvs[k * 2 + 1];
        if (u < -.5) continue;
        const px = Math.max(0, Math.min(iw - 1, Math.floor((u - Math.floor(u)) * iw))), py = Math.max(0, Math.min(ih - 1, Math.floor((v - Math.floor(v)) * ih))), p = (py * iw + px) * 4;
        color[k * 3] = pixels[p]; color[k * 3 + 1] = pixels[p + 1]; color[k * 3 + 2] = pixels[p + 2];
      }
      return color;
    } catch (error) { console.warn('[mapa] cor do chão indisponível', error); return null; }
  }

  const fileFor = (chunk, lod) => lod === 1 && chunk.lod1 ? chunk.lod1 : chunk.file;
  let loading = 0, chunksVersion = 0, lootCache = [], lootCacheVersion = -1, lastViewAt = 0, lastViewX = Infinity, lastViewZ = Infinity;
  async function loadChunk(chunk, lod) {
    chunk.state = 'loading'; loading++;
    try {
      const gltf = await loader.loadAsync(new URL(fileFor(chunk, lod), baseUrl).href);
      if (construcoes?.hasChunk(chunk.id)) await construcoes.ready(chunk.id, lod);
      // Urbanismo: ruas, calçadas e muros novos entram na cena; ruas antigas saem.
      if (vias?.hasChunk(chunk.id)) await vias.apply(chunk, gltf.scene, lod);
      // Lote 2: materiais/texturas repetidos entre blocos viram compartilhados
      // (o chão, único por bloco, fica fora; ver shareChunkMaterials).
      shareChunkMaterials(gltf.scene);
      // A grade de altura e as colisões vêm sempre do LOD0 (o detalhado); o LOD1 é só visual.
      // Só o LOD0 tem chão detalhado, colisões e loot; longe, o bloco é só visual.
      if (lod === 0 && !chunk.heights) {
        const extracted = extractChunkData(chunk, gltf.scene);
        chunk.heights = extracted.heights; chunk.water = extracted.water; chunk.loot = extracted.loot; chunk.mask = extracted.mask; chunk.groundColor = extracted.color;
        chunk.doorSpecs = extracted.doors;
        setColliders(chunk, extracted.colliders);
      } else if (lod !== 0 && chunk.heights) { chunk.heights = null; chunk.water = null; chunk.mask = null; chunk.groundColor = null; chunk.loot = []; chunk.doorSpecs = null; setColliders(chunk, []); }
      if (chunk.state !== 'loading') { disposeObject(gltf.scene); chunk.state = chunk.group ? 'ready' : 'idle'; return; }
      // Matrizes mundiais uma vez no carregamento: a regra de miudeza abaixo mede
      // o tamanho real da malha; depois a subarvore estatica e congelada (Fase 2).
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        // Fase C: instanciados do bloco (arvores INST_ etc.) com bounding
        // sphere das instancias calculada ja na carga: frustum culling vale
        // desde o 1o quadro, sem depender do calculo preguicoso do render.
        if (o.isInstancedMesh && o.computeBoundingSphere) o.computeBoundingSphere();
        const name = o.name || o.parent?.name || '';
        if (COLLIDER_NAME.test(name)) { o.visible = false; o.castShadow = false; return; }
        o.receiveShadow = true;
        // Longe (LOD1) nada projeta sombra: a sombra do sol só cobre os arredores do jogador.
        // Vias planas (rua, calcada, ponte) nao projetam sombra util: fora do shadow pass.
        // Interior/miudeza/vidro (Fase 4) idem: sombra imperceptivel, custo real.
        const materials = Array.isArray(o.material) ? o.material : [o.material];
        const noShadow = NO_SHADOW_NAME.test(name) || materials.every(m => NO_SHADOW_MATERIAL.test(m?.name || '') || m?.transparent);
        o.castShadow = lod === 0 && !noShadow && !GROUND_NAME.test(name) && !WATER_NAME.test(name) && !ROAD_NAME.test(name) && !SIDEWALK_NAME.test(name);
        if (o.castShadow && !o.isInstancedMesh && isTinyMesh(o)) o.castShadow = false;
        if (GROUND_NAME.test(name)) for (const m of Array.isArray(o.material) ? o.material : [o.material]) addGroundDetail(m, baseUrl);
        // Vidro das janelas: o material do Blender vem opaco (quase preto). Aqui vira
        // vidro transparente dos dois lados, sem sombra, para ver através da janela.
        const glassMaterials = (Array.isArray(o.material) ? o.material : [o.material]).filter(m => GLASS_MATERIAL.test(m?.name || ''));
        if (glassMaterials.length) {
          for (const m of glassMaterials) makeGlass(m);
          if (glassMaterials.length === (Array.isArray(o.material) ? o.material.length : 1)) { o.castShadow = false; o.renderOrder = 2; }
        }
        if (ROAD_NAME.test(name)) {
          fixRoadMesh(o);
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            if (/asfalto|asphalt/i.test(m?.name || '')) addGroundDetail(m, baseUrl, {file: 'asphalt_albedo.jpg', scale: 2.2, strength: .7, wear: .5, key: 'asphalt'});
            else if (/^M_terra$/i.test(m?.name || '')) addGroundDetail(m, baseUrl, {file: 'dirt_albedo.jpg', scale: 3, strength: .8, wear: .4, key: 'dirt'});
          }
        }
      });
      // Fase 2: congela o bloco estatico ANTES de construcoes/moveis/portas
      // entrarem: casas ja nascem congeladas (construcoes.js) e moveis/portas
      // precisam continuar dinamicos.
      freezeStatic(gltf.scene);
      construcoes?.applyToChunkVisual(chunk, gltf.scene, lod);
      if (chunk.group) { root.remove(chunk.group); disposeObject(chunk.group); }
      chunk.group = gltf.scene; chunk.group.name = `bloco ${chunk.id} LOD${lod}`; root.add(chunk.group);
      setDoors(chunk, lod === 0 && chunk.doorSpecs ? buildDoors(chunk.doorSpecs, chunk.group, chunk.id, new URL('../terrain/door_wood.jpg', baseUrl).href) : null);
      // Fase F: chunksVersion so sobe quando o bloco completo (LOD0) entra
      // ou sai: e ele que dispara rebuild da grama de perto, indice de
      // prompts/loot e cache de altura dos bots, e nada disso muda com um
      // bloco longe (LOD1, so visual) chegando/saindo. Efeito colateral
      // conhecido: o cache de alvos de tiro (index.html, chaveado nesta
      // versao) so passa a incluir/excluir o visual longe na proxima
      // mudanca de bloco perto; perto do jogador nada muda.
      if (lod === 0 || chunk.lod === 0) chunksVersion++;
      chunk.lod = lod; chunk.state = 'ready';
      applyEnvironmentIntensity(chunk.group);
    } catch (error) {
      console.warn('[mapa] falha ao carregar bloco', chunk.id, error);
      chunk.state = 'failed';
    } finally { loading--; }
  }

  // Portas do bloco: entram na lista de portas do mapa (tecla E / botão PORTA) e
  // a colisão de cada uma entra nas colisões enquanto o bloco está completo.
  const doors = [];
  // Fase 3 (CPU): entradas que nao sao do bloco (portas, pecas do jogador)
  // indexadas por celula em extraCells, para collidersNear nao varrer a lista
  // ativa inteira a cada consulta. extraSyncLength detecta mutacao externa da
  // lista (push de peca muda o tamanho; setter e setDoors invalidam abaixo).
  let extraColliders = [], extraCells = new Map(), extraSyncLength = -1;
  function setDoors(chunk, built) {
    for (let i = doors.length - 1; i >= 0; i--) if (doors[i].collider.chunkId === chunk.id) doors.splice(i, 1);
    for (let i = buildingColliders.length - 1; i >= 0; i--) if (buildingColliders[i].chunkId === chunk.id && buildingColliders[i].door) buildingColliders.splice(i, 1);
    extraSyncLength = -1;
    if (!built) return;
    doors.push(...built.doors); buildingColliders.push(...built.colliders);
  }

  // Colisões ativas: com a vila cheia há ~25 mil caixas nos blocos carregados, e o
  // jogo percorre a lista inteira a cada consulta (andar, subir, encostar a arma).
  // buildingColliders guarda só as caixas dos quadrados de 32 m em volta do jogador
  // (até ~96 m); as do resto do bloco ficam em chunk.colliders, num índice por quadrado.
  // Entradas que não são do mapa (peças de construção, portas) ficam sempre.
  const COLLIDER_CELL = 32, COLLIDER_NEAR = 2;
  let activeCell = null, activeX = 0, activeZ = 0, stamp = 0;
  // Fase 3 (CPU): celula -> blocos que tem colisores nela. collidersNear olha
  // so os blocos das celulas da consulta, em vez de varrer todos os blocos do
  // mapa a cada chamada. Mantido em setColliders (carga/descarga/troca de LOD).
  const colliderChunkIndex = new Map();
  function indexColliders(chunk) {
    const cells = new Map();
    for (const c of chunk.colliders) {
      const r = Math.hypot(Number(c.w) || 0, Number(c.d) || 0) / 2;
      for (let cx = Math.floor((c.x - r) / COLLIDER_CELL); cx <= Math.floor((c.x + r) / COLLIDER_CELL); cx++)
        for (let cz = Math.floor((c.z - r) / COLLIDER_CELL); cz <= Math.floor((c.z + r) / COLLIDER_CELL); cz++) {
          const key = cellKey(cx, cz); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(c);
        }
    }
    chunk.colliderCells = cells;
    chunk.colliderCellKeys = [...cells.keys()];
  }
  function rebuildExtraCells() {
    extraCells = new Map();
    for (const c of extraColliders) {
      const r = Math.hypot(Number(c.w) || 0, Number(c.d) || 0) / 2;
      for (let cx = Math.floor((c.x - r) / COLLIDER_CELL); cx <= Math.floor((c.x + r) / COLLIDER_CELL); cx++)
        for (let cz = Math.floor((c.z - r) / COLLIDER_CELL); cz <= Math.floor((c.z + r) / COLLIDER_CELL); cz++) {
          const key = cellKey(cx, cz); if (!extraCells.has(key)) extraCells.set(key, []); extraCells.get(key).push(c);
        }
    }
  }
  // Ressincroniza o indice de extras se a lista ativa mudou por fora
  // (peca de construcao entrou via push, por exemplo). Uma varredura so
  // quando muda; nas consultas seguintes vale o indice.
  function syncExtraColliders() {
    if (extraSyncLength === buildingColliders.length) return;
    extraColliders = buildingColliders.filter(c => !c.mapChunk || c.door);
    rebuildExtraCells();
    extraSyncLength = buildingColliders.length;
  }
  function refreshActiveColliders(x, z, force = false) {
    const cx = Math.floor(x / COLLIDER_CELL), cz = Math.floor(z / COLLIDER_CELL), key = cellKey(cx, cz);
    activeX = x; activeZ = z;
    if (!force && key === activeCell) return;
    activeCell = key; stamp++;
    const keep = buildingColliders.filter(c => !c.mapChunk || c.door);
    buildingColliders.length = 0;
    for (const c of keep) buildingColliders.push(c);
    for (const chunk of chunks) {
      if (!chunk.colliderCells) continue;
      const [minX, minZ, maxX, maxZ] = chunk.bounds, reach = (COLLIDER_NEAR + 1) * COLLIDER_CELL + 80;
      if (x < minX - reach || x > maxX + reach || z < minZ - reach || z > maxZ + reach) continue;
      for (let i = cx - COLLIDER_NEAR; i <= cx + COLLIDER_NEAR; i++) for (let k = cz - COLLIDER_NEAR; k <= cz + COLLIDER_NEAR; k++)
        for (const c of chunk.colliderCells.get(cellKey(i, k)) || []) if (c.__stamp !== stamp) { c.__stamp = stamp; buildingColliders.push(c); }
    }
    // Os extras sao exatamente o keep: indice deles ja sai sincronizado daqui.
    extraColliders = keep; rebuildExtraCells(); extraSyncLength = buildingColliders.length;
  }
  // Consulta espacial (Fase 2): só as caixas perto do ponto, usando o índice
  // de células de 32 m que já existe. Antes cada consulta do jogo (andar,
  // bots, linha de vista, parkour) varria buildingColliders inteira.
  // As caixas foram indexadas em todas as células do seu círculo envolvente,
  // então basta olhar as células que o círculo da consulta toca.
  let queryStamp = 0;
  // Fase 3 (CPU): mesmo conjunto de antes, sem varrer todos os blocos nem a
  // lista ativa. Candidatos vem das celulas tocadas pela consulta: blocos via
  // colliderChunkIndex (com a mesma rejeicao por bounds de antes) e extras via
  // extraCells (com o mesmo filtro exato de distancia de antes). A ordem dos
  // itens pode mudar; os chamadores usam qualquer/melhor-por-valor.
  function collidersNear(x, z, radius, out = []) {
    out.length = 0;
    queryStamp++;
    const r = Math.max(0, radius || 0);
    syncExtraColliders();
    for (let i = Math.floor((x - r) / COLLIDER_CELL); i <= Math.floor((x + r) / COLLIDER_CELL); i++)
      for (let k = Math.floor((z - r) / COLLIDER_CELL); k <= Math.floor((z + r) / COLLIDER_CELL); k++) {
        const key = cellKey(i, k);
        const chunkList = colliderChunkIndex.get(key);
        if (chunkList) for (const chunk of chunkList) {
          const [minX, minZ, maxX, maxZ] = chunk.bounds;
          if (x < minX - r - 40 || x > maxX + r + 40 || z < minZ - r - 40 || z > maxZ + r + 40) continue;
          const cell = chunk.colliderCells.get(key);
          if (cell) for (const c of cell)
            if (c.__qstamp !== queryStamp) { c.__qstamp = queryStamp; out.push(c); }
        }
        const extraList = extraCells.get(key);
        if (extraList) for (const c of extraList) {
          if (c.__qstamp === queryStamp) continue;
          const reach = Math.hypot(Number(c.w) || 0, Number(c.d) || 0) / 2 + r;
          if (Math.abs(c.x - x) <= reach && Math.abs(c.z - z) <= reach) { c.__qstamp = queryStamp; out.push(c); }
        }
      }
    return out;
  }
  function setColliders(chunk, colliders) {
    if (chunk.colliderCellKeys) for (const key of chunk.colliderCellKeys) {
      const list = colliderChunkIndex.get(key); if (!list) continue;
      const at = list.indexOf(chunk); if (at >= 0) list.splice(at, 1);
      if (!list.length) colliderChunkIndex.delete(key);
    }
    chunk.colliders = colliders; indexColliders(chunk);
    for (const key of chunk.colliderCellKeys) {
      let list = colliderChunkIndex.get(key);
      if (!list) colliderChunkIndex.set(key, list = []);
      list.push(chunk);
    }
    refreshActiveColliders(activeX, activeZ, true);
  }

  function unloadChunk(chunk) {
    setDoors(chunk, null); chunk.doorSpecs = null;
    if (chunk.group) { root.remove(chunk.group); disposeObject(chunk.group); }
    // Fase F: descarregar bloco longe nao muda grama/loot/altura (ver loadChunk).
    if (chunk.lod === 0) chunksVersion++;
    chunk.group = null; chunk.lod = -1; chunk.state = 'idle';
    chunk.heights = null; chunk.water = null; chunk.mask = null; chunk.groundColor = null; chunk.loot = []; setColliders(chunk, []);
  }

  let envIntensity = .85;
  function applyEnvironmentIntensity(object) {
    object.traverse(o => { (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(m => { if (m.isMeshStandardMaterial) m.envMapIntensity = envIntensity * (m.roughness > .85 ? .55 : 1); }); });
  }

  // Lote 3 (submissão): bloco longe (>90 m, fora do alcance da sombra do sol)
  // e fora do frustum da câmera não entra na travessia de desenho: o grupo
  // inteiro é desligado em vez de cada malha ser testada/descartada por vez.
  // Esfera conservadora (meia diagonal do bloco + folga de altura), então
  // nada visível some; girar a câmera religa no mesmo quadro (chamado antes
  // de renderizar). A luneta olha na mesma direção com FOV menor, logo o
  // corte vale para ela também. Colisão/loot/alvos de tiro não usam o
  // visible do grupo, então o gameplay não muda.
  const cullFrustum = new THREE.Frustum(), cullMatrix = new THREE.Matrix4(), cullSphere = new THREE.Sphere();
  function updateChunkCulling(camera) {
    if (!camera) return;
    camera.updateMatrixWorld();
    cullMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    cullFrustum.setFromProjectionMatrix(cullMatrix);
    for (const chunk of chunks) {
      if (!chunk.group) continue;
      const [minX, minZ, maxX, maxZ] = chunk.bounds;
      const dist = distanceTo(chunk, camera.position.x, camera.position.z);
      let visible = true;
      if (dist > 90) {
        cullSphere.center.set((minX + maxX) / 2, camera.position.y, (minZ + maxZ) / 2);
        cullSphere.radius = Math.hypot(maxX - minX, maxZ - minZ) / 2 + 40;
        visible = cullFrustum.intersectsSphere(cullSphere);
      }
      if (chunk.group.visible !== visible) chunk.group.visible = visible;
    }
  }

  function distanceTo(chunk, x, z) {
    const [minX, minZ, maxX, maxZ] = chunk.bounds;
    return Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));
  }

  // Chamado a cada quadro com a posição da câmera (mundo do jogo).
  function updateView(position) {
    refreshActiveColliders(position.x, position.z);
    construcoes?.updateMoveis?.(position);
    const now = performance.now(), moved = Math.hypot(position.x - lastViewX, position.z - lastViewZ);
    if (moved < 8 && now - lastViewAt < 120 && loading === 0) return;
    lastViewAt = now; lastViewX = position.x; lastViewZ = position.z;
    const wanted = [];
    for (const chunk of chunks) {
      const dist = distanceTo(chunk, position.x, position.z);
      // Histerese (Fase 2): quem já está carregado só troca de nível/descarrega
      // 30-40 m depois da fronteira, para não recarregar o bloco ao andar na borda.
      const keep = chunk.state === 'ready' ? 32 : 0;
      const lod = dist < radii.load + (chunk.lod === 0 ? keep : 0) ? 0
        : dist < radii.lod1 + (chunk.lod >= 0 ? keep + 8 : 0) && chunk.lod1 ? 1
        : dist < radii.lod1 + (chunk.lod === 0 ? keep : 0) ? 0 : -1;
      if (lod < 0) { if (dist > radii.unload && chunk.state !== 'idle' && chunk.state !== 'loading') unloadChunk(chunk); else if (dist > radii.unload && chunk.state === 'loading') chunk.state = 'cancel'; continue; }
      if (chunk.state === 'failed') continue;
      if (chunk.state === 'ready' && chunk.lod === lod) continue;
      if (chunk.state === 'loading') continue;
      wanted.push({chunk, lod, dist});
    }
    wanted.sort((p, q) => p.dist - q.dist);
    let started = 0;
    for (const item of wanted) {
      if (loading >= MAX_PARALLEL_LOADS || started >= MAX_LOAD_STARTS_PER_UPDATE) break;
      started++; loadChunk(item.chunk, item.lod);
    }
  }

  // Carrega já os blocos em volta do ponto de entrada, para o jogador não cair.
  async function preload(position) {
    activeX = position.x; activeZ = position.z;
    const near = chunks.filter(c => distanceTo(c, position.x, position.z) < Math.min(radii.load, chunkSize * 1.5));
    await Promise.all(near.map(c => loadChunk(c, 0)));
  }

  const minimapCanvas = document.createElement('canvas'); minimapCanvas.width = minimapCanvas.height = 512;
  if (manifest.minimap) {
    const image = new Image();
    image.onload = () => minimapCanvas.getContext('2d').drawImage(image, 0, 0, 512, 512);
    image.src = new URL(manifest.minimap, baseUrl).href;
  } else {
    const g = minimapCanvas.getContext('2d'); g.fillStyle = '#4f6441'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#7b8f63';
    const sx = 512 / (limits[2] - limits[0]), sz = 512 / (limits[3] - limits[1]);
    for (const chunk of chunks) { const [minX, minZ, maxX, maxZ] = chunk.bounds; g.fillRect((minX - limits[0]) * sx + 1, (minZ - limits[1]) * sz + 1, (maxX - minX) * sx - 2, (maxZ - minZ) * sz - 2); }
  }

  const spawn = manifest.spawn ? {x: Number(manifest.spawn.x) || 0, z: Number(manifest.spawn.z) || 0, yaw: Number(manifest.spawn.yaw) || 0} : null;
  return {
    root, terrainHeight, worldHeight, waterLevel, waterDepth, grassAt, limits,
    // colliderFocus (o jogo define: () => player): ao ler a lista, ela já vem com as caixas
    // em volta dessa posição, mesmo logo depois de um teletransporte (renascer, testes).
    colliderFocus: null,
    get buildingColliders() {
      const f = this.colliderFocus?.();
      if (f && Number.isFinite(f.x) && Number.isFinite(f.z)) refreshActiveColliders(f.x, f.z);
      return buildingColliders;
    },
    set buildingColliders(list) {
      if (list === buildingColliders) return;
      extraSyncLength = -1;
      const copy = [...list]; buildingColliders.length = 0; for (const c of copy) buildingColliders.push(c);
    },
    // Área do minimapa em coordenadas lógicas (x + 5000, 5000 - z): a imagem cobre exatamente os limites.
    mapView: {minX: limits[0] + 5000, maxX: limits[2] + 5000, minZ: 5000 - limits[3], maxZ: 5000 - limits[1]},
    fogDensity: Number(manifest.fogDensity) || null,
    get lootPoints() {
      // Cache por versao dos blocos: sem reconstruir a lista a cada leitura.
      if (lootCacheVersion !== chunksVersion) { lootCache = chunks.flatMap(c => c.loot || []); lootCacheVersion = chunksVersion; }
      return lootCache;
    }, pois: manifest.pois || [], minimapCanvas, spawn, preload, chunks, isBlenderMap: true,
    terrainMask: () => 1, terrainSlope: () => 0, surfaceNormal: () => new THREE.Vector3(0, 1, 0),
    isWalkable: () => true, poiById: new Map(), sectors: manifest.sectors || null, manifest, collidersNear,
    region: {colliders: [], updateAmbientVisibility() {}}, architecture: {colliders: [], doors},
    updateWater() {}, updateView, updateChunkCulling, get chunksVersion() { return chunksVersion; },
    setEnvironmentIntensity(value) { envIntensity = value; for (const c of chunks) if (c.group) applyEnvironmentIntensity(c.group); }
  };
}

function disposeObject(object) {
  releaseChunkMaterials(object);
  object.traverse(o => {
    if (o.isInstancedMesh) o.dispose();   // buffers de instância das casas longe
    if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(m => {
      if (m.userData?.shared) return;
      for (const value of Object.values(m)) if (value && value.isTexture) value.dispose();
      m.dispose();
    });
  });
}
