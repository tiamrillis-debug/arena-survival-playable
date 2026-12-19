import * as THREE from 'three';

// Grama de perto para os mapas do Blender: tufos instanciados ao redor do
// jogador, onde o chão do bloco é campo (cor verde), fora de ruas, casas e água.
// A posição de cada tufo sai de um hash da célula, então andar e voltar gera a
// mesma grama. A cor do tufo acompanha a cor do chão embaixo dele.

const PRESETS = {
  low: {radius: 20, perCell: 6},
  medium: {radius: 28, perCell: 7},
  high: {radius: 40, perCell: 9}
};
const CELL = 2;            // m: célula de distribuição
const MAX_TUFTS = 14000;

function hash2(x, z, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function rngFor(x, z, seed) { let s = Math.floor(hash2(x, z, seed) * 4294967296) >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

function tuftGeometry() {
  const parts = [0, Math.PI / 3, Math.PI * 2 / 3].map(angle => { const g = new THREE.PlaneGeometry(.9, .55, 1, 2); g.translate(0, .275, 0); g.rotateY(angle); return g.toNonIndexed(); });
  const merged = new THREE.BufferGeometry(), keys = ['position', 'normal', 'uv'];
  for (const key of keys) {
    const arrays = parts.map(g => g.attributes[key].array), total = arrays.reduce((n, a) => n + a.length, 0), out = new Float32Array(total);
    let offset = 0; for (const a of arrays) { out.set(a, offset); offset += a.length; }
    merged.setAttribute(key, new THREE.BufferAttribute(out, parts[0].attributes[key].itemSize));
  }
  // Normal para cima: o tufo é iluminado como o chão e não escurece de lado.
  const n = merged.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return merged;
}

export function createNearGrass({mapState, textureUrl, quality = () => 'medium', seed = 5113}) {
  const time = {value: 0};
  const texture = new THREE.TextureLoader().load(textureUrl);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({map: texture, alphaTest: .42, side: THREE.DoubleSide, roughness: 1, metalness: 0});
  material.onBeforeCompile = shader => {
    shader.uniforms.uGrassTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uGrassTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 o = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float flex = transformed.y * transformed.y * 3.0;
          float gust = sin(uGrassTime * 1.4 + o.x * .07 + o.z * .05) * .6 + sin(uGrassTime * 3.1 + o.x * .23) * .4;
          transformed.x += gust * .06 * flex; transformed.z += gust * .035 * flex;
        }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal *= faceDirection;\n#endif');
  };
  material.customProgramCacheKey = () => 'arena-near-grass';

  const mesh = new THREE.InstancedMesh(tuftGeometry(), material, MAX_TUFTS);
  mesh.name = 'grama de perto'; mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false; mesh.updateMatrix();   // Fase 2: so as instancias mudam
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_TUFTS * 3), 3);
  // Fase 5 (CPU): buffers reescritos a cada rebuild; uso dinamico para o driver.
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mapState.root.add(mesh);

  const dummy = new THREE.Object3D(), tint = new THREE.Color(), center = new THREE.Vector3(1e9, 0, 1e9);
  let presetName = null, lastChunkVersion = -1;

  function rebuild(position) {
    const preset = PRESETS[presetName] || PRESETS.medium, R = preset.radius;
    center.copy(position);
    let count = 0;
    const c0x = Math.floor((position.x - R) / CELL), c1x = Math.floor((position.x + R) / CELL);
    const c0z = Math.floor((position.z - R) / CELL), c1z = Math.floor((position.z + R) / CELL);
    for (let cx = c0x; cx <= c1x && count < MAX_TUFTS; cx++) for (let cz = c0z; cz <= c1z && count < MAX_TUFTS; cz++) {
      const ccx = (cx + .5) * CELL, ccz = (cz + .5) * CELL, dist = Math.hypot(ccx - position.x, ccz - position.z);
      if (dist > R) continue;
      // Mais ralo na borda do raio, para não haver uma linha onde a grama acaba.
      const edge = 1 - Math.max(0, (dist - R * .65) / (R * .35));
      const rand = rngFor(cx, cz, seed);
      const n = Math.round(preset.perCell * edge);
      for (let i = 0; i < n && count < MAX_TUFTS; i++) {
        const x = (cx + rand()) * CELL, z = (cz + rand()) * CELL, keep = rand(), s = .7 + rand() * .7, rot = rand() * Math.PI, shade = .85 + rand() * .3;
        const sample = mapState.grassAt(x, z);
        if (keep > sample.density) continue;
        dummy.position.set(x, mapState.worldHeight(x, z) - .03, z);
        dummy.rotation.set(0, rot, 0); dummy.scale.set(s, s * (.75 + keep * .6), s); dummy.updateMatrix();
        mesh.setMatrixAt(count, dummy.matrix);
        // A textura do tufo é verde; o tom puxa para a cor do chão do bloco.
        tint.setRGB(sample.r * 2.1 * shade, sample.g * 1.75 * shade, sample.b * 2.0 * shade);
        mesh.setColorAt(count, tint);
        count++;
      }
    }
    mesh.count = count;
    markInstanceUpdated(mesh.instanceMatrix, count, 16);
    markInstanceUpdated(mesh.instanceColor, count, 3);
  }

  // Fase 5 (CPU): sobe so o trecho usado [0, count) em vez do buffer inteiro
  // de MAX_TUFTS (matriz ~896 KB + cor ~168 KB a cada rebuild). O rebuild em
  // si continua inteiro: a ordem/densidade dos tufos depende da posicao, entao
  // nao ha uma faixa nova isolada para reconstruir sem mudar o visual. A API
  // de faixa mudou entre versoes do Three; detecta a disponivel e, sem
  // nenhuma, cai para o upload completo de antes. Mesmo visual: instancias
  // alem de count nao sao desenhadas.
  function markInstanceUpdated(attribute, count, itemSize) {
    const n = count * itemSize;
    if (attribute.addUpdateRange) attribute.addUpdateRange(0, n);
    else if (Array.isArray(attribute.updateRanges)) attribute.updateRanges.push({start: 0, count: n});
    else if (attribute.updateRange) { attribute.updateRange.offset = 0; attribute.updateRange.count = n; }
    attribute.needsUpdate = true;
  }

  function update(position, dt) {
    time.value += dt || 0;
    const q = quality();
    // Refaz ao trocar de qualidade, ao andar 3 m ou quando chega um bloco completo novo.
    const chunkVersion = Number(mapState.chunksVersion ?? 0);
    if (q !== presetName || chunkVersion !== lastChunkVersion || Math.hypot(position.x - center.x, position.z - center.z) > 6) {
      presetName = q; lastChunkVersion = chunkVersion; rebuild(position);
    }
  }
  return {mesh, update, get count() { return mesh.count; }};
}
