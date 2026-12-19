import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {loadMoveis} from './moveis.js';

// Construções novas feitas no Blender (scripts/construcoes/), que substituem aos
// poucos as casas simples do mapa da Vila Esperança.
//
// assets/construcoes/catalogo.json lista os modelos (3 níveis de detalhe cada) e as
// substituições: qual casa antiga (nó BLD_ de um bloco) dá lugar a qual modelo.
// A casa antiga é escondida, as colisões e o loot dentro dela saem, e o modelo novo
// entra no mesmo lugar com as próprias colisões, portas e pontos de loot.
//
// Os .glb vêm sem imagens: cada material M_<nome> vira um material compartilhado
// com as texturas de assets/construcoes/texturas/<nome>_{diff,nor,arm}.jpg.

const COLLIDER_NAME = /^(col|colisao|colisão)[_\-. ]/i;
const LOOT_NAME = /^loot[_\-. ]/i;
const MOVEL_NAME = /^mov[_\-. ]/i;
// Materiais lisos (sem textura) dos móveis: cor, rugosidade, metal.
// liso e metal_liso: vários materiais dos móveis juntados (a cor vem da cor de vértice).
const FLAT = {ceramica: [0xeeeeea, .15, 0], esmalte: [0xe6e4de, .35, 0], plastico: [0xd8d8d8, .6, 0],
  espelho: [0xc6ced2, .04, .95], inox: [0xb8babc, .32, .85], liso: [0xffffff, .35, 0], metal_liso: [0xffffff, .3, .45]};
const DEFAULT_LOD_DISTANCES = [0, 45, 160];

export async function loadConstrucoes(baseUrl) {
  let catalog;
  try {
    const response = await fetch(new URL('catalogo.json', baseUrl).href, {cache: 'no-cache'});
    if (!response.ok) return null;
    catalog = await response.json();
  } catch (error) { console.warn('[construções] catálogo indisponível', error); return null; }
  const construcoes = createConstrucoes(catalog, baseUrl);
  // Móveis (scripts/moveis): sem o catálogo de móveis, as casas ficam vazias mas funcionam.
  construcoes.moveis = await loadMoveis(new URL('../moveis/', baseUrl), construcoes.material).catch(error => { console.warn('[móveis] indisponíveis', error); return null; });
  return construcoes;
}

export function createConstrucoes(catalog, baseUrl) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const textureLoader = new THREE.TextureLoader();
  const textures = new Map(), materials = new Map(), templates = new Map(), resolved = new Map();
  const tints = catalog.cores || {};
  const byChunk = new Map();
  (catalog.substituicoes || []).forEach((sub, index) => {
    const m = /^BLD_(-?\d+_-?\d+)_/.exec(sub.alvo || '');
    // ocultar: só esconde a construção antiga (o lugar ficou para rua, calçada ou lote novo).
    if (!m || (!sub.ocultar && !catalog.modelos?.[sub.modelo])) return;
    const entry = {...sub, chunkId: m[1], index};
    if (!byChunk.has(entry.chunkId)) byChunk.set(entry.chunkId, []);
    byChunk.get(entry.chunkId).push(entry);
  });
  // Construções em lugar vazio: posição (x, y, z) no mundo e giro absoluto em graus.
  const CHUNK = 250;
  (catalog.adicoes || []).forEach((add, index) => {
    if (!catalog.modelos?.[add.modelo] || !Number.isFinite(add.x) || !Number.isFinite(add.z)) return;
    const chunkId = `${Math.floor(add.x / CHUNK)}_${Math.floor(add.z / CHUNK)}`;
    const entry = {...add, alvo: `ADD_${add.id || index}`, chunkId, index, adicao: true};
    if (!byChunk.has(chunkId)) byChunk.set(chunkId, []);
    byChunk.get(chunkId).push(entry);
  });

  function texture(file, srgb) {
    if (!textures.has(file)) {
      const t = textureLoader.load(new URL('texturas/' + file, baseUrl).href);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.flipY = false;          // UV no padrão do glTF
      t.anisotropy = 4;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      textures.set(file, t);
    }
    return textures.get(file);
  }

  // Material compartilhado por nome (+ cor de pintura opcional).
  function material(name, tint) {
    const key = name + '|' + (tint || '');
    if (materials.has(key)) return materials.get(key);
    let m;
    if (name === 'vidro') {
      m = new THREE.MeshStandardMaterial({color: 0x8ca3a8, roughness: .05, metalness: 0, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide});
    } else if (FLAT[name]) {
      const [color, roughness, metalness] = FLAT[name];
      m = new THREE.MeshStandardMaterial({color, roughness, metalness, vertexColors: true});
    } else if (name === 'escuro') {
      m = new THREE.MeshStandardMaterial({color: 0x15191c, roughness: .4, metalness: 0});
    } else {
      const arm = texture(name + '_arm.jpg', false);
      m = new THREE.MeshStandardMaterial({
        map: texture(name + '_diff.jpg', true), normalMap: texture(name + '_nor.jpg', false),
        roughnessMap: arm, metalnessMap: arm, aoMap: arm, aoMapIntensity: .8, roughness: 1, metalness: 1,
        vertexColors: true, color: tint ? new THREE.Color(tint) : 0xffffff
      });
      if (name === 'metal') m.metalness = .6;
      // Papel de parede e reboco de dentro: sem sol, ficam escuros demais com a cor original.
      if (name === 'interno') m.color.multiplyScalar(1.45);
    }
    m.name = 'M_' + name + (tint ? '_' + tint : '');
    m.userData.shared = true;
    materials.set(key, m);
    return m;
  }

  function materialName(m) { return (m?.name || '').replace(/^M_/, '').replace(/\.\d+$/, ''); }

  // Troca os materiais do .glb pelos compartilhados e marca a geometria como compartilhada.
  function prepareVisual(root) {
    root.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.userData.shared = true;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const swapped = list.map(m => material(materialName(m)));
      o.material = Array.isArray(o.material) ? swapped : swapped[0];
      o.userData.baseMaterials = swapped.map(m => materialName(m).replace(/_#.*/, ''));
    });
  }

  // LOD preguicoso: bloco longe (LOD1) so precisa do visual leve (nivel 2);
  // bloco perto (LOD0) carrega os niveis 0 e 1. Antes os 3 niveis de todas as
  // casas do anel de 540 m entravam na memoria ja no spawn (~52 MiB).
  async function loadTemplate(id, levels = [0, 1]) {
    const previous = templates.get(id);
    if (previous) {
      const template = await previous;
      const missing = levels.filter(level => !template.visuals[level]);
      if (!missing.length) return template;
      const upgrade = loadTemplateLevels(id, template, missing);
      templates.set(id, upgrade);
      return upgrade;
    }
    const template = {id, colliders: [], loot: [], visuals: [], moveis: [],
      distances: catalog.modelos[id].distancias || DEFAULT_LOD_DISTANCES};
    const promise = loadTemplateLevels(id, template, levels);
    templates.set(id, promise);
    return promise;
  }

  async function loadTemplateLevels(id, template, levels) {
    const model = catalog.modelos[id];
    const promise = (async () => {
      const files = model.lods || [`modelos/${id}.glb`, `modelos/${id}_lod1.glb`, `modelos/${id}_lod2.glb`];
      const scenes = await Promise.all(levels.map(level => loader.loadAsync(new URL(files[level], baseUrl).href).then(g => [level, g.scene])));
      const colliders = template.colliders, loot = template.loot, visuals = template.visuals, moveis = template.moveis;
      const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
      scenes.forEach(([lod, scene]) => {
        scene.updateMatrixWorld(true);
        const visual = new THREE.Group();
        for (const child of [...scene.children]) {
          const name = child.name || '';
          if (COLLIDER_NAME.test(name)) {
            if (lod === 0) {
              child.matrixWorld.decompose(position, quaternion, scale);
              const g = child.geometry; if (!g.boundingBox) g.computeBoundingBox();
              const b = g.boundingBox, center = b.getCenter(new THREE.Vector3()).multiply(scale).add(position);
              colliders.push({x: center.x, z: center.z, y: center.y - (b.max.y - b.min.y) * scale.y / 2,
                w: (b.max.x - b.min.x) * Math.abs(scale.x), h: (b.max.y - b.min.y) * Math.abs(scale.y), d: (b.max.z - b.min.z) * Math.abs(scale.z)});
            }
            continue;
          }
          if (MOVEL_NAME.test(name)) {
            const u = child.userData || {};
            if (lod === 0 && u.movel) moveis.push({movel: u.movel, x: child.position.x, y: child.position.y, z: child.position.z,
              giro: Number(u.giro) || 0, grupo: u.grupo || null, v: Number.isFinite(u.v) ? u.v : null, estado: u.estado || null, cor: u.cor || null});
            continue;
          }
          if (LOOT_NAME.test(name)) {
            if (lod === 0) loot.push({x: child.position.x, y: child.position.y, z: child.position.z, tier: child.userData.loot_tier || 'comum', local: child.userData.loot_local || ''});
            continue;
          }
          visual.add(child);
        }
        prepareVisual(visual);
        visuals[lod] = visual;
      });
      resolved.set(id, template);
      return template;
    })();
    promise.catch(error => { console.warn('[construções] modelo indisponível', id, error); templates.delete(id); });
    return promise;
  }

  const forChunk = id => byChunk.get(id) || [];

  // Posição, giro e caixa (no espaço do nó) da casa antiga dentro da cena do bloco.
  function placement(scene, sub) {
    if (sub.adicao) {
      const yaw = THREE.MathUtils.degToRad(Number(sub.giro) || 0);
      return {node: null, x: sub.x, y: Number(sub.y) || 0, z: sub.z, oldYaw: yaw, yaw, box: null};
    }
    const node = scene.getObjectByName(sub.alvo);
    if (!node) return null;
    scene.updateMatrixWorld(true);
    const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
    node.matrixWorld.decompose(position, quaternion, scale);
    const yaw = new THREE.Euler().setFromQuaternion(quaternion, 'YXZ').y;
    const inverse = node.matrixWorld.clone().invert(), box = new THREE.Box3(), tmp = new THREE.Box3();
    node.traverse(o => {
      if (!o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      tmp.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
      box.union(tmp);
    });
    const extra = THREE.MathUtils.degToRad(Number(sub.giro) || 0);
    return {node, x: position.x, y: position.y, z: position.z, oldYaw: yaw, yaw: yaw + extra, box};
  }

  // Dentro da casa antiga (com folga), no espaço do nó.
  function insideOld(p, x, z, pad = .35) {
    const dx = x - p.x, dz = z - p.z, c = Math.cos(p.oldYaw), s = Math.sin(p.oldYaw);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return lx >= p.box.min.x - pad && lx <= p.box.max.x + pad && lz >= p.box.min.z - pad && lz <= p.box.max.z + pad;
  }

  // Do espaço do modelo para o mundo (giro em Y).
  function toWorld(p, x, z) {
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    return {x: p.x + x * c + z * s, z: p.z - x * s + z * c};
  }

  // Aplica as substituições do bloco às colisões e ao loot extraídos do LOD0.
  function applyToChunkData(chunk, scene, colliders, loot) {
    const subs = forChunk(chunk.id);
    if (!subs.length) return;
    for (const sub of subs) {
      const template = sub.ocultar ? null : resolved.get(sub.modelo);
      const p = placement(scene, sub);
      if (!p || (!template && !sub.ocultar)) continue;
      if (p.box) {
        for (let i = colliders.length - 1; i >= 0; i--) if (insideOld(p, colliders[i].x, colliders[i].z)) colliders.splice(i, 1);
        for (let i = loot.length - 1; i >= 0; i--) if (insideOld(p, loot[i].x, loot[i].z)) loot.splice(i, 1);
      }
      if (!template) continue;
      const tag = (sub.adicao ? 'a' : 's') + sub.index;
      const cos = Math.cos(p.yaw), sin = Math.sin(p.yaw);
      template.colliders.forEach((c, i) => {
        const w = toWorld(p, c.x, c.z);
        const col = {x: w.x, z: w.z, w: c.w, d: c.d, y: p.y + c.y, h: c.h, chunkId: chunk.id, mapChunk: true,
          name: `COL_${chunk.id}_casa_${tag}_${sub.modelo}_${i}`};
        if (Math.abs(sin) > 1e-3) { col.yaw = p.yaw; col.cos = cos; col.sin = sin; }
        colliders.push(col);
      });
      template.loot.forEach((l, i) => {
        const w = toWorld(p, l.x, l.z);
        loot.push({x: w.x, y: p.y + l.y, z: w.z, tier: l.tier, local: l.local, id: `LOOT_${chunk.id}_${tag}_${i}`, chunkId: chunk.id});
      });
      // Móveis: caixas de colisão e pontos de vasculhar (mesmo sorteio do visual).
      if (api.moveis && template.moveis.length) {
        const data = api.moveis.dataFor(template.moveis, `${chunk.id}_${tag}`);
        data.colliders.forEach((c, i) => {
          const w = toWorld(p, c.x, c.z);
          const col = {x: w.x, z: w.z, w: c.w, d: c.d, y: p.y + c.y, h: c.h, chunkId: chunk.id, mapChunk: true, movel: true,
            name: `COL_${chunk.id}_movel_${tag}_${i}`};
          if (Math.abs(sin) > 1e-3) { col.yaw = p.yaw; col.cos = cos; col.sin = sin; }
          colliders.push(col);
        });
        data.search.forEach(b => {
          const w = toWorld(p, b.x, b.z);
          loot.push({x: w.x, y: p.y + b.y, z: w.z, kind: 'busca', tabela: b.tabela, tempo: b.tempo, movel: b.movel, nome: b.nome,
            tier: 'comum', local: b.tabela, id: `BUSCA_${chunk.id}_${tag}_${b.k}`, chunkId: chunk.id});
        });
      }
    }
  }

  function tintFor(sub) {
    const key = sub.cor || Object.keys(tints)[sub.index % Math.max(1, Object.keys(tints).length)];
    return tints[key] || null;
  }

  // Interior (Fase 2): malhas só de material interno não desenham vistas de
  // longe/fora da casa (antes o interior completo desenhava da rua) e nunca
  // projetam sombra. Voltam a aparecer ao aproximar, com histerese.
  const interiorMeshes = [];
  let interiorClock = 0, interiorX = Infinity, interiorZ = Infinity;
  function registerInteriors(obj, x, z) {
    // Raio da construção: a distância é medida até a borda, não até a
    // origem, para o interior não sumir com o jogador dentro de prédio grande.
    obj.updateWorldMatrix(true, true);   // matrizes congeladas: mundo correto p/ a caixa
    const box = new THREE.Box3().setFromObject(obj);
    const reach = Number.isFinite(box.min.x) ? Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2 : 0;
    obj.traverse(o => {
      if (!o.isMesh) return;
      const names = o.userData.baseMaterials || [];
      if (!names.length || !names.every(n => n === 'interno')) return;
      o.castShadow = false;
      interiorMeshes.push({mesh: o, root: obj, x, z, reach, shown: true});
    });
  }
  function updateInteriors(position) {
    const now = performance.now();
    if (now - interiorClock < 200 && Math.hypot(position.x - interiorX, position.z - interiorZ) < 3) return;
    interiorClock = now; interiorX = position.x; interiorZ = position.z;
    for (let i = interiorMeshes.length - 1; i >= 0; i--) {
      const e = interiorMeshes[i];
      // Poda: se o bloco descarregou, o topo da hierarquia não é mais a cena.
      let top = e.root; while (top.parent) top = top.parent;
      if (!top.isScene) { interiorMeshes.splice(i, 1); continue; }
      const d = Math.max(0, Math.hypot(position.x - e.x, position.z - e.z) - (e.reach || 0));
      const show = e.shown ? d < 27 : d < 22;
      if (show !== e.shown) { e.shown = show; e.mesh.visible = show; }
    }
  }

  // Miudeza da casa (Fase 4): malha de ate 12 cm em todas as dimensoes nao
  // projeta sombra perceptivel (texel da sombra ~6-7 cm); fora do shadow pass.
  function tinyMesh(mesh) {
    const geometry = mesh.geometry; if (!geometry) return false;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    let sx = 1, sy = 1, sz = 1;
    for (let p = mesh; p; p = p.parent) { sx *= Math.abs(p.scale.x); sy *= Math.abs(p.scale.y); sz *= Math.abs(p.scale.z); }
    const b = geometry.boundingBox;
    return (b.max.x - b.min.x) * sx <= .12 && (b.max.y - b.min.y) * sy <= .12 && (b.max.z - b.min.z) * sz <= .12;
  }

  // LOD manual escalonado (Fase 2 CPU): sem autoUpdate, o Three nao recalcula a
  // distancia de centenas de casas a cada renderizacao (principal/sombra/luneta).
  // A troca e a 45/160 m: reavaliar quando o jogador anda >2 m (ou a cada 500 ms),
  // um quarto das casas por chamada. Casa recem-montada (pending) e avaliada na
  // primeira chamada, mesmo com o jogador parado, para nao nascer no nivel errado.
  const lodEntries = [];
  let lodPending = 0, lodCursor = 0, lodClock = 0, lodX = Infinity, lodZ = Infinity;
  function registerLod(group, x, y, z) { lodEntries.push({group, x, y: y || 0, z, pending: true}); lodPending++; }
  function selectLod(entry, position) {
    const d = Math.hypot(position.x - entry.x, (position.y ?? entry.y) - entry.y, position.z - entry.z);
    const levels = entry.group.levels;
    let chosen = 0;
    for (let i = 0; i < levels.length; i++) if (d >= levels[i].distance) chosen = i;
    levels.forEach((level, i) => { level.object.visible = i === chosen; });
    if (entry.pending) { entry.pending = false; lodPending--; }
  }
  function updateLods(position) {
    if (!lodEntries.length) return;
    const now = performance.now(), moved = Math.hypot(position.x - lodX, position.z - lodZ);
    const due = moved > 2 || now - lodClock > 500;
    if (!due && !lodPending) return;
    if (due) { lodClock = now; lodX = position.x; lodZ = position.z; }
    // Poda (bloco descarregado) e pendentes, sempre que ha o que fazer.
    for (let i = lodEntries.length - 1; i >= 0; i--) {
      const entry = lodEntries[i];
      let top = entry.group; while (top.parent) top = top.parent;
      if (!top.isScene) { if (entry.pending) lodPending--; lodEntries.splice(i, 1); continue; }
      if (entry.pending) selectLod(entry, position);
    }
    if (!due || !lodEntries.length) return;
    const budget = Math.min(lodEntries.length, Math.max(16, Math.ceil(lodEntries.length / 4)));
    for (let n = 0; n < budget; n++) selectLod(lodEntries[lodCursor++ % lodEntries.length], position);
  }

  function instance(template, lod, tint) {
    const make = level => {
      const obj = template.visuals[level].clone(true);
      obj.traverse(o => {
        // Casa não se move: matriz fixa, sem recalcular a cada quadro.
        o.matrixAutoUpdate = false; o.updateMatrix();
        if (!o.isMesh) return;
        if (tint) {
          const list = Array.isArray(o.material) ? o.material : [o.material];
          const swapped = list.map(m => /^M_reboco$/.test(m.name) ? material('reboco', tint) : m);
          o.material = Array.isArray(o.material) ? swapped : swapped[0];
        }
        const glassOnly = (Array.isArray(o.material) ? o.material : [o.material]).every(m => m.transparent);
        // Interior e miudeza (Fase 4): sem sombra perceptivel, fora do shadow pass.
        const base = o.userData.baseMaterials || [];
        const interiorOnly = base.length > 0 && base.every(n => n === 'interno');
        o.castShadow = level < 2 && !glassOnly && !interiorOnly && !tinyMesh(o); o.receiveShadow = true;
      });
      return obj;
    };
    const available = [0, 1, 2].filter(level => template.visuals[level]);
    if (lod !== 0 || !available.includes(0)) return make(available[available.length - 1]);
    const group = new THREE.LOD();
    group.autoUpdate = false;   // atualizacao manual escalonada (updateLods)
    // Nasce so com o nivel 0 visivel; a 1a avaliacao (pending) corrige se longe.
    available.forEach((level, i) => { const obj = make(level); obj.visible = i === 0; group.addLevel(obj, template.distances[level] ?? DEFAULT_LOD_DISTANCES[level]); });
    return group;
  }

  // Bloco longe: as casas repetidas do mesmo tipo e pintura viram um
  // InstancedMesh por material (antes: um clone por casa, 6–12 chamadas de
  // desenho cada, centenas por bloco). Só o nível distante, sem sombra e
  // sem interior (longe ele já não desenhava). Estrutura inesperada do
  // modelo (mais de uma malha, vidro, transformada) volta ao clone comum.
  function instanceFar(template, tint, placements) {
    const level = [2, 1, 0].find(l => template.visuals[l]);
    if (level === undefined) return null;
    const meshes = [];
    template.visuals[level].traverse(o => { if (o.isMesh) meshes.push(o); });
    if (!meshes.length || meshes.some(m => Array.isArray(m.material) || m.material.transparent ||
        !m.geometry.index || !m.matrix.equals(new THREE.Matrix4()))) return null;
    const group = new THREE.Group();
    const matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion(),
      euler = new THREE.Euler(), position = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (const mesh of meshes) {
      let mat = mesh.material;
      if (/^M_interno/.test(mat.name)) continue;
      if (tint && /^M_reboco$/.test(mat.name)) mat = material('reboco', tint);
      const inst = new THREE.InstancedMesh(mesh.geometry, mat, placements.length);
      placements.forEach((p, i) => {
        euler.set(0, p.yaw, 0); quaternion.setFromEuler(euler); position.set(p.x, p.y, p.z);
        inst.setMatrixAt(i, matrix.compose(position, quaternion, one));
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = false; inst.receiveShadow = true;
      inst.frustumCulled = false; inst.matrixAutoUpdate = false; inst.updateMatrix();
      group.add(inst);
    }
    return group.children.length ? group : null;
  }

  // Esconde as casas antigas e coloca os modelos novos no grupo visual do bloco.
  function applyToChunkVisual(chunk, scene, lod) {
    const far = new Map();
    for (const sub of forChunk(chunk.id)) {
      const p = placement(scene, sub);
      if (!p) continue;
      if (sub.ocultar) { if (p.node) p.node.visible = false; continue; }
      const template = resolved.get(sub.modelo);
      if (!template) { loadTemplate(sub.modelo, lod === 0 ? [0, 1] : [2]); continue; }
      if (p.node) p.node.visible = false;
      if (lod !== 0) {
        const tint = tintFor(sub), key = sub.modelo + '|' + (tint || '');
        if (!far.has(key)) far.set(key, {template, tint, placements: []});
        far.get(key).placements.push(p);
        continue;
      }
      const obj = instance(template, lod, tintFor(sub));
      obj.name = `construção ${sub.modelo} (${sub.alvo})`;
      obj.position.set(p.x, p.y, p.z);
      obj.rotation.y = p.yaw;
      obj.matrixAutoUpdate = false; obj.updateMatrix();   // casa fixa (Fase 2)
      scene.add(obj);
      if (obj.isLOD) registerLod(obj, p.x, p.y, p.z);
      registerInteriors(obj, p.x, p.z);
      if (api.moveis && template.moveis.length) api.moveis.attach(scene, template.moveis, `${chunk.id}_${(sub.adicao ? 'a' : 's') + sub.index}`, p);
    }
    for (const {template, tint, placements} of far.values()) {
      const group = placements.length >= 3 ? instanceFar(template, tint, placements) : null;
      if (group) { group.name = `construções longe ${template.id} ×${placements.length}`; group.matrixAutoUpdate = false; group.updateMatrix(); scene.add(group); continue; }
      for (const p of placements) {
        const obj = instance(template, lod, tint);
        obj.position.set(p.x, p.y, p.z);
        obj.rotation.y = p.yaw;
        obj.matrixAutoUpdate = false; obj.updateMatrix();   // casa fixa (Fase 2)
        scene.add(obj);
        registerInteriors(obj, p.x, p.z);
      }
    }
  }

  const api = {
    catalog, material, loadTemplate, moveis: null,
    // A cada quadro (posição da câmera): monta e mostra os móveis das casas perto.
    updateMoveis(position) { api.moveis?.update(position); updateInteriors(position); updateLods(position); },
    // Carrega os modelos que o bloco usa (antes de extrair as colisões).
    async ready(chunkId, lod = 0) { await Promise.all(forChunk(chunkId).filter(s => !s.ocultar).map(s => loadTemplate(s.modelo, lod === 0 ? [0, 1] : [2]).catch(() => null))); },
    hasChunk: id => forChunk(id).length > 0,
    applyToChunkData, applyToChunkVisual
  };
  return api;
}
