import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

// Etapa 2 do plano gráfico: vegetação espalhada por regras.
//
// - Árvores: lista fixa gerada no carregamento. Perto do jogador usam o modelo
//   3D completo (com sombra); longe, um impostor de dois planos cruzados com a
//   imagem do próprio modelo. O raio de troca é o mesmo nos dois lados, então
//   nenhuma árvore aparece duplicada ou some.
// - Arbustos, samambaias, pedras e tufos de grama: gerados por célula ao redor
//   do jogador, de forma determinística (a mesma posição sempre gera o mesmo
//   conteúdo), sem guardar milhões de instâncias na memória.

const VEG_PRESETS = {
  low: {treeNear: 60, scrubRadius: 45, grassRadius: 18, grassPerCell: 8, shadows: false},
  medium: {treeNear: 95, scrubRadius: 75, grassRadius: 32, grassPerCell: 12, shadows: true},
  high: {treeNear: 140, scrubRadius: 110, grassRadius: 48, grassPerCell: 16, shadows: true}
};
const TREE_CELL = 18;          // m: uma tentativa de árvore por célula
const GROUP_SIZE = 2000;       // m: impostores agrupados em blocos de 2 km
const HASH_CELL = 100;         // m: índice espacial das árvores
const SMALL_CELL = 8;          // m: célula da vegetação pequena

function hash2(x, z, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function rngFor(x, z, seed) { let s = Math.floor(hash2(x, z, seed) * 4294967296) >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

const windUniforms = {uTime: {value: 0}};
function addWind(material, strength, flexPower = 1.6) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.(shader, renderer);
    shader.uniforms.uWindTime = windUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  #ifdef USE_INSTANCING
  vec3 windOrigin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  #else
  vec3 windOrigin = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  #endif
  float flex = pow(max(transformed.y, 0.0), ${flexPower.toFixed(2)});
  float gust = sin(uWindTime * 1.3 + windOrigin.x * .05 + windOrigin.z * .04) * .6 + sin(uWindTime * 2.9 + windOrigin.x * .21) * .4;
  transformed.x += gust * ${strength.toFixed(4)} * flex;
  transformed.z += gust * ${(strength * .6).toFixed(4)} * flex;
}`);
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (key ? key() : '') + `wind${strength}${flexPower}`;
}

// Folhas e grama são planos com as duas faces visíveis. Sem isto, o lado de trás
// recebe a normal invertida e fica preto; aqui as duas faces usam a mesma normal.
function shareNormalBothSides(material) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal *= faceDirection;\n#endif');
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (key ? key() : '') + 'bothsides';
}

function loadModel(loader, url) {
  return new Promise((resolve, reject) => loader.load(url, gltf => {
    const scene = gltf.scene; scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3());
    const parts = [];
    scene.traverse(o => { if (o.isMesh) parts.push({geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone()}); });
    resolve({scene, parts, box, height: Math.max(size.y, .001), width: Math.max(size.x, size.z, .001)});
  }, undefined, reject));
}

// Captura a cor do modelo (sem luz) numa textura, para o impostor ser iluminado
// pela cena igual ao modelo 3D.
function bakeImpostor(renderer, model) {
  const target = new THREE.WebGLRenderTarget(256, 512, {generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});
  const scene = new THREE.Scene(), clone = model.scene.clone(true);
  clone.traverse(o => {
    if (!o.isMesh) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const basic = list.map(m => new THREE.MeshBasicMaterial({map: m.map, color: m.color, alphaTest: .45, transparent: false, side: THREE.DoubleSide}));
    o.material = Array.isArray(o.material) ? basic : basic[0];
  });
  scene.add(clone);
  const {box} = model, size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const halfH = Math.max(size.y / 2, Math.max(size.x, size.z)) * 1.02, halfW = halfH / 2;
  const camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, .1, 1000);
  camera.position.set(center.x, center.y, box.max.z + 50); camera.lookAt(center.x, center.y, center.z);
  const previousTarget = renderer.getRenderTarget(), previousClear = renderer.getClearColor(new THREE.Color()), previousAlpha = renderer.getClearAlpha();
  const previousToneMapping = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(target); renderer.setClearColor(0x4a5a34, 0); renderer.clear(); renderer.render(scene, camera);
  renderer.setRenderTarget(previousTarget); renderer.setClearColor(previousClear, previousAlpha); renderer.toneMapping = previousToneMapping;
  clone.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
  return {texture: target.texture, width: halfW * 2, height: halfH * 2, bottom: center.y - halfH};
}

function impostorGeometry(width, height) {
  const a = new THREE.PlaneGeometry(width, height); a.translate(0, height / 2, 0);
  const b = a.clone(); b.rotateY(Math.PI / 2);
  const geo = mergeSimple([a, b]);
  // Normais inclinadas para cima: o impostor não escurece quando visto de lado.
  const n = geo.attributes.normal;
  for (let i = 0; i < n.count; i++) { const v = new THREE.Vector3(n.getX(i) * .35, 1, n.getZ(i) * .35).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return geo;
}

function mergeSimple(geometries) {
  const out = new THREE.BufferGeometry(), attrs = ['position', 'normal', 'uv'], data = {}, index = [];
  let offset = 0;
  for (const name of attrs) data[name] = [];
  for (const g of geometries) {
    for (const name of attrs) data[name].push(...g.attributes[name].array);
    for (const i of g.index.array) index.push(i + offset);
    offset += g.attributes.position.count;
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
  out.setIndex(index);
  return out;
}

function grassCardGeometry() {
  const cards = [0, Math.PI / 3, Math.PI * 2 / 3].map(angle => { const g = new THREE.PlaneGeometry(1.1, .75, 1, 2); g.translate(0, .375, 0); g.rotateY(angle); return g; });
  const geo = mergeSimple(cards), n = geo.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return geo;
}

export async function createVegetation({renderer, mapState, densityAt, quality = () => 'medium', seed = 7319, onProgress = () => {}}) {
  const root = new THREE.Group(); root.name = 'vegetação';
  root.matrixAutoUpdate = false; root.updateMatrix();   // Fase 2: so instanceMatrix muda
  mapState.root.add(root);
  const terrainHeight = mapState.terrainHeight;
  const base = new URL('./assets/', new URL('../', import.meta.url)).href;
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); // Lote 1: decoder registrado (modelos .gltf atuais nao usam; habilita Meshopt futuro sem quebrar)
  const toWorldX = x => x - 5000, toWorldZ = z => 5000 - z;
  let preset = VEG_PRESETS[quality()] || VEG_PRESETS.medium;

  // ---- Lista de árvores ----------------------------------------------------
  const trees = [];   // {x, z (mundo), y, scale, rot, variant}
  const hash = new Map();
  const treeCells = Math.ceil(10000 / TREE_CELL);
  for (let cz = 0; cz < treeCells; cz++) {
    for (let cx = 0; cx < treeCells; cx++) {
    const r = hash2(cx, cz, seed);
    if (r > .6) continue; // corta cedo a maioria das células
    const x = (cx + hash2(cx, cz, seed + 1)) * TREE_CELL, z = (cz + hash2(cx, cz, seed + 2)) * TREE_CELL;
    const density = densityAt(x, z).tree;
    if (r > density * .45) continue;
    const wx = toWorldX(x), wz = toWorldZ(z);
    const tree = {x: wx, z: wz, y: terrainHeight(x, z), scale: .75 + hash2(cx, cz, seed + 3) * .55, rot: hash2(cx, cz, seed + 4) * Math.PI * 2, variant: hash2(cx, cz, seed + 5) < .5 ? 0 : 1};
    trees.push(tree);
    const key = Math.floor(wx / HASH_CELL) + ',' + Math.floor(wz / HASH_CELL);
    if (!hash.has(key)) hash.set(key, []);
      hash.get(key).push(tree);
    }
    if (cz % 10 === 0 || cz === treeCells - 1) {
      onProgress((cz + 1) / treeCells);
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
  }
  root.userData.treeCount = trees.length;

  const nearCenter = new THREE.Vector3(1e9, 0, 1e9);
  const impostorUniforms = {uNearCenter: {value: nearCenter}, uNearRadius: {value: preset.treeNear}};
  const nearMeshes = [[], []];
  const dummy = new THREE.Object3D(), matrix = new THREE.Matrix4(), partMatrix = new THREE.Matrix4();
  let treeModels = null;

  const treeMatrix = (tree, model) => {
    const s = tree.scale * 17 / model.height;
    dummy.position.set(tree.x, tree.y - model.box.min.y * s - .15, tree.z); dummy.rotation.set(0, tree.rot, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
    return dummy.matrix;
  };

  const ready = Promise.all(['CommonTree_1.gltf', 'CommonTree_2.gltf'].map(file => loadModel(loader, base + 'vegetation/' + file))).then(models => {
    treeModels = models;
    models.forEach((model, variant) => {
      // Folhagem um pouco mais escura e menos saturada, mais perto de mata real.
      for (const part of model.parts) {
        // Ajuste feito no material original: o impostor é capturado com a mesma cor.
        const material = part.material;
        if (/leaves/i.test(material.name)) { material.color.setRGB(.52, .62, .44); addWind(material, .018, 1.4); shareNormalBothSides(material); }
        else material.color.setRGB(.7, .66, .6);
        material.roughness = .9; material.metalness = 0; material.alphaTest = .45; material.transparent = false; material.side = THREE.DoubleSide;
        part.material = material;
        const mesh = new THREE.InstancedMesh(part.geometry, material, 900);
        mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = preset.shadows; mesh.receiveShadow = true;
        mesh.name = `árvore ${variant} perto`;
        mesh.matrixAutoUpdate = false; mesh.updateMatrix();
        root.add(mesh); nearMeshes[variant].push({mesh, part});
      }
      const bake = bakeImpostor(renderer, model);
      const material = new THREE.MeshStandardMaterial({map: bake.texture, alphaTest: .5, side: THREE.DoubleSide, roughness: .95, color: 0xffffff});
      shareNormalBothSides(material);
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, impostorUniforms);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform vec3 uNearCenter;\nuniform float uNearRadius;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec4 io = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); if (distance(io.xz, uNearCenter.xz) < uNearRadius) transformed *= 0.0; }');
      };
      material.customProgramCacheKey = () => 'arena-impostor';
      addWind(material, .012, 1.4);
      const geometry = impostorGeometry(bake.width, bake.height);
      // Impostores agrupados em blocos de 2 km para o descarte por frustum funcionar.
      const groups = new Map();
      for (const tree of trees) {
        if (tree.variant !== variant) continue;
        const key = Math.floor((tree.x + 5000) / GROUP_SIZE) + ',' + Math.floor((tree.z + 5000) / GROUP_SIZE);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(tree);
      }
      for (const list of groups.values()) {
        const mesh = new THREE.InstancedMesh(geometry, material, list.length);
        list.forEach((tree, i) => {
          const s = tree.scale * 17 / model.height;
          dummy.position.set(tree.x, tree.y - .15 + (bake.bottom - model.box.min.y) * s, tree.z); dummy.rotation.set(0, tree.rot, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); mesh.name = 'impostores de árvore';
        mesh.matrixAutoUpdate = false; mesh.updateMatrix();
        root.add(mesh);
      }
    });
  });

  function rebuildNearTrees(center) {
    nearCenter.copy(center);
    impostorUniforms.uNearRadius.value = preset.treeNear;
    if (!treeModels) return;
    const counts = [0, 0], r = preset.treeNear, r2 = r * r;
    const minX = Math.floor((center.x - r) / HASH_CELL), maxX = Math.floor((center.x + r) / HASH_CELL);
    const minZ = Math.floor((center.z - r) / HASH_CELL), maxZ = Math.floor((center.z + r) / HASH_CELL);
    for (let hx = minX; hx <= maxX; hx++) for (let hz = minZ; hz <= maxZ; hz++) {
      const list = hash.get(hx + ',' + hz); if (!list) continue;
      for (const tree of list) {
        const dx = tree.x - center.x, dz = tree.z - center.z;
        if (dx * dx + dz * dz >= r2) continue;
        const model = treeModels[tree.variant], i = counts[tree.variant]++;
        const tm = treeMatrix(tree, model);
        for (const {mesh, part} of nearMeshes[tree.variant]) if (i < mesh.instanceMatrix.count) mesh.setMatrixAt(i, matrix.multiplyMatrices(tm, part.matrix));
      }
    }
    nearMeshes.forEach((list, variant) => list.forEach(({mesh}) => { mesh.count = Math.min(counts[variant], mesh.instanceMatrix.count); mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = preset.shadows; }));
  }

  // ---- Vegetação pequena ao redor do jogador -----------------------------
  const smallKinds = [];
  const tuftTexture = new THREE.TextureLoader().load(base + 'terrain/grass_tuft.png');
  tuftTexture.colorSpace = THREE.SRGBColorSpace; tuftTexture.anisotropy = 4;
  const grassMaterial = new THREE.MeshStandardMaterial({map: tuftTexture, alphaTest: .42, side: THREE.DoubleSide, roughness: 1, color: 0xffffff});
  addWind(grassMaterial, .16, 1.6);
  shareNormalBothSides(grassMaterial);
  const grassMesh = new THREE.InstancedMesh(grassCardGeometry(), grassMaterial, 16000);
  grassMesh.count = 0; grassMesh.frustumCulled = false; grassMesh.name = 'tufos de grama';
  grassMesh.matrixAutoUpdate = false; grassMesh.updateMatrix();
  grassMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(16000 * 3), 3);
  root.add(grassMesh);

  const smallSpecs = [
    // A textura original do arbusto é vermelha; usamos a folhagem verde das árvores.
    {file: 'Bush_Common.gltf', key: 'scrub', perCell: .1, height: [1.2, 2.4], tint: [.5, .6, .42], wind: .03, shadow: true, map: 'Leaves_NormalTree_C.png'},
    {file: 'Fern_1.gltf', key: 'scrub', perCell: .28, height: [.5, 1.1], tint: [.55, .66, .44], wind: .05},
    {file: 'Rock_Medium_1.gltf', key: 'rock', perCell: .14, height: [.35, 1.4], tint: [.85, .82, .76]},
    {file: 'Pebble_Round_1.gltf', key: 'rock', perCell: .3, height: [.12, .3], tint: [.9, .86, .8]}
  ];
  const smallReady = Promise.all(smallSpecs.map(spec => loadModel(loader, base + 'vegetation/' + spec.file).then(model => {
    const kind = {spec, model, meshes: []};
    for (const part of model.parts) {
      const material = part.material.clone();
      material.color.setRGB(...spec.tint); material.roughness = .95; material.metalness = 0;
      if (spec.map) { const map = new THREE.TextureLoader().load(base + 'vegetation/' + spec.map); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; material.map = map; }
      if (material.alphaTest > 0 || /leaves/i.test(material.name)) { material.alphaTest = .45; material.transparent = false; material.side = THREE.DoubleSide; shareNormalBothSides(material); }
      if (spec.wind) addWind(material, spec.wind, 1.5);
      const mesh = new THREE.InstancedMesh(part.geometry, material, 2500);
      mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = !!spec.shadow && preset.shadows; mesh.receiveShadow = true; mesh.name = spec.file;
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      root.add(mesh); kind.meshes.push({mesh, part});
    }
    smallKinds.push(kind);
  }).catch(error => console.warn('[vegetação] falha ao carregar', spec.file, error))));

  const smallCenter = new THREE.Vector3(1e9, 0, 1e9), tint = new THREE.Color();
  function rebuildSmall(center) {
    smallCenter.copy(center);
    const grassR = preset.grassRadius, scrubR = preset.scrubRadius, maxR = Math.max(grassR, scrubR);
    const counts = new Map(); let grassCount = 0;
    const c0x = Math.floor((center.x - maxR) / SMALL_CELL), c1x = Math.floor((center.x + maxR) / SMALL_CELL);
    const c0z = Math.floor((center.z - maxR) / SMALL_CELL), c1z = Math.floor((center.z + maxR) / SMALL_CELL);
    for (let cx = c0x; cx <= c1x; cx++) for (let cz = c0z; cz <= c1z; cz++) {
      const ccx = (cx + .5) * SMALL_CELL, ccz = (cz + .5) * SMALL_CELL, cd = Math.hypot(ccx - center.x, ccz - center.z);
      if (cd > maxR + SMALL_CELL) continue;
      const lx = ccx + 5000, lz = 5000 - ccz, density = densityAt(lx, lz);
      const rand = rngFor(cx, cz, seed + 11);
      if (cd < grassR && density.grass > .02) {
        const n = Math.round(preset.grassPerCell * density.grass * (1 - smoothFade(cd, grassR * .7, grassR) * .7));
        for (let i = 0; i < n && grassCount < grassMesh.instanceMatrix.count; i++) {
          const x = cx * SMALL_CELL + rand() * SMALL_CELL, z = cz * SMALL_CELL + rand() * SMALL_CELL;
          const s = .75 + rand() * .75;
          dummy.position.set(x, terrainHeight(x + 5000, 5000 - z) - .04, z); dummy.rotation.set(0, rand() * Math.PI, 0); dummy.scale.set(s, s * (.8 + rand() * .5), s); dummy.updateMatrix();
          grassMesh.setMatrixAt(grassCount, dummy.matrix);
          const dry = rand() < density.dry ? .35 : 0, v = .82 + rand() * .3;
          tint.setRGB(v * (.8 + dry * .45), v * (1 - dry * .05), v * (.72 - dry * .3)); grassMesh.setColorAt(grassCount, tint);
          grassCount++;
        }
      }
      if (cd > scrubR) continue;
      for (const kind of smallKinds) {
        const {spec, model} = kind, amount = spec.perCell * (spec.key === 'rock' ? density.rock : density.scrub) * (SMALL_CELL * SMALL_CELL / 64);
        let n = Math.floor(amount); if (rand() < amount - n) n++;
        for (let i = 0; i < n; i++) {
          const x = cx * SMALL_CELL + rand() * SMALL_CELL, z = cz * SMALL_CELL + rand() * SMALL_CELL;
          const h = spec.height[0] + rand() * (spec.height[1] - spec.height[0]), s = h / model.height;
          dummy.position.set(x, terrainHeight(x + 5000, 5000 - z) - model.box.min.y * s - (spec.key === 'rock' ? h * .25 : .05), z);
          dummy.rotation.set(spec.key === 'rock' ? rand() * .4 : 0, rand() * Math.PI * 2, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
          const index = counts.get(kind) || 0;
          if (index >= 2500) continue;
          for (const {mesh, part} of kind.meshes) mesh.setMatrixAt(index, matrix.multiplyMatrices(dummy.matrix, part.matrix));
          counts.set(kind, index + 1);
        }
      }
    }
    grassMesh.count = grassCount; grassMesh.instanceMatrix.needsUpdate = true; if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    for (const kind of smallKinds) for (const {mesh} of kind.meshes) { mesh.count = counts.get(kind) || 0; mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = !!kind.spec.shadow && preset.shadows; }
  }

  let lastQuality = quality();
  function update(cameraPosition, dt) {
    windUniforms.uTime.value += dt || 0;
    const q = quality();
    if (q !== lastQuality) { lastQuality = q; preset = VEG_PRESETS[q] || VEG_PRESETS.medium; nearCenter.set(1e9, 0, 1e9); smallCenter.set(1e9, 0, 1e9); }
    if (Math.hypot(cameraPosition.x - nearCenter.x, cameraPosition.z - nearCenter.z) > 8) rebuildNearTrees(cameraPosition);
    if (Math.hypot(cameraPosition.x - smallCenter.x, cameraPosition.z - smallCenter.z) > SMALL_CELL * 1.5) rebuildSmall(cameraPosition);
  }
  Promise.all([ready, smallReady]).then(() => { nearCenter.set(1e9, 0, 1e9); smallCenter.set(1e9, 0, 1e9); }).catch(error => console.warn('[vegetação] carregamento parcial', error));
  return {root, update, ready, treeCount: trees.length};
}

function smoothFade(d, a, b) { const t = Math.max(0, Math.min(1, (d - a) / (b - a))); return t * t * (3 - 2 * t); }
