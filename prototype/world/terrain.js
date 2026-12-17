import * as THREE from 'three';

// Etapa 2 do plano gráfico: terreno em blocos de 1 km com níveis de detalhe
// (LOD) e material com camadas misturadas (grama, terra, rocha, areia).
//
// A malha mais detalhada usa exatamente a mesma grade e a mesma diagonal dos
// triângulos que `terrainHeight` interpola, então os pés do jogador continuam
// encostando no chão que aparece na tela.

const CHUNK_CELLS = 64;
// Distância (m) do centro do bloco até a câmera para cada nível de detalhe.
const LOD_DISTANCES = [700, 1500, 3200];
const LOD_STEPS = [1, 2, 4, 8];

export async function createTerrainGrid({size = 10000, resolution = 640, heightAt, surfaceAt, onProgress = () => {}}) {
  const verts = resolution + 1, step = size / resolution;
  const heights = new Float32Array(verts * verts);
  const surfaces = new Uint8Array(verts * verts * 3);
  for (let gz = 0; gz < verts; gz++) {
    // Linha 0 = norte (z lógico 10000), como na malha original.
    const z = size - gz * step;
    for (let gx = 0; gx < verts; gx++) {
      const x = gx * step, k = gz * verts + gx;
      heights[k] = heightAt(x, z);
      const s = surfaceAt(x, z, heights[k]);
      surfaces[k * 3] = s[0] * 255; surfaces[k * 3 + 1] = s[1] * 255; surfaces[k * 3 + 2] = s[2] * 255;
    }
    if (gz % 8 === 0 || gz === verts - 1) {
      onProgress(gz / (verts - 1));
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Mesma interpolação por triângulos da malha LOD0 (diagonal de (ix, iz+1) a (ix+1, iz)).
  const terrainHeight = (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z) || x < 0 || x > size || z < 0 || z > size) return -14;
    const gx = clamp(x / step, 0, resolution - 1e-6), gz = clamp((size - z) / step, 0, resolution - 1e-6);
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, base = iz * verts + ix;
    const h00 = heights[base], h10 = heights[base + 1], h01 = heights[base + verts], h11 = heights[base + verts + 1];
    return fx + fz <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fz : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  };
  return {size, resolution, verts, step, heights, surfaces, terrainHeight};
}

export function createTerrainMesh(root, grid, material) {
  const {resolution, verts, step, heights, surfaces, size} = grid;
  const chunksPerSide = resolution / CHUNK_CELLS, half = size / 2;
  const group = new THREE.Group(); group.name = 'terreno em blocos (LOD)'; root.add(group);
  const h = (gx, gz) => heights[clampInt(gz, 0, resolution) * verts + clampInt(gx, 0, resolution)];

  function buildGeometry(cx, cz, lod) {
    const s = LOD_STEPS[lod], n = CHUNK_CELLS / s, row = n + 1;
    const top = row * row, skirt = 4 * row, count = top + skirt;
    const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), surface = new Uint8Array(count * 3);
    const index = [];
    const skirtDepth = 2 + step * s * .6;
    const put = (v, gx, gz, drop) => {
      const k = gz * verts + gx;
      position[v * 3] = -half + gx * step; position[v * 3 + 1] = heights[k] - drop; position[v * 3 + 2] = -half + gz * step;
      // Normal pela diferença central na grade fina: igual dos dois lados da emenda entre blocos.
      const dx = (h(gx + 1, gz) - h(gx - 1, gz)) / (2 * step), dz = (h(gx, gz + 1) - h(gx, gz - 1)) / (2 * step);
      const len = Math.hypot(dx, 1, dz);
      normal[v * 3] = -dx / len; normal[v * 3 + 1] = 1 / len; normal[v * 3 + 2] = -dz / len;
      surface[v * 3] = surfaces[k * 3]; surface[v * 3 + 1] = surfaces[k * 3 + 1]; surface[v * 3 + 2] = surfaces[k * 3 + 2];
    };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(j * row + i, cx * CHUNK_CELLS + i * s, cz * CHUNK_CELLS + j * s, 0);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * row + i, b = (j + 1) * row + i, c = b + 1, d = a + 1;
      index.push(a, b, d, b, c, d);
    }
    // Saias verticais nas bordas escondem frestas entre blocos de LOD diferente.
    const edges = [
      i => [i, 0], i => [n, i], i => [n - i, n], i => [0, n - i]
    ];
    let v = top;
    for (const edge of edges) {
      const start = v;
      for (let i = 0; i <= n; i++) { const [ii, jj] = edge(i); put(v++, cx * CHUNK_CELLS + ii * s, cz * CHUNK_CELLS + jj * s, skirtDepth); }
      for (let i = 0; i < n; i++) {
        const [ia, ja] = edge(i), [ib, jb] = edge(i + 1);
        const ta = ja * row + ia, tb = jb * row + ib, sa = start + i, sb = start + i + 1;
        index.push(ta, sa, tb, tb, sa, sb, ta, tb, sa, tb, sb, sa);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('aSurface', new THREE.BufferAttribute(surface, 3, true));
    geometry.setIndex(index);
    geometry.computeBoundingSphere(); geometry.computeBoundingBox();
    return geometry;
  }

  const chunks = [];
  for (let cz = 0; cz < chunksPerSide; cz++) for (let cx = 0; cx < chunksPerSide; cx++) {
    const lod = LOD_STEPS.length - 1, geometry = buildGeometry(cx, cz, lod);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true; mesh.name = `terreno ${cx},${cz}`;
    group.add(mesh);
    const center = new THREE.Vector3(-half + (cx + .5) * CHUNK_CELLS * step, 0, -half + (cz + .5) * CHUNK_CELLS * step);
    chunks.push({cx, cz, mesh, lod, center, geometries: [null, null, null, geometry]});
  }

  // Escolhe o LOD de cada bloco pela distância horizontal até a câmera.
  // Geometrias são criadas sob demanda e ficam em cache.
  let builtThisCall = 0;
  function update(cameraPosition, maxBuilds = 6) {
    builtThisCall = 0;
    for (const chunk of chunks) {
      const dx = Math.max(0, Math.abs(cameraPosition.x - chunk.center.x) - CHUNK_CELLS * step / 2);
      const dz = Math.max(0, Math.abs(cameraPosition.z - chunk.center.z) - CHUNK_CELLS * step / 2);
      const d = Math.hypot(dx, dz);
      let lod = LOD_DISTANCES.findIndex(limit => d < limit); if (lod < 0) lod = LOD_STEPS.length - 1;
      if (lod === chunk.lod) continue;
      if (!chunk.geometries[lod]) { if (builtThisCall >= maxBuilds && lod > 0) continue; chunk.geometries[lod] = buildGeometry(chunk.cx, chunk.cz, lod); builtThisCall++; }
      chunk.mesh.geometry = chunk.geometries[lod]; chunk.lod = lod;
    }
  }
  return {group, update, chunks};
}

function clampInt(v, a, b) { return v < a ? a : v > b ? b : v; }

// Material de terreno: MeshStandardMaterial com camadas no shader.
export function createTerrainMaterial(textureBase) {
  const loader = new THREE.TextureLoader();
  const load = (file, srgb = true) => {
    const texture = loader.load(new URL(file, textureBase).href);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 8;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const uniforms = {
    tGrass: {value: load('grass_albedo.jpg')}, tDirt: {value: load('dirt_albedo.jpg')},
    tRock: {value: load('rock_albedo.jpg')}, tSand: {value: load('sand_albedo.jpg')},
    tDetailN: {value: load('detail_normal.jpg', false)}, tMacro: {value: load('macro_noise.png', false)},
    uNormalStrength: {value: .6}, uAlbedoGain: {value: 1.3}
  };
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .95, metalness: 0});
  material.name = 'terreno em camadas';
  material.userData.terrainUniforms = uniforms;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSurface;\nvarying vec3 vSurface;\nvarying vec3 vTerrainWorld;\nvarying vec3 vTerrainUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface = aSurface;\nvTerrainWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTerrainUp = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tGrass, tDirt, tRock, tSand, tDetailN, tMacro;
uniform float uNormalStrength, uAlbedoGain;
varying vec3 vSurface; varying vec3 vTerrainWorld; varying vec3 vTerrainUp;
// Duas escalas da mesma textura, misturadas por ruído macro, escondem a repetição.
vec3 layer(sampler2D t, vec2 p, float a, float b, float m){ return mix(texture2D(t, p / a).rgb, texture2D(t, p / b + vec2(.31, .67)).rgb, .35 + .3 * m); }`)
      .replace('#include <map_fragment>', `
vec2 wuv = vTerrainWorld.xz;
vec3 macro = texture2D(tMacro, wuv / 1100.0).rgb;
vec3 macroB = texture2D(tMacro, wuv / 210.0 + vec2(.37, .11)).rgb;
vec3 grass = layer(tGrass, wuv, 6.0, 21.0, macroB.r);
grass *= mix(vec3(.84, .94, .80), vec3(1.14, 1.04, .78), smoothstep(.25, .8, macro.b));
grass = mix(vec3(dot(grass, vec3(.2126, .7152, .0722))), grass, .78);
vec3 dirt = layer(tDirt, wuv, 5.0, 17.0, macroB.g);
vec3 sand = layer(tSand, wuv, 4.0, 15.0, macroB.b);
// Rocha com projeção pelas laterais nas encostas, para não esticar a textura.
vec3 up = normalize(vTerrainUp);
vec3 rockTop = texture2D(tRock, wuv / 11.0).rgb;
vec3 rockX = texture2D(tRock, vTerrainWorld.zy / 11.0).rgb;
vec3 rockZ = texture2D(tRock, vTerrainWorld.xy / 11.0).rgb;
vec3 tw = pow(abs(up), vec3(4.0)); tw /= (tw.x + tw.y + tw.z);
vec3 rock = rockX * tw.x + rockTop * tw.y + rockZ * tw.z;
float slope = 1.0 - clamp(up.y, 0.0, 1.0);
float rockW = clamp(smoothstep(.22, .36, slope + (macro.r - .5) * .1) + smoothstep(175.0, 240.0, vTerrainWorld.y) * .7, 0.0, 1.0);
float dirtW = clamp(max(vSurface.g, smoothstep(.66, .8, macroB.g) * .6) + smoothstep(.14, .22, slope) * .5, 0.0, 1.0);
float sandW = clamp(vSurface.r, 0.0, 1.0);
vec3 terrainCol = mix(grass, dirt, dirtW);
terrainCol = mix(terrainCol, sand, sandW);
terrainCol = mix(terrainCol, rock, rockW);
terrainCol *= mix(1.0, .62, vSurface.b);
diffuseColor.rgb *= terrainCol * uAlbedoGain;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec3 dn = texture2D(tDetailN, wuv / 4.0).xyz * 2.0 - 1.0;
  vec3 dn2 = texture2D(tDetailN, wuv / 15.0 + vec2(.5)).xyz * 2.0 - 1.0;
  vec2 pert = (dn.xy * .55 + dn2.xy * .45) * uNormalStrength;
  normal = normalize(normal + (viewMatrix * vec4(pert.x, 0.0, pert.y, 0.0)).xyz);
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .55, vSurface.b * .8);');
  };
  material.customProgramCacheKey = () => 'arena-terrain-v1';
  return material;
}
