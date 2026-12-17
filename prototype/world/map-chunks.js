import * as THREE from 'three';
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
const HEIGHT_CELL = 1;            // m: resolução da grade de altura extraída do chão
const MAX_PARALLEL_LOADS = 2;

// Detalhe de perto no chão: a textura do bloco tem ~0,5 m por pixel, então de
// perto ela é modulada por uma textura de grama repetida a cada 3 m, que some
// com a distância. Uma textura e um programa de shader para todos os blocos.
let groundDetailTexture = null;
function addGroundDetail(material, baseUrl) {
  if (!material || material.userData.groundDetail) return;
  material.userData.groundDetail = true;
  if (!groundDetailTexture) {
    groundDetailTexture = new THREE.TextureLoader().load(new URL('../terrain/grass_albedo.jpg', baseUrl).href);
    groundDetailTexture.wrapS = groundDetailTexture.wrapT = THREE.RepeatWrapping;
    groundDetailTexture.colorSpace = THREE.SRGBColorSpace;
    groundDetailTexture.anisotropy = 4;
  }
  material.customProgramCacheKey = () => 'arena-ground-detail';
  material.onBeforeCompile = shader => {
    shader.uniforms.tGroundDetail = {value: groundDetailTexture};
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGroundWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tGroundDetail;\nvarying vec2 vGroundWorld;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec2 duv = vGroundWorld / 3.0;
          vec3 detail = texture2D(tGroundDetail, duv).rgb;
          vec3 detailMean = textureLod(tGroundDetail, duv, 12.0).rgb + 1e-3;
          float near = 1.0 - smoothstep(35.0, 120.0, length(vViewPosition));
          diffuseColor.rgb *= mix(vec3(1.0), clamp(detail / detailMean, 0.45, 1.7), .55 * near);
        }`);
  };
  material.needsUpdate = true;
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

export function createChunkedMap(scene, manifest, {baseUrl, renderer} = {}) {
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
        const key = cx + ',' + cz; if (!index.has(key)) index.set(key, []); index.get(key).push(chunk);
      }
  }
  const chunkAt = (x, z) => (index.get(Math.floor(x / chunkSize) + ',' + Math.floor(z / chunkSize)) || []).find(c => c.heights && x >= c.bounds[0] && x <= c.bounds[2] && z >= c.bounds[1] && z <= c.bounds[3]);

  // Altura em coordenadas do mundo do jogo (x leste, z sul).
  function worldHeight(x, z) { return sampleGrid(x, z, 'heights', fallbackHeight); }
  // Altura da superfície da água no ponto (ou -Infinity onde não há água).
  function waterLevel(x, z) { return sampleGrid(x, z, 'water', -Infinity); }
  function waterDepth(x, z) { const level = waterLevel(x, z); return level === -Infinity ? 0 : Math.max(0, level - worldHeight(x, z)); }
  function sampleGrid(x, z, key, fallback) {
    const chunk = chunkAt(x, z);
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
    let water = null;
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
      if (!(GROUND_NAME.test(name) || extras.arena_ground)) return;
      rasterize(object, data);
    });
    // Rasteriza os triângulos vistos de cima, guardando a maior altura por célula.
    function rasterize(object, data) {
      const geometry = object.geometry, position = geometry.attributes.position, idx = geometry.index;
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
          const y = l1 * a.y + l2 * b.y + l3 * c.y, k = gz * w + gx;
          if (y > data[k]) data[k] = y;
        }
      }
    }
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
    return {heights: {w, d, data}, water: water ? {w, d, data: water} : null, colliders, loot};
  }

  const fileFor = (chunk, lod) => lod === 1 && chunk.lod1 ? chunk.lod1 : chunk.file;
  let loading = 0;
  async function loadChunk(chunk, lod) {
    chunk.state = 'loading'; loading++;
    try {
      const gltf = await loader.loadAsync(new URL(fileFor(chunk, lod), baseUrl).href);
      // A grade de altura e as colisões vêm sempre do LOD0 (o detalhado); o LOD1 é só visual.
      // Só o LOD0 tem chão detalhado, colisões e loot; longe, o bloco é só visual.
      if (lod === 0 && !chunk.heights) {
        const extracted = extractChunkData(chunk, gltf.scene);
        chunk.heights = extracted.heights; chunk.water = extracted.water; chunk.loot = extracted.loot;
        setColliders(chunk, extracted.colliders);
      } else if (lod !== 0 && chunk.heights) { chunk.heights = null; chunk.water = null; chunk.loot = []; setColliders(chunk, []); }
      if (chunk.state !== 'loading') { disposeObject(gltf.scene); chunk.state = chunk.group ? 'ready' : 'idle'; return; }
      gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        const name = o.name || o.parent?.name || '';
        if (COLLIDER_NAME.test(name)) { o.visible = false; return; }
        o.receiveShadow = true;
        // Longe (LOD1) nada projeta sombra: a sombra do sol só cobre os arredores do jogador.
        o.castShadow = lod === 0 && !GROUND_NAME.test(name) && !WATER_NAME.test(name);
        if (GROUND_NAME.test(name)) for (const m of Array.isArray(o.material) ? o.material : [o.material]) addGroundDetail(m, baseUrl);
      });
      if (chunk.group) { root.remove(chunk.group); disposeObject(chunk.group); }
      chunk.group = gltf.scene; chunk.group.name = `bloco ${chunk.id} LOD${lod}`; root.add(chunk.group);
      chunk.lod = lod; chunk.state = 'ready';
      applyEnvironmentIntensity(chunk.group);
    } catch (error) {
      console.warn('[mapa] falha ao carregar bloco', chunk.id, error);
      chunk.state = 'failed';
    } finally { loading--; }
  }

  function setColliders(chunk, colliders) {
    for (let i = buildingColliders.length - 1; i >= 0; i--) if (buildingColliders[i].chunkId === chunk.id) buildingColliders.splice(i, 1);
    chunk.colliders = colliders; buildingColliders.push(...colliders);
  }

  function unloadChunk(chunk) {
    if (chunk.group) { root.remove(chunk.group); disposeObject(chunk.group); }
    chunk.group = null; chunk.lod = -1; chunk.state = 'idle';
    chunk.heights = null; chunk.water = null; chunk.loot = []; setColliders(chunk, []);
  }

  let envIntensity = .85;
  function applyEnvironmentIntensity(object) {
    object.traverse(o => { (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(m => { if (m.isMeshStandardMaterial) m.envMapIntensity = envIntensity * (m.roughness > .85 ? .55 : 1); }); });
  }

  function distanceTo(chunk, x, z) {
    const [minX, minZ, maxX, maxZ] = chunk.bounds;
    return Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));
  }

  // Chamado a cada quadro com a posição da câmera (mundo do jogo).
  function updateView(position) {
    const wanted = [];
    for (const chunk of chunks) {
      const dist = distanceTo(chunk, position.x, position.z);
      const lod = dist < radii.load ? 0 : dist < radii.lod1 && chunk.lod1 ? 1 : dist < radii.lod1 ? 0 : -1;
      if (lod < 0) { if (dist > radii.unload && chunk.state !== 'idle' && chunk.state !== 'loading') unloadChunk(chunk); else if (dist > radii.unload && chunk.state === 'loading') chunk.state = 'cancel'; continue; }
      if (chunk.state === 'failed') continue;
      if (chunk.state === 'ready' && chunk.lod === lod) continue;
      if (chunk.state === 'loading') continue;
      wanted.push({chunk, lod, dist});
    }
    wanted.sort((p, q) => p.dist - q.dist);
    for (const item of wanted) { if (loading >= MAX_PARALLEL_LOADS) break; loadChunk(item.chunk, item.lod); }
  }

  // Carrega já os blocos em volta do ponto de entrada, para o jogador não cair.
  async function preload(position) {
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
    root, terrainHeight, worldHeight, waterLevel, waterDepth, limits, buildingColliders,
    // Área do minimapa em coordenadas lógicas (x + 5000, 5000 - z): a imagem cobre exatamente os limites.
    mapView: {minX: limits[0] + 5000, maxX: limits[2] + 5000, minZ: 5000 - limits[3], maxZ: 5000 - limits[1]},
    fogDensity: Number(manifest.fogDensity) || null,
    get lootPoints() { return chunks.flatMap(c => c.loot || []); }, pois: manifest.pois || [], minimapCanvas, spawn, preload, chunks, isBlenderMap: true,
    terrainMask: () => 1, terrainSlope: () => 0, surfaceNormal: () => new THREE.Vector3(0, 1, 0),
    isWalkable: () => true, poiById: new Map(), sectors: manifest.sectors || null, manifest,
    region: {colliders: [], updateAmbientVisibility() {}}, architecture: {colliders: [], doors: []},
    updateWater() {}, updateView,
    setEnvironmentIntensity(value) { envIntensity = value; for (const c of chunks) if (c.group) applyEnvironmentIntensity(c.group); }
  };
}

function disposeObject(object) {
  object.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(m => {
      for (const value of Object.values(m)) if (value && value.isTexture) value.dispose();
      m.dispose();
    });
  });
}
