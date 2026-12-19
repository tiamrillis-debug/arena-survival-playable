import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

// Móveis e objetos das construções (plano de mobília, scripts/moveis/).
//
// Cada construção traz no LOD0 vazios MOV_ (móvel, giro, cômodo, variante, estado, cor).
// Aqui, para cada casa do mapa:
// - sorteia (sempre igual para a mesma casa) o arranjo de cada cômodo e se ele está
//   arrumado ou revirado (revirado usa a versão _r do móvel, quando existe);
// - devolve as caixas de colisão e os pontos de vasculhar dos móveis;
// - junta todos os móveis da casa numa malha por material e por andar, montada só quando o
//   jogador chega perto e desenhada só até DISTANCIA metros, nas MAX_CASAS casas mais perto
//   e só no andar do jogador e no de baixo (poucas chamadas de desenho e triângulos).

const DISTANCIA = 35;          // móveis aparecem até aqui (mais o raio da casa)
const MONTAR = 50;             // monta a malha da casa antes de ela aparecer
const REVIRADO = .45;          // chance de um cômodo estar revirado
const ANDAR = 3.0;             // de piso a piso nos prédios: cada andar vira um grupo próprio
const MAX_CASAS = 5;           // só as casas mais perto mostram móveis (rua cheia de prédios: até ~35 chamadas)
const MAGENTA = c => c[0] > .97 && c[1] < .03 && c[2] > .97;
// Materiais lisos juntados num só (a cor vai na cor de vértice): menos chamadas de desenho.
const JUNTA = {ceramica: ['liso', 0xf0f0ec], esmalte: ['liso', 0xe6e4de], plastico: ['liso', 0xd4d4d4],
  inox: ['metal_liso', 0xb8babc], espelho: ['metal_liso', 0xd2dade]};

export async function loadMoveis(baseUrl, material) {
  let catalog;
  try {
    const response = await fetch(new URL('moveis.json', baseUrl).href, {cache: 'no-cache'});
    if (!response.ok) return null;
    catalog = await response.json();
  } catch (error) { console.warn('[móveis] catálogo indisponível', error); return null; }
  return createMoveis(catalog, baseUrl, material);
}

// Número pseudoaleatório estável a partir de um texto.
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 100000) / 100000;
}

export function createMoveis(catalog, baseUrl, material) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const pieces = new Map();       // id -> Promise<[{name, position, normal, uv, color, index}]>
  const ready = new Map();        // id -> peças carregadas
  const tints = new Map();
  const houses = [];              // casas com móveis nos blocos carregados

  const info = id => catalog.moveis[id];
  const tint = name => {
    if (!tints.has(name)) {
      const hex = catalog.cores?.[name];
      const c = new THREE.Color(hex || '#ffffff');
      tints.set(name, [c.r, c.g, c.b]);
    }
    return tints.get(name);
  };

  function loadPiece(id) {
    if (pieces.has(id)) return pieces.get(id);
    const promise = loader.loadAsync(new URL(info(id).arquivo, baseUrl).href).then(gltf => {
      const list = [];
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
        const name = (o.material?.name || '').replace(/^M_/, '').replace(/\.\d+$/, '');
        const n = g.attributes.position.count;
        const color = new Float32Array(n * 3);
        // a cor de vértice do móvel ('Col' do kit); se vier como segunda cor, usa ela
        const src = g.attributes.color_1 || g.attributes.color;
        for (let i = 0; i < n; i++) {
          color[i * 3] = src ? src.getX(i) : 1; color[i * 3 + 1] = src ? src.getY(i) : 1; color[i * 3 + 2] = src ? src.getZ(i) : 1;
        }
        list.push({name, position: g.attributes.position.array.slice(), normal: g.attributes.normal?.array.slice(),
          uv: g.attributes.uv?.array.slice(), color, index: g.index ? g.index.array.slice() : null, count: n});
        g.dispose();
      });
      ready.set(id, list);
      // Lote 2 (LRU seguro): as peças em RAM são só arrays; casas já montadas
      // têm a geometria própria e não dependem deste cache. Teto de peças
      // residentes: as mais antigas saem e recarregam se uma casa precisar.
      while (ready.size > 96) {
        const oldest = ready.keys().next().value;
        if (oldest === id) break;
        ready.delete(oldest); pieces.delete(oldest);
      }
      return list;
    });
    promise.catch(error => { console.warn('[móveis] móvel indisponível', id, error); pieces.delete(id); });
    pieces.set(id, promise);
    return promise;
  }

  // Móveis ativos de uma casa: arranjo e estado sorteados por cômodo.
  function choose(list, tag, force) {
    const groups = new Map();
    for (const m of list) {
      const key = m.grupo || '_';
      if (!groups.has(key)) groups.set(key, 0);
      if (Number.isFinite(m.v)) groups.set(key, Math.max(groups.get(key), m.v + 1));
    }
    const pick = new Map();
    for (const [key, count] of groups) {
      pick.set(key, {v: count ? Math.floor(hash(tag + '|v|' + key) * count) : 0, r: typeof force === 'boolean' ? force : hash(tag + '|r|' + key) < REVIRADO});
    }
    const out = [];
    for (const m of list) {
      const p = pick.get(m.grupo || '_');
      if (Number.isFinite(m.v) && m.v !== p.v) continue;
      if (m.estado === 'r' && !p.r) continue;
      if (m.estado === 'a' && p.r) continue;
      let id = m.movel;
      if (p.r && info(id + '_r')) id += '_r';
      if (!info(id)) continue;
      out.push({...m, id, revirado: p.r});
    }
    return out;
  }

  // Do espaço do móvel (Blender: x, y, z para cima) para o espaço da construção (glTF: x, y para cima, z).
  function toHouse(m, bx, by) {
    const g = THREE.MathUtils.degToRad(m.giro || 0), c = Math.cos(g), s = Math.sin(g);
    const hx = m.x + bx * c - by * s, hy = -m.z + bx * s + by * c;    // Blender da construção
    return {x: hx, z: -hy};
  }

  // Colisões (caixas no espaço da construção, base em y) e pontos de vasculhar.
  function dataFor(list, tag) {
    const colliders = [], search = [];
    choose(list, tag).forEach((m, k) => {
      const it = info(m.id), quarter = Math.abs(Math.sin(THREE.MathUtils.degToRad(m.giro || 0))) > .5;
      for (const [cx, cy, cz, sx, sy, sz] of it.colisoes || []) {
        const p = toHouse(m, cx, cy);
        colliders.push({x: p.x, z: p.z, y: m.y + cz - sz / 2, h: sz, w: quarter ? sy : sx, d: quarter ? sx : sy});
      }
      const b = it.vasculhar;
      if (b) {
        const p = toHouse(m, b.p[0], b.p[1]);
        search.push({x: p.x, y: m.y + b.p[2], z: p.z, tabela: b.tabela, tempo: b.tempo, movel: m.id.replace(/_r$/, ''),
          nome: (info(m.id.replace(/_r$/, ''))?.nome || it.nome), k});
      }
    });
    return {colliders, search};
  }

  // Junta os móveis da casa: uma malha por material, cores da casa já aplicadas.
  function buildMesh(entry) {
    const chosen = choose(entry.list, entry.tag, entry.force);
    const base0 = chosen.reduce((a, m) => Math.min(a, m.y), Infinity);
    const byMat = new Map();   // andar|material -> peças
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const m of chosen) {
      const parts = ready.get(m.id);
      if (!parts) return null;
      const color = m.cor ? tint(m.cor) : info(m.id).tinta ? tint(info(m.id).tinta) : null;
      q.setFromAxisAngle(up, THREE.MathUtils.degToRad(m.giro || 0));
      m4.compose(v.set(m.x, m.y, m.z), q, new THREE.Vector3(1, 1, 1)); nm.getNormalMatrix(m4);
      for (const part of parts) {
        const [mat, base] = JUNTA[part.name] || [part.name, null];
        const andar = Math.max(0, Math.floor((m.y - base0 + 1.2) / ANDAR));
        const chave = andar + '|' + mat;
        if (!byMat.has(chave)) byMat.set(chave, []);
        byMat.get(chave).push({part, matrix: m4.clone(), normalMatrix: nm.clone(), color, base: base === null ? null : new THREE.Color(base)});
      }
    }
    const group = new THREE.Group();
    group.name = 'móveis';
    const andares = new Map();
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (const [chave, items] of byMat) {
      const [andarTxt, name] = chave.split('|'), andar = +andarTxt;
      if (!andares.has(andar)) {
        const ga = new THREE.Group();
        ga.name = 'móveis andar ' + andar;
        ga.userData.piso = base0 + andar * ANDAR;      // altura do piso do andar (espaço da casa)
        andares.set(andar, ga); group.add(ga);
      }
      let verts = 0, idx = 0;
      for (const it of items) { verts += it.part.count; idx += it.part.index ? it.part.index.length : it.part.count; }
      const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), uv = new Float32Array(verts * 2), col = new Float32Array(verts * 3);
      const index = verts > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
      let vo = 0, io = 0;
      for (const it of items) {
        const P = it.part;
        for (let i = 0; i < P.count; i++) {
          p.fromArray(P.position, i * 3).applyMatrix4(it.matrix); p.toArray(pos, (vo + i) * 3);
          if (P.normal) { n.fromArray(P.normal, i * 3).applyMatrix3(it.normalMatrix).normalize(); n.toArray(nor, (vo + i) * 3); }
          if (P.uv) { uv[(vo + i) * 2] = P.uv[i * 2]; uv[(vo + i) * 2 + 1] = P.uv[i * 2 + 1]; }
          const c = [P.color[i * 3], P.color[i * 3 + 1], P.color[i * 3 + 2]];
          const out = MAGENTA(c) ? (it.color || [1, 1, 1]) : c;
          const b = it.base;
          col[(vo + i) * 3] = out[0] * (b ? b.r : 1); col[(vo + i) * 3 + 1] = out[1] * (b ? b.g : 1); col[(vo + i) * 3 + 2] = out[2] * (b ? b.b : 1);
        }
        if (P.index) for (let i = 0; i < P.index.length; i++) index[io++] = P.index[i] + vo;
        else for (let i = 0; i < P.count; i++) index[io++] = vo + i;
        vo += P.count;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setIndex(new THREE.BufferAttribute(index, 1));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, material(name));
      mesh.name = 'móveis ' + name;
      const transparent = mesh.material.transparent;
      // Dentro de casa a sombra do sol já vem das paredes: móvel não projeta sombra (metade das chamadas).
      mesh.castShadow = false; mesh.receiveShadow = true;
      if (transparent) mesh.renderOrder = 2;
      andares.get(andar).add(mesh);
    }
    return group;
  }

  // Registra os móveis de uma casa posta no bloco (visual do LOD0).
  function attach(scene, list, tag, place) {
    if (!list?.length) return;
    const holder = new THREE.Group();
    holder.name = `móveis (${tag})`;
    holder.position.set(place.x, place.y, place.z);
    holder.rotation.y = place.yaw;
    holder.visible = false;
    scene.add(holder);
    let r = 0; for (const m of list) r = Math.max(r, Math.hypot(m.x, m.z));
    houses.push({holder, scene, list, tag, x: place.x, z: place.z, radius: r + 1, state: 'idle', seen: performance.now()});
  }

  const tmp = new THREE.Vector3();
  let clock = 0;
  function update(position, force = false) {
    const now = performance.now();
    if (!force && now - clock < 200) return;
    clock = now;
    for (let i = houses.length - 1; i >= 0; i--) {
      const h = houses[i];
      // bloco descarregado ou trocado: a cena saiu do mundo
      if (!h.holder.parent || (h.attached && !h.scene.parent)) { houses.splice(i, 1); continue; }
      if (h.scene.parent) h.attached = true;
      else if (now - h.seen > 20000) { houses.splice(i, 1); continue; }
      const d = Math.hypot(position.x - h.x, position.z - h.z) - h.radius;
      if (d < MONTAR && h.state === 'idle') {
        h.state = 'loading';
        const ids = [...new Set(choose(h.list, h.tag).map(m => m.id))];
        Promise.all(ids.map(loadPiece)).then(() => {
          const mesh = buildMesh(h);
          if (mesh) { h.holder.add(mesh); h.state = 'ready'; } else h.state = 'idle';
        }).catch(() => { h.state = 'failed'; });
      }
      h.dist = d;
      h.holder.visible = false;
    }
    // as MAX_CASAS mais perto dentro de DISTANCIA; em cada uma, só o andar do jogador e o de baixo
    // (de fora, no chão, só o térreo): andares de cima de prédio não custam nada.
    const perto = houses.filter(h => h.state === 'ready' && h.dist < DISTANCIA).sort((a, b) => a.dist - b.dist).slice(0, MAX_CASAS);
    for (const h of perto) {
      h.holder.visible = true;
      const olho = position.y - h.holder.position.y;
      for (const ga of h.holder.children[0]?.children || []) {
        const piso = ga.userData.piso;
        ga.visible = piso === undefined || (piso <= olho - .4 && piso >= olho - 1.8 - ANDAR - .6);
      }
    }
  }

  // Monta uma lista de móveis (vitrine, testes) numa malha por material.
  // force: true/false liga ou desliga o revirado em todos os cômodos.
  async function montar(list, tag = 'vitrine', force) {
    const ids = [...new Set(choose(list, tag, force).map(m => m.id))];
    await Promise.all(ids.map(loadPiece));
    return buildMesh({list, tag, force});
  }

  return {catalog, choose, dataFor, attach, update, montar, get houses() { return houses; }, distance: DISTANCIA,
    tables: catalog.tabelas || {}};
}
