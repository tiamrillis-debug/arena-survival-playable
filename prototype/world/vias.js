import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

// Urbanismo da Vila Esperança (fase P2): ruas, calçadas, muros, postes, praça e
// ferrovia novos, feitos por scripts/construcoes/urbanismo/ e guardados por bloco
// do mapa em assets/map/vias/<bloco>.glb (e _lod1.glb).
//
// assets/map/vias/vias.json diz, por bloco:
//   arquivo / lod1   — a malha nova do bloco (entra na cena do bloco antes de extrair
//                      altura, colisões e máscara de grama);
//   ocultar          — nós antigos que saem (as ruas antigas da vila);
//   colisoes         — caixas de colisão antigas que saem (postes, cercas);
//   inst             — posições [x, z] de instâncias antigas (árvores, postes) que saem;
//   recortar         — triângulos da rodovia que ficam debaixo da avenida nova;
//   plataformas      — terraplenagem: o chão fica plano sob os prédios em terreno inclinado.

const GROUND_NAME = /^(ground|terrain|terreno|chao|chão)/i;

export async function loadVias(baseUrl, construcoes = null) {
  let config;
  try {
    const response = await fetch(new URL('vias.json', baseUrl).href, {cache: 'no-cache'});
    if (!response.ok) return null;
    config = await response.json();
  } catch (error) { console.warn('[vias] configuração indisponível', error); return null; }
  return createVias(config, baseUrl, construcoes);
}

export function createVias(config, baseUrl, construcoes) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const blocos = config.blocos || {};
  const materials = new Map();
  const tints = construcoes?.catalog?.cores || {};

  function material(name) {
    if (materials.has(name)) return materials.get(name);
    const [base, tint] = name.split('__');
    let m;
    if (base === 'asfalto') m = new THREE.MeshStandardMaterial({color: 0x56595c, roughness: .93, metalness: 0});
    else if (base === 'terra') m = new THREE.MeshStandardMaterial({color: 0x8a7256, roughness: 1, metalness: 0});
    else if (base === 'faixa') m = new THREE.MeshStandardMaterial({color: 0xe6e4dc, roughness: .75, metalness: 0});
    else if (base === 'faixa_amarela') m = new THREE.MeshStandardMaterial({color: 0xd9b02e, roughness: .75, metalness: 0});
    else if (base === 'brita' && construcoes) m = construcoes.material('concreto', '#7a756d');
    else if (construcoes) m = construcoes.material(base, tint ? (tints[tint] || null) : null);
    else m = new THREE.MeshStandardMaterial({color: 0x9a9a96, roughness: .9});
    if (!m.userData.shared) { m.name = 'M_' + base; m.userData.shared = true; }
    materials.set(name, m);
    return m;
  }

  async function load(id, lod) {
    const b = blocos[id];
    const file = b && (lod === 0 ? b.arquivo : (b.lod1 || b.arquivo));
    if (!file) return null;
    try {
      const gltf = await loader.loadAsync(new URL(file, baseUrl).href);
      gltf.scene.traverse(o => {
        // Fase 2 (CPU): urbanismo e estatico; matriz congelada ja no carregamento
        // (os filhos sao reparentados para o bloco sem mudar a matriz local).
        o.matrixAutoUpdate = false; o.updateMatrix();
        if (!o.isMesh) return;
        // Rua/calcada e chao: nao entra no shadow pass (muros e postes seguem projetando).
        if (/^(road|bridge|estrada|ponte|calcada|ground|terrain|terreno|chao|chão)[_\-. ]/i.test(o.name || '')) o.castShadow = false;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        const swapped = list.map(m => material((m?.name || '').replace(/^M_/, '').replace(/\.\d+$/, '')));
        o.material = Array.isArray(o.material) ? swapped : swapped[0];
      });
      return gltf.scene;
    } catch (error) { console.warn('[vias] falha ao carregar', id, error); return null; }
  }

  const tmp = new THREE.Vector3();
  // Terraplenagem: mesma conta de scripts/construcoes/urbanismo/base.py (aplica_plataformas).
  function flatten(object, plats) {
    const geometry = object.geometry, position = geometry.attributes.position;
    if (!position) return;
    object.updateMatrixWorld(true);
    const inverse = object.matrixWorld.clone().invert();
    const out = new Float32Array(position.count * 3);
    let changed = false;
    for (let i = 0; i < position.count; i++) {
      tmp.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld);
      let y = tmp.y;
      for (const p of plats) {
        const dx = tmp.x - p.x, dz = tmp.z - p.z, c = Math.cos(p.giro_rad), s = Math.sin(p.giro_rad);
        const lx = dx * c - dz * s, lz = dx * s + dz * c;
        const ex = Math.max(Math.abs(lx) - p.hw, 0), ez = Math.max(Math.abs(lz) - p.hd, 0);
        const t = Math.min(1, Math.hypot(ex, ez) / p.rampa);
        if (t >= 1) continue;
        const sm = t * t * (3 - 2 * t);
        y = p.y + (y - p.y) * sm;
      }
      if (y !== tmp.y) changed = true;
      tmp.y = y; tmp.applyMatrix4(inverse);
      out[i * 3] = tmp.x; out[i * 3 + 1] = tmp.y; out[i * 3 + 2] = tmp.z;
    }
    if (!changed) return;
    geometry.setAttribute('position', new THREE.BufferAttribute(out, 3));
    geometry.deleteAttribute('normal'); geometry.computeVertexNormals();
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  }

  // Tira os triângulos cujo centro cai no retângulo (rodovia debaixo da avenida).
  function cut(object, r) {
    const geometry = object.geometry, position = geometry.attributes.position;
    object.updateMatrixWorld(true);
    const count = geometry.index ? geometry.index.count : position.count;
    const idx = geometry.index ? geometry.index.array : null;
    const keep = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const cs = Math.cos(r.giro_rad), sn = Math.sin(r.giro_rad);
    for (let i = 0; i < count; i += 3) {
      const i0 = idx ? idx[i] : i, i1 = idx ? idx[i + 1] : i + 1, i2 = idx ? idx[i + 2] : i + 2;
      a.fromBufferAttribute(position, i0).applyMatrix4(object.matrixWorld);
      b.fromBufferAttribute(position, i1).applyMatrix4(object.matrixWorld);
      c.fromBufferAttribute(position, i2).applyMatrix4(object.matrixWorld);
      const x = (a.x + b.x + c.x) / 3 - r.x, z = (a.z + b.z + c.z) / 3 - r.z;
      const lx = x * cs - z * sn, lz = x * sn + z * cs;
      if (Math.abs(lx) <= r.hw && Math.abs(lz) <= r.hd) continue;
      keep.push(i0, i1, i2);
    }
    if (keep.length === count) return;
    geometry.setIndex(keep);
  }

  // Esconde instâncias (árvores, postes antigos) cujas posições estão na lista.
  function removeInstances(scene, points) {
    if (!points?.length) return;
    const grid = new Map();
    for (const [x, z] of points) {
      const key = Math.round(x) + ',' + Math.round(z);
      if (!grid.has(key)) grid.set(key, []); grid.get(key).push([x, z]);
    }
    const m = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    scene.traverse(o => {
      if (!o.isInstancedMesh) return;
      o.updateMatrixWorld(true);
      let changed = false;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m); tmp.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld);
        const gx = Math.round(tmp.x), gz = Math.round(tmp.z);
        let hit = false;
        for (let dx = -1; dx <= 1 && !hit; dx++) for (let dz = -1; dz <= 1 && !hit; dz++)
          for (const [x, z] of grid.get((gx + dx) + ',' + (gz + dz)) || []) if (Math.abs(x - tmp.x) < .3 && Math.abs(z - tmp.z) < .3) { hit = true; break; }
        if (hit) { o.setMatrixAt(i, zero); changed = true; }
      }
      if (changed) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); }
    });
  }

  // Aplica tudo na cena do bloco recém-carregada, antes de extrair altura e colisões.
  async function apply(chunk, scene, lod) {
    const b = blocos[chunk.id];
    if (!b) return;
    const extra = await load(chunk.id, lod);
    const gone = [];
    scene.traverse(o => {
      if ((b.ocultar || []).includes(o.name) || (b.colisoes || []).includes(o.name)) gone.push(o);
    });
    for (const o of gone) o.parent?.remove(o);
    if (b.recortar) {
      const re = new RegExp(b.recortar.nos);
      scene.traverse(o => { if (o.isMesh && (re.test(o.name) || re.test(o.parent?.name || ''))) cut(o, b.recortar.retangulo); });
    }
    if (b.plataformas?.length) scene.traverse(o => { if (o.isMesh && (GROUND_NAME.test(o.name) || GROUND_NAME.test(o.parent?.name || ''))) flatten(o, b.plataformas); });
    removeInstances(scene, b.inst);
    if (extra) for (const child of [...extra.children]) scene.add(child);
  }

  return {config, apply, hasChunk: id => !!blocos[id]};
}
