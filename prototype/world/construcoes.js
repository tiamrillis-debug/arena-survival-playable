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
  // bloco perto (LOD0) carrega os niveis 0, 1 e 2 (Fase C: casa a mais de
  // 160 m dentro de um bloco perto usa o nivel 2 leve, nao o 1 com ~12x
  // triangulos; o nivel 2 e pequeno). Antes os 3 niveis de todas as casas
  // do anel de 540 m entravam na memoria ja no spawn (~52 MiB).
  async function loadTemplate(id, levels = [0, 1, 2]) {
    const previous = templates.get(id);
    if (previous) {
      const template = await previous;
      const missing = levels.filter(level => !template.visuals[level] && !template.unavailable?.has(level));
      if (!missing.length) return template;
      const upgrade = loadTemplateLevels(id, template, missing);
      templates.set(id, upgrade);
      return upgrade;
    }
    const template = {id, colliders: [], loot: [], visuals: [], moveis: [], unavailable: new Set(),
      distances: catalog.modelos[id].distancias || DEFAULT_LOD_DISTANCES};
    const promise = loadTemplateLevels(id, template, levels);
    templates.set(id, promise);
    return promise;
  }

  async function loadTemplateLevels(id, template, levels) {
    const model = catalog.modelos[id];
    const promise = (async () => {
      const files = model.lods || [`modelos/${id}.glb`, `modelos/${id}_lod1.glb`, `modelos/${id}_lod2.glb`];
      // Nivel 2 ausente/falho nao derruba a casa: fica no nivel 1 alem de
      // 160 m (como antes da Fase C) e nao tenta recarregar a cada bloco.
      const scenes = await Promise.all(levels.map(level => {
        if (!files[level]) { template.unavailable.add(level); return [level, null]; }
        const load = loader.loadAsync(new URL(files[level], baseUrl).href).then(g => [level, g.scene]);
        return level === 2 ? load.catch(() => { template.unavailable.add(level); return [level, null]; }) : load;
      }));
      const colliders = template.colliders, loot = template.loot, visuals = template.visuals, moveis = template.moveis;
      const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
      scenes.forEach(([lod, scene]) => {
        if (!scene) return;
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
  // Fase F: antes cada casa fazia getObjectByName + updateMatrixWorld(true)
  // da cena inteira do bloco (2x por casa: dados + visual; ~154 travessias
  // num bloco central = hitch de streaming). Agora: indice nome->no por
  // cena (1 travessia, primeira ocorrencia como getObjectByName), resultado
  // em cache por cena+sub, e matrizes so da subarvore da casa antiga.
  // O indice nasce na fase de dados, depois das vias; nos BLD_ vem do .glb
  // e nao sao criados depois, entao o cache vale tambem para a fase visual.
  const placementIndex = new WeakMap(), placementCache = new WeakMap();
  const placeInverse = new THREE.Matrix4(), placeRel = new THREE.Matrix4(), placeTmpBox = new THREE.Box3();
  function placement(scene, sub) {
    if (sub.adicao) {
      const yaw = THREE.MathUtils.degToRad(Number(sub.giro) || 0);
      return {node: null, x: sub.x, y: Number(sub.y) || 0, z: sub.z, oldYaw: yaw, yaw, box: null};
    }
    let cache = placementCache.get(scene);
    if (!cache) placementCache.set(scene, cache = new Map());
    const key = sub.index + '|' + sub.alvo;
    if (cache.has(key)) return cache.get(key);
    let index = placementIndex.get(scene);
    if (!index) {
      index = new Map();
      scene.traverse(o => { if (o.name && !index.has(o.name)) index.set(o.name, o); });
      placementIndex.set(scene, index);
    }
    const node = index.get(sub.alvo) || null;
    if (!node) { cache.set(key, null); return null; }
    node.updateWorldMatrix(true, true);   // so ancestrais + subarvore da casa
    const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
    node.matrixWorld.decompose(position, quaternion, scale);
    const yaw = new THREE.Euler().setFromQuaternion(quaternion, 'YXZ').y;
    const inverse = placeInverse.copy(node.matrixWorld).invert(), box = new THREE.Box3();
    node.traverse(o => {
      if (!o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      placeTmpBox.copy(o.geometry.boundingBox).applyMatrix4(placeRel.multiplyMatrices(inverse, o.matrixWorld));
      box.union(placeTmpBox);
    });
    const extra = THREE.MathUtils.degToRad(Number(sub.giro) || 0);
    const result = {node, x: position.x, y: position.y, z: position.z, oldYaw: yaw, yaw: yaw + extra, box};
    cache.set(key, result);
    return result;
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
  // Fase C: casa repetida em bloco perto nao e clone nos niveis 1/2: o clone
  // (nivel 0, com interior/porta/loot intactos) so aparece abaixo da 1a
  // distancia do modelo (45 m nas casas); acima, ela vira instancia nos
  // InstancedMesh do grupo (bloco+tipo, reboco separado por pintura). A
  // troca de banda usa a mesma avaliacao escalonada do LOD manual e as
  // distancias do catalogo por modelo, sem mudar nenhuma.
  function registerHouse(house) { lodEntries.push({house, x: house.x, y: house.y || 0, z: house.z, pending: true}); lodPending++; }
  const dirtyGroups = new Set();
  const bandMatrix = new THREE.Matrix4(), bandQuat = new THREE.Quaternion(),
    bandEuler = new THREE.Euler(), bandPos = new THREE.Vector3(), bandOne = new THREE.Vector3(1, 1, 1),
    bandBox = new THREE.Box3(), bandCenter = new THREE.Vector3(), bandSize = new THREE.Vector3();
  // Recompacta um InstancedMesh com as casas do grupo que estao na banda
  // dele: count/visible/boundingSphere justos (frustum culling real, sem
  // instancias degeneradas). So roda quando alguma casa troca de banda.
  function compactWrapper(wrapper) {
    const inst = wrapper.inst;
    let count = 0;
    bandBox.makeEmpty();
    for (const house of wrapper.houses) {
      if (house.band !== wrapper.level) continue;
      bandEuler.set(0, house.yaw, 0); bandQuat.setFromEuler(bandEuler);
      bandPos.set(house.x, house.y, house.z);
      bandMatrix.compose(bandPos, bandQuat, bandOne).multiply(wrapper.rel);
      inst.setMatrixAt(count++, bandMatrix);
      bandBox.expandByPoint(bandPos);
    }
    inst.count = count;
    inst.visible = count > 0;
    if (count) {
      bandBox.getCenter(bandCenter); bandBox.getSize(bandSize);
      inst.boundingSphere.center.copy(bandCenter);
      inst.boundingSphere.radius = bandSize.length() / 2 + wrapper.radius;
      inst.instanceMatrix.needsUpdate = true;
    }
  }
  function flushDirtyGroups() {
    if (!dirtyGroups.size) return;
    for (const group of dirtyGroups) {
      let top = group.root; while (top.parent) top = top.parent;
      if (top.isScene) for (const wrapper of group.wrappers) compactWrapper(wrapper);
    }
    dirtyGroups.clear();
  }
  function selectBand(house, d) {
    const band = house.hasLevel2 && d >= house.d2 ? 2 : d >= house.d1 ? 1 : 0;
    if (band === house.band) return;
    house.band = band;
    house.clone.visible = band === 0;
    dirtyGroups.add(house.group);
  }
  function selectLod(entry, position) {
    const d = Math.hypot(position.x - entry.x, (position.y ?? entry.y) - entry.y, position.z - entry.z);
    if (entry.house) selectBand(entry.house, d);
    else {
      const levels = entry.group.levels;
      let chosen = 0;
      for (let i = 0; i < levels.length; i++) if (d >= levels[i].distance) chosen = i;
      levels.forEach((level, i) => { level.object.visible = i === chosen; });
    }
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
      let top = entry.house ? entry.house.clone : entry.group; while (top.parent) top = top.parent;
      if (!top.isScene) { if (entry.pending) lodPending--; lodEntries.splice(i, 1); continue; }
      if (entry.pending) selectLod(entry, position);
    }
    if (due && lodEntries.length) {
      const budget = Math.min(lodEntries.length, Math.max(16, Math.ceil(lodEntries.length / 4)));
      for (let n = 0; n < budget; n++) selectLod(lodEntries[lodCursor++ % lodEntries.length], position);
    }
    flushDirtyGroups();
  }

  function cloneLevel(template, level, tint) {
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
      // Fase C: so o nivel 0 projeta sombra. O nivel 1 comeca na 1a distancia
      // do modelo (45 m nas casas) e a sombra do sol cobre ~60 m (ALTO) /
      // ~38 m (MEDIO): o anel 45-60 m e marginal e a casa segue recebendo
      // sombra; fora do shadow pass ela nao custa a 2a travessia/desenho.
      o.castShadow = level === 0 && !glassOnly && !interiorOnly && !tinyMesh(o); o.receiveShadow = true;
    });
    return obj;
  }

  function instance(template, lod, tint) {
    const available = [0, 1, 2].filter(level => template.visuals[level]);
    if (lod !== 0 || !available.includes(0)) return cloneLevel(template, available[available.length - 1], tint);
    const group = new THREE.LOD();
    group.autoUpdate = false;   // atualizacao manual escalonada (updateLods)
    // Nasce so com o nivel 0 visivel; a 1a avaliacao (pending) corrige se longe.
    available.forEach((level, i) => { const obj = cloneLevel(template, level, tint); obj.visible = i === 0; group.addLevel(obj, template.distances[level] ?? DEFAULT_LOD_DISTANCES[level]); });
    return group;
  }

  // Casas repetidas do mesmo tipo viram um InstancedMesh por material
  // (antes: um clone por casa, 6-12 chamadas de desenho cada). Mecanismo
  // provado no bloco distante (51 casas R01: 408 -> 7 chamadas), estendido
  // na Fase C ao anel medio do bloco perto. Diferencas para o original:
  // - vidro/transparente nao reprova mais o template: a malha transparente
  //   fica fora das instancias acima da 1a distancia (auditoria: sem perda
  //   perceptivel a 45 m+, e some o custo de ordenacao/overdraw DoubleSide);
  //   de perto o clone nivel 0 mantem o vidro. Interior idem (ja nao
  //   desenhava alem de ~27 m).
  // - malha com transformada propria entra: a matriz relativa ao template
  //   e multiplicada na matriz da instancia.
  // - so o reboco depende da pintura: os outros materiais juntam todas as
  //   casas do tipo no bloco, o reboco separa por cor (7 pinturas nao
  //   fragmentam o grupo inteiro).
  // Material em array (grupos de geometria) segue reprovando o template:
  // volta ao clone comum, sem quebrar o visual.
  function instancedSpecs(template, level) {
    template.instSpecs = template.instSpecs || {};
    if (level in template.instSpecs) return template.instSpecs[level];
    const visual = template.visuals[level];
    let specs = null;
    if (visual) {
      visual.updateMatrixWorld(true);
      const inverse = new THREE.Matrix4().copy(visual.matrixWorld).invert();
      specs = [];
      let rejected = false;
      visual.traverse(o => {
        if (!o.isMesh || rejected) return;
        if (Array.isArray(o.material) || !o.geometry) { rejected = true; return; }
        const base = o.userData.baseMaterials || [];
        if ((base.length && base.every(n => n === 'interno')) || o.material.transparent) return;
        const rel = new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld);
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        const sphere = o.geometry.boundingSphere, e = rel.elements;
        const maxScale = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
        const center = sphere.center.clone().applyMatrix4(rel);
        specs.push({geometry: o.geometry, material: o.material, rel,
          reboco: /^M_reboco$/.test(o.material.name),
          radius: center.length() + sphere.radius * maxScale});
      });
      if (rejected || !specs.length) specs = null;
    }
    template.instSpecs[level] = specs;
    return specs;
  }

  // Monta os InstancedMesh de um nivel para as casas do grupo. Cada wrapper
  // guarda o subconjunto de casas dele (reboco: so as daquela pintura).
  function buildInstanced(template, level, houses) {
    const specs = instancedSpecs(template, level);
    if (!specs) return null;
    const root = new THREE.Group();
    root.name = `construções instanciadas ${template.id} nível ${level} ×${houses.length}`;
    root.matrixAutoUpdate = false; root.updateMatrix();
    const wrappers = [];
    for (const spec of specs) {
      const subsets = new Map();
      for (const house of houses) {
        const key = spec.reboco ? (house.tint || '') : '';
        if (!subsets.has(key)) subsets.set(key, []);
        subsets.get(key).push(house);
      }
      for (const [tint, subset] of subsets) {
        const mat = spec.reboco && tint ? material('reboco', tint) : spec.material;
        const inst = new THREE.InstancedMesh(spec.geometry, mat, subset.length);
        inst.castShadow = false; inst.receiveShadow = true;
        inst.frustumCulled = true;   // boundingSphere justa em compactWrapper
        inst.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);
        inst.count = 0; inst.visible = false;
        inst.matrixAutoUpdate = false; inst.updateMatrix();
        root.add(inst);
        wrappers.push({inst, level, houses: subset, rel: spec.rel, radius: spec.radius});
      }
    }
    return {root, wrappers};
  }

  // Bloco longe: todas as casas do grupo estao na banda distante.
  function instanceFar(template, placements) {
    const level = [2, 1, 0].find(l => template.visuals[l]);
    if (level === undefined) return null;
    const houses = placements.map(p => ({...p, band: level}));
    const built = buildInstanced(template, level, houses);
    if (!built) return null;
    for (const wrapper of built.wrappers) compactWrapper(wrapper);
    return built.root;
  }

  // Esconde as casas antigas e coloca os modelos novos no grupo visual do bloco.
  function applyToChunkVisual(chunk, scene, lod) {
    const byModel = new Map();
    for (const sub of forChunk(chunk.id)) {
      const p = placement(scene, sub);
      if (!p) continue;
      if (sub.ocultar) { if (p.node) p.node.visible = false; continue; }
      const template = resolved.get(sub.modelo);
      if (!template) { loadTemplate(sub.modelo, lod === 0 ? [0, 1, 2] : [2]); continue; }
      if (p.node) p.node.visible = false;
      if (!byModel.has(sub.modelo)) byModel.set(sub.modelo, {template, entries: []});
      byModel.get(sub.modelo).entries.push({sub, p, tint: tintFor(sub)});
    }
    const placeClone = (obj, p) => {
      obj.position.set(p.x, p.y, p.z);
      obj.rotation.y = p.yaw;
      obj.matrixAutoUpdate = false; obj.updateMatrix();   // casa fixa (Fase 2)
      scene.add(obj);
    };
    for (const {template, entries} of byModel.values()) {
      if (lod !== 0) {
        // Bloco longe: instanciado a partir de 2 casas do tipo (era 3, e a
        // pintura fragmentava o grupo; agora so o reboco separa por cor).
        const placements = entries.map(({p, tint}) => ({x: p.x, y: p.y, z: p.z, yaw: p.yaw, tint}));
        const group = placements.length >= 2 ? instanceFar(template, placements) : null;
        if (group) { scene.add(group); continue; }
        for (const {p, tint} of entries) {
          const obj = instance(template, lod, tint);
          placeClone(obj, p);
          registerInteriors(obj, p.x, p.z);
        }
        continue;
      }
      // Bloco perto (Fase C): tipo repetido (2+) com nivel 1 instanciavel
      // vira clone nivel 0 por casa (perto: interior/porta/loot intactos) +
      // InstancedMesh dos niveis 1/2 por banda de distancia. Tipo unico ou
      // template nao instanciavel segue no clone LOD de antes (agora com o
      // nivel 2 carregado e sem sombra no nivel 1).
      const specs1 = entries.length >= 2 && template.visuals[0] ? instancedSpecs(template, 1) : null;
      if (!specs1) {
        for (const {sub, p, tint} of entries) {
          const obj = instance(template, lod, tint);
          obj.name = `construção ${sub.modelo} (${sub.alvo})`;
          placeClone(obj, p);
          if (obj.isLOD) registerLod(obj, p.x, p.y, p.z);
          registerInteriors(obj, p.x, p.z);
          if (api.moveis && template.moveis.length) api.moveis.attach(scene, template.moveis, `${chunk.id}_${(sub.adicao ? 'a' : 's') + sub.index}`, p);
        }
        continue;
      }
      const hasLevel2 = !!instancedSpecs(template, 2);
      const houses = entries.map(({sub, p, tint}) => {
        const clone = cloneLevel(template, 0, tint);
        clone.name = `construção ${sub.modelo} (${sub.alvo})`;
        placeClone(clone, p);   // nasce visivel; a 1a avaliacao poe na banda
        registerInteriors(clone, p.x, p.z);
        if (api.moveis && template.moveis.length) api.moveis.attach(scene, template.moveis, `${chunk.id}_${(sub.adicao ? 'a' : 's') + sub.index}`, p);
        return {x: p.x, y: p.y, z: p.z, yaw: p.yaw, tint, clone, band: -1, hasLevel2,
          d1: template.distances[1] ?? DEFAULT_LOD_DISTANCES[1],
          d2: template.distances[2] ?? DEFAULT_LOD_DISTANCES[2], group: null};
      });
      const built1 = buildInstanced(template, 1, houses);
      const built2 = hasLevel2 ? buildInstanced(template, 2, houses) : null;
      scene.add(built1.root);
      if (built2) scene.add(built2.root);
      const group = {root: built1.root, wrappers: [...built1.wrappers, ...(built2 ? built2.wrappers : [])]};
      for (const house of houses) { house.group = group; registerHouse(house); }
    }
  }

  // Lote 3 (luneta enxuta): objetos que não precisam entrar na imagem da
  // luneta — interior das casas (só aparece a <27 m) e móveis montados
  // (só a <35 m, nas casas mais perto). Quem chama esconde durante o render
  // da luneta e religa em seguida; a imagem principal não muda.
  function scopeHiddenObjects() {
    const hidden = [];
    for (const e of interiorMeshes) if (e.mesh.visible) hidden.push(e.mesh);
    for (const h of api.moveis?.houses || []) if (h.holder.visible) hidden.push(h.holder);
    return hidden;
  }

  const api = {
    catalog, material, loadTemplate, moveis: null, scopeHiddenObjects,
    // A cada quadro (posição da câmera): monta e mostra os móveis das casas perto.
    updateMoveis(position) { api.moveis?.update(position); updateInteriors(position); updateLods(position); },
    // Carrega os modelos que o bloco usa (antes de extrair as colisões).
    async ready(chunkId, lod = 0) { await Promise.all(forChunk(chunkId).filter(s => !s.ocultar).map(s => loadTemplate(s.modelo, lod === 0 ? [0, 1, 2] : [2]).catch(() => null))); },
    hasChunk: id => forChunk(id).length > 0,
    applyToChunkData, applyToChunkVisual
  };
  return api;
}
