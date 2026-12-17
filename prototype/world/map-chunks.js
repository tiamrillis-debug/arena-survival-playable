import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {slopeRadiansFromHeight} from '../physics/movement.js';

// Mapa feito no Blender, exportado em blocos .glb e carregado por distância.
// O formato está descrito em docs/MAPA_BLENDER_EXPORTACAO.md.
//
// Este módulo devolve a mesma interface do mapa procedural (island-map.js):
// root, terrainHeight(x, z) em coordenadas lógicas (0..10000, norte = +z),
// buildingColliders (caixas alinhadas aos eixos) e minimapCanvas.

const GROUND_NAME = /^(ground|terrain|terreno|chao|chão)/i;
const COLLIDER_NAME = /^(col|colisao|colisão)[_\-. ]/i;
const HEIGHT_CELL = 1;            // m: resolução da grade de altura extraída do chão
const MAX_PARALLEL_LOADS = 2;

export async function loadMapManifest(url) {
  const response = await fetch(url, {cache: 'no-cache'});
  if (!response.ok) return null;
  const manifest = await response.json();
  if (!manifest || !Array.isArray(manifest.chunks) || !manifest.chunks.length) throw new Error('manifesto do mapa sem blocos');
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
    bounds: c.bounds || [c.x * chunkSize, c.z * chunkSize, (c.x + 1) * chunkSize, (c.z + 1) * chunkSize]
  }));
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
  function worldHeight(x, z) {
    const chunk = chunkAt(x, z);
    if (!chunk) return fallbackHeight;
    const h = chunk.heights, gx = (x - chunk.bounds[0]) / HEIGHT_CELL, gz = (z - chunk.bounds[1]) / HEIGHT_CELL;
    const ix = Math.max(0, Math.min(h.w - 2, Math.floor(gx))), iz = Math.max(0, Math.min(h.d - 2, Math.floor(gz)));
    const fx = Math.max(0, Math.min(1, gx - ix)), fz = Math.max(0, Math.min(1, gz - iz)), k = iz * h.w + ix;
    const a = h.data[k], b = h.data[k + 1], c = h.data[k + h.w], d = h.data[k + h.w + 1];
    return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
  }
  // Mesma convenção do mapa procedural: x lógico = x + 5000, z lógico = 5000 - z.
  const terrainHeight = (x, z) => (Number.isFinite(x) && Number.isFinite(z) ? worldHeight(x - 5000, 5000 - z) : fallbackHeight);

  function extractChunkData(chunk, gltfScene) {
    gltfScene.updateMatrixWorld(true);
    const [minX, minZ, maxX, maxZ] = chunk.bounds;
    const w = Math.round((maxX - minX) / HEIGHT_CELL) + 1, d = Math.round((maxZ - minZ) / HEIGHT_CELL) + 1;
    const data = new Float32Array(w * d).fill(-Infinity);
    const colliders = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    gltfScene.traverse(object => {
      if (!object.isMesh) return;
      const name = object.name || object.parent?.name || '';
      const extras = {...(object.parent?.userData || {}), ...(object.userData || {})};
      if (COLLIDER_NAME.test(name) || extras.arena_collider) {
        const box = new THREE.Box3().setFromObject(object);
        colliders.push({x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, w: box.max.x - box.min.x, d: box.max.z - box.min.z, y: box.min.y, h: box.max.y - box.min.y, chunkId: chunk.id, mapChunk: true});
        object.visible = false;
        return;
      }
      object.castShadow = extras.arena_cast_shadow !== false; object.receiveShadow = true;
      if (!(GROUND_NAME.test(name) || extras.arena_ground)) return;
      // Rasteriza os triângulos do chão vistos de cima, guardando a maior altura por célula.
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
    });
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
    return {heights: {w, d, data}, colliders};
  }

  const fileFor = (chunk, lod) => lod === 1 && chunk.lod1 ? chunk.lod1 : chunk.file;
  let loading = 0;
  async function loadChunk(chunk, lod) {
    chunk.state = 'loading'; loading++;
    try {
      const gltf = await loader.loadAsync(new URL(fileFor(chunk, lod), baseUrl).href);
      // A grade de altura e as colisões vêm sempre do LOD0 (o detalhado); o LOD1 é só visual.
      if (lod === 0 || !chunk.heights) {
        const source = lod === 0 ? gltf.scene : (await loader.loadAsync(new URL(chunk.file, baseUrl).href)).scene;
        const extracted = extractChunkData(chunk, source);
        if (!chunk.heights) { chunk.heights = extracted.heights; setColliders(chunk, extracted.colliders); }
        if (source !== gltf.scene) disposeObject(source);
      }
      if (chunk.state !== 'loading') { disposeObject(gltf.scene); chunk.state = chunk.group ? 'ready' : 'idle'; return; }
      gltf.scene.traverse(o => { if (o.isMesh && COLLIDER_NAME.test(o.name || o.parent?.name || '')) o.visible = false; else if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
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
    chunk.heights = null; setColliders(chunk, []);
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
    for (const chunk of chunks) { const [minX, minZ, maxX, maxZ] = chunk.bounds; g.fillRect((minX + 5000) / 10000 * 512, (minZ + 5000) / 10000 * 512, (maxX - minX) / 10000 * 512, (maxZ - minZ) / 10000 * 512); }
  }

  const spawn = manifest.spawn ? {x: Number(manifest.spawn.x) || 0, z: Number(manifest.spawn.z) || 0, yaw: Number(manifest.spawn.yaw) || 0} : null;
  return {
    root, terrainHeight, worldHeight, buildingColliders, minimapCanvas, spawn, preload, chunks, isBlenderMap: true,
    terrainMask: () => 1, terrainSlope: (x, z) => { const wx = x - 5000, wz = 5000 - z; if (![[-1, 0], [1, 0], [0, -1], [0, 1]].every(([dx, dz]) => chunkAt(wx + dx, wz + dz))) return 0; return slopeRadiansFromHeight(worldHeight, wx, wz, 1); }, surfaceNormal: () => new THREE.Vector3(0, 1, 0),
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
