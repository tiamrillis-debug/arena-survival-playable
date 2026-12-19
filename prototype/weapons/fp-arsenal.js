import * as THREE from 'three';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';

// Arsenal em primeira pessoa: os braços do Blender (maos_fp.glb, com
// esqueleto) seguram QUALQUER arma do inventário.
//
// Cada arma é posta no "quadro da carabina" (o mesmo do arquivo do Blender):
// metros, +Y para cima, cano para -Z e origem no topo do punho, onde a mão
// direita fecha. A mão direita fica sempre no mesmo lugar; a esquerda anda
// até o guarda-mão de cada arma. A mira (visada) põe o ponto de mira de cada
// arma exatamente no centro da tela.
//
// Ajustes por arma: assets/viewmodel/armas.json (explicado em
// docs/ARMAS_PRIMEIRA_PESSOA.md).

import {createActionPlayer, weighPose} from './fp-actions.js';

const deg = THREE.MathUtils.degToRad;
const v3 = (a, fallback = [0, 0, 0]) => new THREE.Vector3().fromArray(Array.isArray(a) && a.length === 3 ? a : fallback);
const findClips = (clips, name) => clips.filter(c => c.name === name || c.name.endsWith('|' + name));

export async function loadArsenalConfig(url) {
  const response = await fetch(url, {cache: 'no-cache'});
  if (!response.ok) throw new Error('armas.json: HTTP ' + response.status);
  return response.json();
}

// Caixa das malhas visíveis de `root`, no espaço de `space` (malhas com
// esqueleto entram na pose atual).
function visibleBox(root, space) {
  root.updateMatrixWorld(true);
  const inv = space.matrixWorld.clone().invert(), box = new THREE.Box3(), part = new THREE.Box3();
  root.traverse(o => {
    if (!o.isMesh || !isShown(o)) return;
    if (o.isSkinnedMesh) { o.skeleton.update(); o.computeBoundingBox(); part.copy(o.boundingBox); }
    else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); part.copy(o.geometry.boundingBox); }
    part.applyMatrix4(o.matrixWorld).applyMatrix4(inv);
    box.union(part);
  });
  return box;
}
function dropBoneTriangles(mesh, names) {
  const drop = new Set(mesh.skeleton.bones.map((b, i) => names.includes(b.name) ? i : -1).filter(i => i >= 0));
  if (!drop.size) return;
  const g = mesh.geometry.clone(), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, get = ['getX', 'getY', 'getZ', 'getW'];
  const bad = new Uint8Array(g.attributes.position.count);
  for (let i = 0; i < bad.length; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = sw[get[k]](i); if (w > bw) { bw = w; best = si[get[k]](i); } }
    bad[i] = drop.has(best) ? 1 : 0;
  }
  const src = g.index ? g.index.array : Array.from({length: bad.length}, (_, i) => i), keep = [];
  for (let t = 0; t + 2 < src.length; t += 3) if (!bad[src[t]] && !bad[src[t + 1]] && !bad[src[t + 2]]) keep.push(src[t], src[t + 1], src[t + 2]);
  // A caixa de malha com esqueleto percorre todos os vértices: os descartados copiam um vértice que ficou.
  const ref = keep.length ? keep[0] : 0, pos = g.attributes.position;
  for (let i = 0; i < bad.length; i++) if (bad[i]) {
    pos.setXYZ(i, pos.getX(ref), pos.getY(ref), pos.getZ(ref));
    si.setXYZW(i, si.getX(ref), si.getY(ref), si.getZ(ref), si.getW(ref));
    sw.setXYZW(i, sw.getX(ref), sw.getY(ref), sw.getZ(ref), sw.getW(ref));
  }
  g.setIndex(keep); g.clearGroups(); g.boundingBox = null; g.boundingSphere = null;
  mesh.geometry = g;
}
// Topo da malha (y máximo) em fatias finas de z, perto do plano central (|x| < halfWidth).
export function sightSlices(object, zs, halfWidth) {
  object.updateMatrixWorld(true);
  const tops = zs.map(() => -Infinity), v = new THREE.Vector3();
  object.traverse(o => {
    if (!o.isMesh || !isShown(o)) return;
    if (o.isSkinnedMesh) o.skeleton.update();
    const pos = o.geometry.attributes.position, used = o.geometry.index ? new Uint8Array(pos.count) : null;
    if (used) for (const i of o.geometry.index.array) used[i] = 1;
    for (let i = 0; i < pos.count; i++) {
      if (used && !used[i]) continue;
      if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(pos, i);
      v.applyMatrix4(o.matrixWorld);
      if (Math.abs(v.x) > halfWidth) continue;
      zs.forEach((z, k) => { if (z !== null && Math.abs(v.z - z) < .006 && v.y > tops[k]) tops[k] = v.y; });
    }
  });
  return tops.map(t => Number.isFinite(t) ? t : null);
}
function isShown(o) { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; }

// Põe o modelo importado no quadro da carabina. Devolve {object, info}.
// Quadro "F" (usado nos números do armas.json): girado e escalado, com o
// centro da caixa em x = 0, o topo da caixa em y = 0 e a ponta do cano em z = 0.
export function normalizeWeapon(template, cfg, animations = []) {
  const model = cloneSkinned(template);
  // Pose de uma animação embutida (algumas armas vêm do jogo de origem com o esqueleto em pose de repouso torta).
  if (cfg.pose && animations.length) {
    const clip = findClips(animations, cfg.pose.clip)[0];
    if (clip) { const m = new THREE.AnimationMixer(model); m.clipAction(clip).play(); m.setTime(cfg.pose.time || 0); model.updateMatrixWorld(true); }
  }
  const hide = (cfg.hide || []).map(s => new RegExp(s, 'i'));
  const keep = (cfg.keep || []).map(s => new RegExp(s, 'i'));
  let meshIndex = 0;
  model.traverse(o => {
    if (!o.isMesh) return;
    const index = meshIndex++;
    o.userData.fpIndex = index;
    const name = o.name || '';
    if ((keep.length && !keep.some(r => r.test(name)) && !(cfg.keepIndex || []).includes(index)) || hide.some(r => r.test(name)) || (cfg.hideIndex || []).includes(index)) o.visible = false;
  });
  // Peças soltas presas a ossos (ex.: carregador reserva longe da arma): os triângulos saem.
  if (cfg.dropBones?.length) model.traverse(o => { if (o.isSkinnedMesh && o.visible) dropBoneTriangles(o, cfg.dropBones); });
  const inner = new THREE.Group(); inner.name = 'arma normalizada'; inner.add(model);
  const outer = new THREE.Group(); outer.name = 'arma: ' + (cfg.label || cfg.id || ''); outer.add(inner);
  if (Array.isArray(cfg.rotation)) inner.rotation.set(...cfg.rotation.map(deg), 'XYZ');
  let box = visibleBox(inner, outer);
  const size = box.getSize(new THREE.Vector3());
  const scale = (Number(cfg.length) || 1) / Math.max(cfg.fitMax ? Math.max(size.x, size.y, size.z) : size.z, 1e-6);
  inner.scale.setScalar(scale);
  box = visibleBox(inner, outer);
  const center = box.getCenter(new THREE.Vector3());
  inner.position.set(-center.x, -box.max.y, -box.min.z);
  box = visibleBox(inner, outer); // agora no quadro F
  const grip = v3(cfg.grip, [0, -.06, .45]);
  outer.position.copy(grip).negate();
  return {object: outer, box, grip, model};
}

// O three.js r160 não lê mais KHR_materials_pbrSpecularGlossiness (a M4 usa): sem isto ela fica branca.
class SpecularGlossinessPlugin {
  constructor(parser) { this.parser = parser; this.name = 'KHR_materials_pbrSpecularGlossiness'; }
  extendMaterialParams(index, params) {
    const ext = this.parser.json.materials[index]?.extensions?.[this.name];
    if (!ext) return Promise.resolve();
    const d = Array.isArray(ext.diffuseFactor) ? ext.diffuseFactor : [1, 1, 1, 1];
    params.color = new THREE.Color().setRGB(d[0], d[1], d[2], THREE.LinearSRGBColorSpace);
    params.opacity = d[3];
    params.metalness = .15;
    params.roughness = 1 - .6 * (Number.isFinite(ext.glossinessFactor) ? ext.glossinessFactor : 1);
    return ext.diffuseTexture ? this.parser.assignTexture(params, 'map', ext.diffuseTexture, THREE.SRGBColorSpace) : Promise.resolve();
  }
}


// ---------------------------------------------------------------------------
// Miras (óticas) 3D, com modelos e retículos próprios.
// - Lunetas (aumento > 1): corpo 3D na arma; a lente da ocular mostra o mundo
//   de novo, renderizado por uma câmera estreita (o aumento), com o retículo
//   desenhado na própria lente. Olho desalinhado escurece a borda (sombra da ocular).
// - Miras reflexas 1× (holográfica e red dot): vidro quase transparente com o
//   retículo aceso; o mundo em volta não muda.
// Medidas em metros; eixo em z; ponto de origem no eixo, na ponta de trás (lado do olho).
const SCOPE_DEFAULTS = {length: .3, tube: .0135, ocular: .0235, objective: .0265, lens: .0185, ringHeight: .03, eyeRelief: .085, reticle: 'duplex'};
// Retículos (número usado no shader).
export const RETICLES = {duplex: 0, german1: 1, mildot: 2, chevron: 3, crossdot: 4, dot: 5, holo: 6};

const RETICLE_GLSL = `
float rLine(float d, float w) { float a = fwidth(d) * 1.2; return 1. - smoothstep(w - a, w + a, abs(d)); }
float rBox(vec2 p, vec2 lo, vec2 hi) { vec2 a = fwidth(p) * 1.2; vec2 s = smoothstep(lo - a, lo + a, p) * (1. - smoothstep(hi - a, hi + a, p)); return s.x * s.y; }
float rDisc(vec2 p, float r) { float d = length(p); float a = fwidth(d) * 1.2; return 1. - smoothstep(r - a, r + a, d); }
// x = tinta preta, y = luz vermelha (retículo iluminado).
vec2 reticle(vec2 p, float t) {
  float ink = 0., glow = 0.;
  if (t < .5) { // duplex: cruz fina e três barras grossas, com marcas de queda
    ink = max(ink, rLine(p.x, .0045) * step(abs(p.y), .93));
    ink = max(ink, rLine(p.y, .0045) * step(abs(p.x), .93));
    ink = max(ink, rBox(p, vec2(-1., -.022), vec2(-.42, .022)));
    ink = max(ink, rBox(p, vec2(.42, -.022), vec2(1., .022)));
    ink = max(ink, rBox(p, vec2(-.03, -1.), vec2(.03, -.42)));
    for (int i = 1; i <= 3; i++) { float y = -.09 * float(i); ink = max(ink, rBox(p, vec2(-.035 + .01 * float(i), y - .004), vec2(.035 - .01 * float(i), y + .004))); }
  } else if (t < 1.5) { // tipo alemão nº 1: barras dos lados e poste de baixo que afina até a ponta no centro
    ink = max(ink, rBox(p, vec2(-1., -.014), vec2(-.075, .014)));
    ink = max(ink, rBox(p, vec2(.075, -.014), vec2(1., .014)));
    float w = mix(.0025, .014, clamp(-p.y / .16, 0., 1.));
    ink = max(ink, rLine(p.x, w) * step(p.y, 0.) * step(-1., p.y));
  } else if (t < 2.5) { // mil-dot: cruz fina com pontos e barras grossas na borda
    ink = max(ink, rLine(p.x, .003) * step(abs(p.y), .62));
    ink = max(ink, rLine(p.y, .003) * step(abs(p.x), .62));
    for (int i = -5; i <= 5; i++) { if (i == 0) continue; float k = .11 * float(i); ink = max(ink, rDisc(p - vec2(k, 0.), .011)); ink = max(ink, rDisc(p - vec2(0., k), .011)); }
    ink = max(ink, rBox(p, vec2(-1., -.018), vec2(-.62, .018)) + rBox(p, vec2(.62, -.018), vec2(1., .018)) + rBox(p, vec2(-.022, -1.), vec2(.022, -.62)) + rBox(p, vec2(-.022, .62), vec2(.022, 1.)));
  } else if (t < 3.5) { // divisa (chevron) acesa, com marcas de queda e barras na borda
    float d = abs(abs(p.x) + p.y) * .7071;
    glow = max(glow, rLine(d, .006) * step(-.075, p.y) * step(p.y, .002));
    for (int i = 1; i <= 3; i++) { float y = -.09 - .1 * float(i); float hw = .07 - .015 * float(i); ink = max(ink, rBox(p, vec2(-hw, y - .004), vec2(hw, y + .004))); }
    ink = max(ink, rLine(p.x, .003) * step(p.y, -.12) * step(-.5, p.y));
    ink = max(ink, rBox(p, vec2(-1., -.012), vec2(-.55, .012)) + rBox(p, vec2(.55, -.012), vec2(1., .012)));
  } else if (t < 4.5) { // cruz fina com ponto aceso no centro e marcas de queda
    ink = max(ink, rLine(p.x, .0035) * step(abs(p.y), .93) * step(.035, abs(p.y)));
    ink = max(ink, rLine(p.y, .0035) * step(abs(p.x), .93) * step(.035, abs(p.x)));
    ink = max(ink, rBox(p, vec2(-1., -.02), vec2(-.5, .02)) + rBox(p, vec2(.5, -.02), vec2(1., .02)) + rBox(p, vec2(-.025, -1.), vec2(.025, -.5)));
    for (int i = 1; i <= 4; i++) { float y = -.08 * float(i); ink = max(ink, rBox(p, vec2(-.03, y - .003), vec2(.03, y + .003))); }
    glow = max(glow, rDisc(p, .016));
  } else if (t < 5.5) { // ponto vermelho
    glow = max(glow, rDisc(p, .045));
  } else { // holográfica: anel com ponto no centro e marcas no anel
    glow = max(glow, rLine(length(p) - .5, .018));
    glow = max(glow, rDisc(p, .04));
    glow = max(glow, rBox(p, vec2(-.014, -.62), vec2(.014, -.44)) + rBox(p, vec2(-.014, .44), vec2(.014, .62)) + rBox(p, vec2(-.62, -.014), vec2(-.44, .014)) + rBox(p, vec2(.44, -.014), vec2(.62, .014)));
  }
  return vec2(clamp(ink, 0., 1.), clamp(glow, 0., 1.));
}`;

function lathe(points, segments = 40) {
  // points: [raio, distância à frente da ocular]
  const g = new THREE.LatheGeometry(points.map(([r, d]) => new THREE.Vector2(r, d)), segments);
  g.rotateX(-Math.PI / 2); // eixo Y do torno vira -Z (para a frente)
  return g;
}

function scopeLensMaterial(rt, reticleId) {
  const uniforms = {uOffset: {value: new THREE.Vector2()}, uActive: {value: 0}, uDay: {value: 1}, uReticle: {value: RETICLES[reticleId] ?? 0}};
  const m = new THREE.MeshBasicMaterial({map: rt.texture, color: 0xffffff});
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform vec2 uOffset; uniform float uActive; uniform float uDay; uniform float uReticle;
${RETICLE_GLSL}
void main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec2 p = vMapUv * 2. - 1.;
  float r = length(p);
  vec2 ret = reticle(p, uReticle);
  vec3 world = diffuseColor.rgb;
  // Vidro: leve tom frio e queda de luz para a borda.
  world *= vec3(.94, .98, 1.) * (1. - .35 * smoothstep(.55, 1., r));
  // Retículo iluminado: mais forte à noite, discreto de dia.
  vec3 lit = vec3(1., .07, .04) * mix(1.6, .55, uDay);
  vec3 col = mix(world, vec3(.015), ret.x * .95);
  col = mix(col, lit, ret.y * .9);
  // Ponto central fraco à noite nos retículos pretos.
  if (uReticle < 2.5) col += vec3(.9, .08, .05) * (1. - smoothstep(.006, .014, r)) * (1. - uDay) * .6;
  // Sombra da ocular: o círculo claro acompanha o olho.
  float eye = length(p + uOffset * .9);
  col *= 1. - smoothstep(.78, 1.02, eye);
  // Fora da mira: só o vidro escuro com reflexo.
  vec3 glass = vec3(.012, .016, .02) + vec3(.09, .11, .13) * pow(max(0., 1. - length(p - vec2(-.35, .4)) * 1.6), 2.);
  diffuseColor.rgb = mix(glass, col, uActive);
}`);
  };
  m.userData.scopeUniforms = uniforms;
  return m;
}

// Vidro da mira reflexa: transparente, com o retículo aceso (aspect = largura/altura da janela).
function reflexGlassMaterial(reticleId, aspect = 1) {
  return new THREE.ShaderMaterial({
    uniforms: {uReticle: {value: RETICLES[reticleId] ?? 5}, uAspect: {value: aspect}},
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uReticle; uniform float uAspect; varying vec2 vUv;
${RETICLE_GLSL}
void main() {
  vec2 p = (vUv * 2. - 1.) * vec2(uAspect, 1.);
  vec2 ret = reticle(p, uReticle);
  vec3 tint = vec3(.35, .55, .6);
  float a = .1 + .9 * ret.y;
  gl_FragColor = vec4(mix(tint, vec3(1., .1, .06) * 2.2, ret.y), a);
}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide});
}

function opticMaterials() {
  return {
    metal: new THREE.MeshStandardMaterial({color: 0x181a1b, metalness: .55, roughness: .42, side: THREE.DoubleSide}),
    rubber: new THREE.MeshStandardMaterial({color: 0x0c0d0d, metalness: 0, roughness: .85, side: THREE.DoubleSide}),
    edge: new THREE.MeshStandardMaterial({color: 0x2a2c2c, metalness: .7, roughness: .3}),
    glass: new THREE.MeshStandardMaterial({color: 0x0a1418, metalness: .9, roughness: .08})};
}
const finish = group => group.traverse(m => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = m.receiveShadow = false; } });

// Luneta (aumento). spec: medidas de SCOPE_DEFAULTS + body (false = só a lente, para lunetas que já vêm no modelo) + prism (corpo de prisma).
export function buildScope(spec, rt) {
  const o = {...SCOPE_DEFAULTS, ...(spec || {})};
  const L = o.length, T = o.tube, M = opticMaterials();
  const group = new THREE.Group(); group.name = 'luneta';
  if (o.body !== false) {
    // Corpo: ocular, tubo e objetiva num torno só (perfil de fora e a volta para dentro nas pontas).
    const bell = Math.min(.05, L * .2);
    group.add(new THREE.Mesh(lathe([
      [o.lens + .001, .004], [o.ocular - .002, 0], [o.ocular, .004], [o.ocular, bell * .6], [o.ocular - .002, bell * .7], [o.ocular - .002, bell],
      [T + .002, bell + .03], [T, bell + .04], [T, L - .085], [T + .001, L - .075], [o.objective, L - .03], [o.objective, L - .004], [o.objective - .003, L], [o.objective - .006, L - .003]]), M.metal));
    // Anel de borracha da ocular (o que o olho vê em volta da lente).
    group.add(new THREE.Mesh(lathe([[o.lens + .0005, .0045], [o.ocular + .0012, -.003], [o.ocular + .0016, .002], [o.ocular + .0008, Math.min(.03, bell * .6)]]), M.rubber));
    const mid = -(L * .47);
    if (o.prism) {
      // Corpo de prisma (mira compacta): caixa em volta do tubo, com trilho em cima.
      const box = new THREE.Mesh(new THREE.BoxGeometry(T * 2.6, T * 2.8, L * .55), M.metal); box.position.set(0, -T * .25, mid); group.add(box);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(T * 1.3, .005, L * .45), M.edge); rail.position.set(0, T * 1.2, mid); group.add(rail);
    } else {
      // Torres de elevação (em cima) e de deriva (à direita).
      const saddle = new THREE.Mesh(new THREE.CylinderGeometry(T + .004, T + .004, Math.min(.05, L * .3), 28), M.metal); saddle.rotation.x = Math.PI / 2; saddle.position.z = mid; group.add(saddle);
      const tr = o.turret ?? .0105, turret = new THREE.CylinderGeometry(tr, tr, .02, 24);
      const up = new THREE.Mesh(turret, M.edge); up.position.set(0, T + .012, mid); group.add(up);
      const side = new THREE.Mesh(turret, M.edge); side.rotation.z = Math.PI / 2; side.position.set(T + .012, 0, mid); group.add(side);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(tr + .0007, tr + .0007, .004, 24), M.metal); capTop.position.set(0, T + .023, mid); group.add(capTop);
    }
    // Anéis e base de montagem até a arma.
    for (const z of L > .16 ? [-Math.min(.075, L * .3), -(L - .1)] : [-L * .5]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(T + .0015, .0035, 8, 28), M.metal); ring.position.z = z; group.add(ring);
      const base = new THREE.Mesh(new THREE.BoxGeometry(.018, o.ringHeight, .016), M.metal); base.position.set(0, -T - o.ringHeight / 2 + .004, z); group.add(base);
    }
    // Lente da objetiva (frente): vidro escuro com reflexo.
    const front = new THREE.Mesh(new THREE.CircleGeometry(o.objective - .004, 32), M.glass);
    front.rotation.y = Math.PI; front.position.z = -(L - .006); group.add(front);
  } else {
    // Só a lente, na ponta da luneta do próprio modelo, com um lábio fino em volta.
    const lipW = Math.min(.0014, o.lens * .12), lip = new THREE.Mesh(new THREE.TorusGeometry(o.lens + lipW * .6, lipW, 8, 40), M.rubber); lip.position.z = .0012; group.add(lip);
  }
  // Lente da ocular: o mundo aumentado. Um pouco maior que a abertura: a borda fica escondida atrás do lábio (sem fresta).
  const lensMat = scopeLensMaterial(rt, o.reticle);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(o.lens + (o.body === false ? .0008 : .0025), 48), lensMat);
  lens.position.z = o.body === false ? .0006 : -.0045; lens.renderOrder = 1; group.add(lens);
  finish(group);
  return {group, lens, uniforms: lensMat.userData.scopeUniforms, options: o, axisHeight: T + o.ringHeight - .006, length: L};
}

// Mira reflexa 1×. kind 'holo': caixa com janela retangular; 'reddot': tubo curto.
export function buildReflex(spec) {
  const M = opticMaterials(), group = new THREE.Group(); group.name = 'mira reflexa';
  let glass, axisHeight, length;
  if (spec.kind === 'holo') {
    // Holográfica: base comprida, bloco de trás (bateria e botões), janela com capô.
    const W = .036, H = .026, L = .09; axisHeight = .024; length = L;
    const base = new THREE.Mesh(new THREE.BoxGeometry(W, .007, L), M.metal); base.position.set(0, -axisHeight + .0035, -L / 2); group.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(W * .8, .005, .03), M.metal); back.position.set(0, -axisHeight + .0095, -.016);
    const battery = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, W, 20), M.edge); battery.rotation.z = Math.PI / 2; battery.position.set(0, -axisHeight + .004, -.075); group.add(battery); group.add(back);
    for (const x of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.004, H + .006, .05), M.metal); post.position.set(x * (W / 2 - .002), -axisHeight + .007 + (H + .006) / 2, -.06); group.add(post); }
    const hood = new THREE.Mesh(new THREE.BoxGeometry(W, .004, .05), M.metal); hood.position.set(0, -axisHeight + .007 + H + .006, -.06); group.add(hood);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(.006, .006, .012), M.edge); knob.position.set(W / 2 + .002, -axisHeight + .009, -.02); group.add(knob);
    glass = new THREE.Mesh(new THREE.PlaneGeometry(W - .008, H), reflexGlassMaterial(spec.reticle || 'holo', (W - .008) / H));
    glass.position.set(0, -axisHeight + .007 + H / 2 + .003, -.07);
  } else {
    // Red dot de tubo: corpo curto com tampa da bateria ao lado e base.
    const R = .017, L = .06; axisHeight = .032; length = L;
    group.add(new THREE.Mesh(lathe([[R - .003, 0], [R, .002], [R, L - .002], [R - .003, L]]), M.metal));
    const base = new THREE.Mesh(new THREE.BoxGeometry(.022, axisHeight - R + .004, .04), M.metal); base.position.set(0, -R - (axisHeight - R) / 2 + .002, -L / 2); group.add(base);
    const bat = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .012, 20), M.edge); bat.rotation.z = Math.PI / 2; bat.position.set(R + .005, 0, -L / 2); group.add(bat);
    const adj = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .008, 20), M.edge); adj.position.set(0, R + .004, -L / 2); group.add(adj);
    const front = new THREE.Mesh(new THREE.CircleGeometry(R - .003, 32), new THREE.MeshStandardMaterial({color: 0x3a5d68, metalness: .9, roughness: .05, transparent: true, opacity: .35, depthWrite: false}));
    front.rotation.y = Math.PI; front.position.z = -L + .001; front.renderOrder = 3; group.add(front);
    glass = new THREE.Mesh(new THREE.CircleGeometry(R - .003, 32), reflexGlassMaterial(spec.reticle || 'dot', 1));
    glass.position.z = -.004;
  }
  glass.renderOrder = 4; group.add(glass);
  finish(group);
  // Ponto de mira: o centro do vidro (o retículo fica "no infinito").
  return {group, glass, axisHeight, length, sightZ: glass.position.z, sightY: glass.position.y, eyeRelief: Number(spec.eyeRelief) || .15};
}

export async function createArsenal({config, loader, baseUrl, resolveModel}) {
  if (!loader.userData?.specGloss) { loader.register(parser => new SpecularGlossinessPlugin(parser)); loader.userData = {...loader.userData, specGloss: true}; }
  const load = url => loader.loadAsync(url);
  const handsGltf = await load(new URL(config.hands || 'maos_fp.glb', baseUrl).href);
  // Recargas, ferrolho, bomba... (weapons/fp-actions.js). Sem o arquivo, fica a recarga procedural antiga.
  let actionLibrary = {};
  try {
    const response = await fetch(new URL(config.actions || 'acoes.json', baseUrl).href, {cache: 'no-cache'});
    if (response.ok) actionLibrary = (await response.json()).acoes || {};
  } catch (error) { console.warn('[arsenal] acoes.json não carregou', error); }
  const actionPlayer = createActionPlayer(actionLibrary);

  const scene = new THREE.Scene(); scene.name = 'arsenal (primeira pessoa)';
  const camera = new THREE.PerspectiveCamera(Number.isFinite(config.fov) ? config.fov : 58, innerWidth / innerHeight, .01, 6);
  scene.add(camera);
  const hemi = new THREE.HemisphereLight(0xc4d6e4, 0x4d4a39, .7); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffeed6, 2.2); key.position.set(.4, 1, .3); scene.add(key); scene.add(key.target);

  const root = new THREE.Group(); root.name = 'mãos e arma'; camera.add(root);
  const rig = handsGltf.scene; root.add(rig);
  const armL = rig.getObjectByName('Arm_L_Rig'), armR = rig.getObjectByName('Arm_R_Rig');
  const armLHome = {p: armL?.position.clone(), q: armL?.quaternion.clone()};
  const armRHome = {p: armR?.position.clone(), q: armR?.quaternion.clone()};
  rig.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; } });

  // Ossos dos dedos na pose de repouso (antes do clipe de pegada): a pegada por arma curva a partir daqui.
  const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
  const fingerBones = {L: [], R: []};
  for (const [side, arm] of [['L', armL], ['R', armR]]) arm?.traverse(o => {
    const m = /^(thumb|index|middle|ring|pinky)_([123])(_\d+)?$/.exec(o.name);
    if (m) fingerBones[side].push({bone: o, finger: FINGERS.indexOf(m[1]), joint: +m[2], rest: o.quaternion.clone(), axis: new THREE.Vector3(1, 0, 0), angle: 0});
  });
  const mixer = new THREE.AnimationMixer(rig);
  for (const name of config.basePose || ['Grip_R', 'Grip_L']) for (const clip of findClips(handsGltf.animations, name)) mixer.clipAction(clip).play();
  mixer.update(0);
  // Eixo de fechar de cada junta: a palma de cada mão sai da própria pose do clipe (lado para onde os dedos já dobram);
  // o eixo é perpendicular ao osso e à palma. A pegada por arma soma graus a cada junta.
  rig.updateMatrixWorld(true);
  for (const [side, list] of Object.entries(fingerBones)) {
    const n = new THREE.Vector3(), w = p => p.getWorldPosition(new THREE.Vector3());
    for (let f = 1; f < 5; f++) {
      const c = list.filter(b => b.finger === f).sort((a, b) => a.joint - b.joint); if (c.length < 3) continue;
      const p1 = w(c[0].bone), p2 = w(c[1].bone), p3 = w(c[2].bone), d = p2.clone().sub(p1).normalize();
      const off = p3.clone().sub(p2.clone().add(d.clone().multiplyScalar(p3.distanceTo(p2))));
      n.add(off.addScaledVector(d, -off.dot(d)));
    }
    n.normalize();
    for (const f of list) {
      f.base = f.bone.quaternion.clone();
      const child = f.bone.children.find(c => c.isBone);
      const d = child ? w(child).sub(w(f.bone)).normalize() : new THREE.Vector3(0, 1, 0).applyQuaternion(f.bone.getWorldQuaternion(new THREE.Quaternion()));
      const axisW = d.clone().cross(n).normalize();
      f.axis.copy(axisW.applyQuaternion(f.bone.getWorldQuaternion(new THREE.Quaternion()).invert())).normalize();
    }
  }
  const qCurl = new THREE.Quaternion();
  // curl: graus a mais em cada junta [polegar, indicador, médio, anelar, mínimo]; 0 = pose do clipe, negativo abre.
  function applyCurl(side, curl, reset = false) {
    if (!curl) return;
    for (const f of fingerBones[side]) {
      if (reset) f.bone.quaternion.copy(f.base);
      const k = Number(curl[f.finger]); if (!Number.isFinite(k) || !k) continue;
      f.bone.quaternion.multiply(qCurl.setFromAxisAngle(f.axis, deg(k) * (f.finger === 0 && f.joint === 1 ? .4 : 1)));
    }
  }

  // Ajuste automático da pegada (ferramenta): fecha cada dedo até ele encostar na arma e devolve as curvas
  // [polegar, indicador, médio, anelar, mínimo] de cada mão, para gravar em armas.json (pegada.L / pegada.R).
  const fitRay = new THREE.Raycaster(), fitA = new THREE.Vector3(), fitB = new THREE.Vector3(), fitD = new THREE.Vector3();
  function fitGrip({step = 4, max = 70, open = -30, slack = 4, profile = null} = {}) {
    if (!current) return null;
    const meshes = []; current.object.traverse(o => { if (o.isMesh && isShown(o)) meshes.push(o); });
    const out = {};
    for (const side of ['L', 'R']) {
      const arm = side === 'L' ? armL : armR; if (!arm?.visible) continue;
      const curl = [0, 0, 0, 0, 0];
      for (let f = 0; f < 5; f++) {
        const chain = fingerBones[side].filter(b => b.finger === f).sort((a, b) => a.joint - b.joint);
        const touches = k => {
          curl[f] = k; applyCurl(side, curl, true); root.updateMatrixWorld(true);
          const pts = chain.map(c => c.bone.getWorldPosition(new THREE.Vector3()));
          const last = pts[pts.length - 1], prev = pts[pts.length - 2];
          pts.push(last.clone().add(fitD.subVectors(last, prev).multiplyScalar(.9)));
          for (let i = 0; i + 1 < pts.length; i++) {
            fitA.copy(pts[i]); fitD.subVectors(pts[i + 1], pts[i]); const len = fitD.length(); if (len < 1e-5) continue;
            fitRay.set(fitA, fitD.normalize()); fitRay.far = len + .004;
            if (fitRay.intersectObjects(meshes, false).length) return true;
          }
          return false;
        };
        let found = null;
        if (profile) for (let k = open; k <= max + 1e-6; k += step) (profile[side + f] ||= []).push(touches(k) ? 1 : 0);
        if (touches(0)) { for (let k = -step; k >= open - 1e-6; k -= step) if (!touches(k)) { found = k; break; } found ??= open; }
        else for (let k = step; k <= max + 1e-6; k += step) if (touches(k)) { found = Math.max(0, k - slack); break; }
        curl[f] = found ?? 0;
      }
      applyCurl(side, curl, true);
      out[side] = curl.map(v => Math.round(v));
    }
    return out;
  }

  // ----- Braços: manga mais grossa e mais curta (antebraço), cotovelo e braço até o ombro -----
  const armCfg = config.arm || {};
  const ARM = {fore: armCfg.fore ?? .52, upper: armCfg.upper ?? .16, wrist: armCfg.wrist ?? 1.2, elbow: armCfg.elbow ?? 1.6,
    shoulder: {L: v3(armCfg.shoulderL, [-.24, -.34, .1]), R: v3(armCfg.shoulderR, [.22, -.32, .1])}};
  const armInfo = {};
  for (const [side, arm] of [['L', armL], ['R', armR]]) {
    if (!arm) continue;
    let sleeve = null, radius = .06;
    arm.traverse(o => {
      if (!o.isMesh || !/^Sleeve_[LR](_Hem)?(_\d+)?$/.test(o.name)) return;
      const hem = /_Hem/.test(o.name), g = o.geometry = o.geometry.clone(), pos = g.attributes.position;
      g.computeBoundingBox(); const bb = g.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, y0 = bb.min.y, y1 = bb.max.y;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i), t = hem ? 0 : (y - y0) / Math.max(1e-6, y1 - y0), f = ARM.wrist + (ARM.elbow - ARM.wrist) * t;
        pos.setXYZ(i, cx + (pos.getX(i) - cx) * f, hem ? y : y0 + t * (ARM.fore - y0), cz + (pos.getZ(i) - cz) * f);
      }
      pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
      if (!hem) { sleeve = o; radius = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2 * ARM.elbow * .97; }
    });
    if (!sleeve) continue;
    const upperGeo = new THREE.CylinderGeometry(radius * 1.12, radius, 1, 16, 1, true).translate(0, .5, 0);
    const upper = new THREE.Mesh(upperGeo, sleeve.material), ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), sleeve.material);
    for (const o of [upper, ball]) { o.frustumCulled = false; o.visible = false; o.name = 'braço ' + side; scene.add(o); }
    armInfo[side] = {arm, sleeve, upper, ball};
  }
  const bE = new THREE.Vector3(), bS = new THREE.Vector3(), bU = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  // Cotovelo: a manga (antebraço) termina numa bola e o braço de cima sai dela na direção do ombro.
  // O antebraço não gira (a mão continua na pegada); o ângulo do cotovelo vem da posição da mão.
  function bendArm(side) {
    const info = armInfo[side]; if (!info) return;
    const {arm, sleeve, upper, ball} = info;
    upper.visible = ball.visible = arm.visible;
    if (!arm.visible) return;
    // Fase E (CPU): so a cadeia de pais da manga/camera, sem atravessar a
    // subarvore maos+arma 2x por quadro (um bendArm por braco).
    camera.updateWorldMatrix(true, false); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    sleeve.updateWorldMatrix(true, false);
    sleeve.localToWorld(bE.set(0, ARM.fore, 0));
    // Cotovelo colado no olho (antebraço vindo para a câmera): não desenha o braço de cima.
    if (bU.copy(bE).applyMatrix4(camera.matrixWorldInverse).length() < (armCfg.minElbow ?? .3)) { upper.visible = ball.visible = false; return; }
    camera.localToWorld(bS.copy(ARM.shoulder[side]));
    ball.position.copy(bE);
    bU.subVectors(bS, bE); const len = Math.min(bU.length() * .9, ARM.upper);
    upper.position.copy(bE); upper.quaternion.setFromUnitVectors(Y, bU.normalize()); upper.scale.set(1, len, 1);
  }

  // Clarão do cano.
  const flashTexture = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,246,210,1)'); grad.addColorStop(.35, 'rgba(255,178,74,.75)'); grad.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  })();
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({map: flashTexture, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true}));
  flash.scale.setScalar(.12); flash.visible = false; flash.renderOrder = 3; root.add(flash);

  // Imagem da luneta: o mundo renderizado por uma câmera estreita (ver renderScope).
  // Lote 2 (framebuffer): o alvo da luneta só é alocado no primeiro uso
  // (mirar com luneta), não ao montar a arma. Depois de alocado ele fica:
  // realocar a cada mira custaria mais do que os ~1,6 MiB que ele ocupa.
  let scopeTarget = null;
  const scopePlaceholder = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  scopePlaceholder.needsUpdate = true;
  const scopeCamera = new THREE.PerspectiveCamera(10, 1, .3, 4000);
  let scopeBlend = 0;

  const templates = {}, loading = {}, built = {};
  let current = null, token = 0;
  const defaults = config.defaults || {};
  const settingsFor = id => ({...defaults, ...(config.weapons?.[id] || {}), id});

  async function templateFor(cfg) {
    const url = cfg.file ? new URL(cfg.file, baseUrl).href : resolveModel?.(cfg.modelId);
    if (!url) throw new Error('arma sem arquivo: ' + cfg.id);
    if (templates[url]) return templates[url];
    loading[url] ||= load(url).then(gltf => (templates[url] = {scene: gltf.scene || gltf.scenes[0], animations: gltf.animations || []}));
    return loading[url];
  }

  function prepare(object) {
    object.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if (m?.transparent) { m.depthWrite = false; o.renderOrder = 2; }
    });
  }

  async function build(id) {
    if (built[id]) return built[id];
    const cfg = settingsFor(id);
    const tpl = await templateFor(cfg);
    let object, grip, box;
    if (cfg.native) {
      // Arquivo já no quadro da carabina (feito no Blender junto com as mãos).
      object = tpl.scene.clone(true); grip = new THREE.Vector3(); box = visibleBox(object, object);
    } else {
      const n = normalizeWeapon(tpl.scene, cfg, tpl.animations); object = n.object; grip = n.grip;
      box = n.box.clone().translate(grip.clone().negate());
    }
    prepare(object);
    // Pontos no quadro da mão (origem no punho).
    const toHand = a => v3(a).sub(grip);
    let sight = cfg.native ? v3(cfg.sight, [0, .117, 0]) : toHand(cfg.sight || [0, 0, (box.max.z + box.min.z) / 2 + grip.z]);
    // Mira de ferro: a altura da alça (rear) e da massa (front) vem da própria malha.
    // A visada é a reta entre as duas; na mira, a arma gira o pouco que falta para essa reta ficar no eixo da câmera.
    let front = null;
    if (!cfg.native && Number.isFinite(cfg.rear)) {
      const slices = sightSlices(object, [cfg.rear - grip.z, Number.isFinite(cfg.front) ? cfg.front - grip.z : null], cfg.sightHalfWidth ?? .012);
      if (Number.isFinite(slices[0])) sight = new THREE.Vector3(0, slices[0] - (cfg.notch ?? .003), cfg.rear - grip.z);
      if (Number.isFinite(slices[1])) front = new THREE.Vector3(0, slices[1] - (cfg.frontNotch ?? .001), cfg.front - grip.z);
    }
    if (Array.isArray(cfg.frontPoint)) front = toHand(cfg.frontPoint);
    const muzzle = cfg.muzzle ? (cfg.native ? v3(cfg.muzzle) : toHand(cfg.muzzle)) : new THREE.Vector3(0, sight.y - (cfg.boreDrop ?? .07), box.min.z - .01);
    let magazine = null;
    if (cfg.magazine) object.traverse(o => { if (!magazine && o.name === cfg.magazine) magazine = o; });
    const entry = {id, cfg, object, grip, iron: {sight, front}, muzzle, magazine, magazineHome: magazine?.position.clone(),
      hip: v3(cfg.hip || defaults.hip, [.11, -.15, -.3]),
      left: cfg.leftHand ? toHand(cfg.leftHand).sub(v3(config.leftRef, [0, 0, -.29])).add(v3(cfg.left)) : v3(cfg.left), leftRot: v3(cfg.leftRot), right: v3(cfg.right), rightRot: v3(cfg.rightRot),
      hideLeft: !!cfg.hideLeft};
    // Pegada: giro do braço em volta da mão (graus, [x, y, z]); padrão em config.arm, ajuste por arma em cfg.pegada.
    const peg = cfg.pegada || {}, armDef = config.arm || {};
    entry.pivotL = {at: (cfg.leftHand ? toHand(cfg.leftHand) : entry.left.clone().add(v3(config.leftRef, [0, 0, -.29]))).add(v3(peg.pivoL, [0, .035, 0])), r: v3(peg.giroL || armDef.giroL, [0, 0, 0])};
    entry.pivotR = {at: v3(peg.pivoR, [0, -.045, .02]), r: v3(peg.giroR || armDef.giroR, [0, 0, 0])};
    entry.parts = resolveParts(entry);
    mountOptic(entry, opticChoice[id] || null);
    built[id] = entry;
    return entry;
  }

  // ----- Miras acopláveis -----
  // config.optics: catálogo de miras. Arma com `scope` (luneta do próprio modelo) não troca de mira;
  // `rail: false` não aceita mira; `rail: "pistol"` só aceita miras 1×; `rail: {y, z}` fixa onde a mira assenta (quadro F).
  const opticChoice = {};
  function acceptsOptic(cfg, opticId) {
    const spec = config.optics?.[opticId];
    if (!spec || Number(cfg.scope) > 1 || cfg.rail === false) return false;
    return cfg.rail === 'pistol' ? (Number(spec.zoom) || 1) <= 1 : true;
  }
  function opticSpecFor(cfg, opticId) {
    if (Number(cfg.scope) > 1 && !cfg.native) return {zoom: Number(cfg.scope), model: {...(cfg.scopeModel || {}), reticle: cfg.reticle || cfg.scopeModel?.reticle}, mount: cfg.scopeMount || {}};
    if (!opticId || !acceptsOptic(cfg, opticId)) return null;
    const spec = config.optics[opticId];
    return {...spec, id: opticId, model: {...(spec.model || {}), reticle: spec.reticle}, mount: {}};
  }
  function mountOptic(entry, opticId) {
    if (entry.optic?.group) entry.optic.group.removeFromParent();
    const {cfg, object, grip} = entry;
    const spec = opticSpecFor(cfg, opticId);
    let sight = entry.iron.sight.clone(), front = entry.iron.front?.clone() || null, optic = null;
    let eye = Number(cfg.eyeRelief ?? defaults.eyeRelief ?? .24);
    if (spec) {
      const zoom = Number(spec.zoom) || 1;
      optic = zoom > 1 ? buildScope(spec.model, scopeTarget || {texture: scopePlaceholder}) : buildReflex(spec);
      Object.assign(optic, {zoom, id: spec.id || 'fixa', reflex: zoom <= 1});
      const m = spec.mount, rail = cfg.rail && typeof cfg.rail === 'object' ? cfg.rail : {};
      const rearZ = Number.isFinite(m.z) ? m.z : Number.isFinite(rail.z) ? rail.z : grip.z - (optic.reflex ? .07 : .02);
      let axisY = m.y;
      if (!Number.isFinite(axisY)) {
        // Assenta no ponto mais alto da arma embaixo da mira.
        let top = Number.isFinite(rail.y) ? rail.y : null;
        if (top === null) {
          // Inclui um trecho atrás da mira: alça de mira de ferro alta (ex.: alça de transporte) fica abaixo da visada.
          const zs = []; for (let z = rearZ + (optic.reflex ? .06 : .02); z >= rearZ - optic.length; z -= .012) zs.push(z - grip.z);
          const tops = sightSlices(object, zs, .02).filter(Number.isFinite);
          top = tops.length ? Math.max(...tops) + grip.y : 0;
        }
        axisY = top + optic.axisHeight;
      }
      const axisX = Number.isFinite(m.x) ? m.x : 0;
      optic.group.position.set(axisX, axisY, rearZ);
      object.add(optic.group);
      sight = new THREE.Vector3(axisX, axisY + (optic.sightY || 0), rearZ + (optic.sightZ || 0)).sub(grip);
      front = null;
      eye = optic.reflex ? optic.eyeRelief : Number(cfg.scopeEyeRelief ?? optic.options.eyeRelief);
    }
    const aimPitch = front ? Math.atan((front.y - sight.y) / (front.z - sight.z)) : 0;
    Object.assign(entry, {optic, sight, aimPitch, scope: optic && !optic.reflex ? optic : null, scopeZoom: optic && !optic.reflex ? optic.zoom : 0,
      aim: new THREE.Vector3(0, 0, -eye).sub(sight.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), aimPitch))});
  }
  // Põe (ou tira, com null) a mira de uma arma. Vale também para a arma na mão.
  function setOptic(weaponId, opticId) {
    const cfg = settingsFor(weaponId);
    if (opticId && !acceptsOptic(cfg, opticId)) return false;
    opticChoice[weaponId] = opticId || null;
    if (built[weaponId]) mountOptic(built[weaponId], opticChoice[weaponId]);
    return true;
  }
  // Miras que a arma aceita: [{id, label, zoom}]. Lista vazia = arma sem trilho ou com luneta fixa.
  function opticsFor(weaponId) {
    const cfg = settingsFor(weaponId);
    return Object.entries(config.optics || {}).filter(([id]) => acceptsOptic(cfg, id)).map(([id, o]) => ({id, label: o.label || id, zoom: Number(o.zoom) || 1}));
  }

  const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  const mPivot = new THREE.Matrix4(), mPivot2 = new THREE.Matrix4(), pScale = new THREE.Vector3();
  function placeArm(arm, home, offset, rot, hidden, pivot) {
    if (!arm) return;
    arm.position.copy(home.p).add(offset);
    tmpQ.setFromEuler(tmpE.set(deg(rot.x), deg(rot.y), deg(rot.z)));
    arm.quaternion.copy(tmpQ).multiply(home.q);
    arm.visible = !hidden;
    // Giro do braço inteiro em volta do ponto onde a mão segura (guarda-mão ou punho): a mão continua
    // fechada na arma e o antebraço sai para baixo/para o lado, como num braço de verdade.
    if (pivot && (pivot.r.x || pivot.r.y || pivot.r.z)) {
      const o = pivot.at.clone().add(offset);
      mPivot.makeTranslation(o.x, o.y, o.z).multiply(mPivot2.makeRotationFromEuler(tmpE.set(deg(pivot.r.x), deg(pivot.r.y), deg(pivot.r.z), 'YXZ')))
        .multiply(mPivot2.makeTranslation(-o.x, -o.y, -o.z)).multiply(mPivot2.compose(arm.position, arm.quaternion, pScale.set(1, 1, 1)));
      mPivot.decompose(arm.position, arm.quaternion, pScale);
    }
  }

  // ----- Peças móveis e objetos de mão para as ações -----
  // cfg.parts: {bolt: {nodes: ["zatvor1_1"], pivot: [x,y,z], axis: [0,0,1]}} — pontos no quadro da mão (origem no punho).
  function resolveParts(entry) {
    const parts = {};
    for (const [name, spec] of Object.entries(entry.cfg.parts || {})) {
      const nodes = [];
      for (const nodeName of [].concat(spec.nodes || [])) { const o = entry.object.getObjectByName(nodeName); if (o) nodes.push({o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone()}); }
      if (!nodes.length) { console.warn('[arsenal] peça sem nó', entry.id, name, spec.nodes); continue; }
      parts[name] = {nodes, pivot: v3(spec.pivot), axis: v3(spec.axis, [0, 0, 1]).normalize(), moved: false, delta: new THREE.Matrix4()};
      if (spec.knob) { parts[name].knob = Array.isArray(spec.knob) ? v3(spec.knob) : null; parts[name].knobAuto = !Array.isArray(spec.knob); parts[name].knobHand = v3(spec.knobHand); }
    }
    return parts;
  }
  // Bolinha da manivela: o ponto da peça mais longe do eixo de giro (média dos vértices em volta dele), no quadro da mão.
  function findKnob(part) {
    root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), pts = [], v = new THREE.Vector3(), r = new THREE.Vector3();
    for (const n of part.nodes) n.o.traverse(o => {
      if (!o.isMesh) return; const pos = o.geometry.attributes.position; const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < pos.count; i += 1) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(m).clone());
    });
    const dist = p => r.subVectors(p, part.pivot).addScaledVector(part.axis, -r.subVectors(p, part.pivot).dot(part.axis)).length();
    let far = null, best = -1; for (const p of pts) { const d = dist(p); if (d > best) { best = d; far = p; } }
    if (!far) return null;
    const near = pts.filter(p => p.distanceTo(far) < .009), c = new THREE.Vector3(); for (const p of near) c.add(p);
    return c.multiplyScalar(1 / near.length);
  }
  const mDelta = new THREE.Matrix4(), mTmp = new THREE.Matrix4(), mParent = new THREE.Matrix4(), mHome = new THREE.Matrix4(), mRootInv = new THREE.Matrix4(), qTmp = new THREE.Quaternion();
  function applyPart(part, offset, angle) {
    if (!offset && !angle) {
      part.delta.identity();
      if (!part.moved) return;
      for (const n of part.nodes) { n.o.position.copy(n.p); n.o.quaternion.copy(n.q); }
      part.moved = false; return;
    }
    // Movimento no quadro da mão: girar em volta do eixo que passa no pivô e depois deslocar.
    mDelta.makeTranslation(part.pivot.x, part.pivot.y, part.pivot.z)
      .multiply(mTmp.makeRotationAxis(part.axis, deg(angle || 0)))
      .multiply(mTmp.makeTranslation(-part.pivot.x, -part.pivot.y, -part.pivot.z));
    if (offset) mDelta.premultiply(mTmp.makeTranslation(offset[0], offset[1], offset[2]));
    part.delta.copy(mDelta);
    root.updateMatrixWorld(true); mRootInv.copy(root.matrixWorld).invert();
    for (const n of part.nodes) {
      n.o.position.copy(n.p); n.o.quaternion.copy(n.q); n.o.updateMatrixWorld(true);
      mHome.copy(mRootInv).multiply(n.o.matrixWorld);                         // peça em casa, no quadro da mão
      mParent.copy(mRootInv).multiply(n.o.parent.matrixWorld).invert();     // quadro da mão -> pai da peça
      mTmp.copy(mParent).multiply(mDelta).multiply(mHome);
      mTmp.decompose(n.o.position, n.o.quaternion, tmpScale);
      n.o.scale.copy(n.s);
    }
    part.moved = true;
  }
  const tmpScale = new THREE.Vector3();

  // Objetos de mão feitos aqui mesmo (sem arquivo): bala de fuzil, cartucho de espingarda, pente de 5, cápsula.
  const props = {};
  {
    const brass = new THREE.MeshStandardMaterial({color: 0xb8893a, metalness: .85, roughness: .32});
    const copper = new THREE.MeshStandardMaterial({color: 0xa0522d, metalness: .8, roughness: .35});
    const red = new THREE.MeshStandardMaterial({color: 0x8e1d17, metalness: .05, roughness: .6});
    const steel = new THREE.MeshStandardMaterial({color: 0x3c3f43, metalness: .7, roughness: .45});
    const along = g => g.rotateX(-Math.PI / 2); // eixo do cilindro no z (ponta para a frente, -z)
    const round = () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(along(new THREE.CylinderGeometry(.0062, .0072, .053, 12)), brass); body.position.z = .0265;
      const tip = new THREE.Mesh(along(new THREE.CylinderGeometry(.0012, .0041, .03, 12)), copper); tip.position.z = -.015;
      g.add(body, tip); return g;
    };
    props.round = round();
    const casing = new THREE.Mesh(along(new THREE.CylinderGeometry(.0062, .0072, .053, 10)), brass); props.casing = new THREE.Group(); props.casing.add(casing);
    const shell = new THREE.Group();
    const hull = new THREE.Mesh(along(new THREE.CylinderGeometry(.0098, .0098, .052, 14)), red); hull.position.z = -.008;
    const head = new THREE.Mesh(along(new THREE.CylinderGeometry(.0103, .0103, .016, 14)), brass); head.position.z = .026;
    shell.add(hull, head); props.shell = shell;
    const spent = shell.clone(); props.spentShell = spent;
    const clip = new THREE.Group();
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.004, .014, .062), steel); strip.position.set(0, 0, .03);
    clip.add(strip);
    for (let i = 0; i < 5; i++) { const r = round(); r.rotation.y = Math.PI / 2; r.position.set(.0, .012 + i * .0125, .03); r.rotation.set(0, 0, 0); r.position.set(i * .0125 - .025, .01, 0); clip.add(r); }
    props.clip = clip;
    // Carregador genérico (curvo) para a animação de encher carregador.
    const mag = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({color: 0x2b2d2a, metalness: .35, roughness: .6});
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.026, .045, .06), dark); b.position.set(0, -i * .04, i * i * .004 + i * .006); b.rotation.x = -i * .12; mag.add(b); }
    const top = round(); top.position.set(0, .026, -.005); mag.add(top);
    props.mag = mag;
    for (const [name, o] of Object.entries(props)) { o.name = 'objeto de mão: ' + name; o.visible = false; finish(o); root.add(o); }
  }

  const ZERO = [0, 0, 0];
  // Pontos com "cam" (cam.armL.to, cam.prop.mag.p) vêm no espaço da câmera: iguais em todas as armas.
  const mCam = new THREE.Matrix4();
  function camToRoot(pose) {
    if (!pose) return pose;
    let any = false;
    for (const k in pose) if (k.startsWith('cam.')) { any = true; break; }
    if (!any) return pose;
    root.updateMatrix(); mCam.copy(root.matrix).invert();
    const out = {...pose};
    for (const [k, v] of Object.entries(pose)) {
      if (!k.startsWith('cam.')) continue;
      const key = k.slice(4);
      if (key.endsWith('.r')) { out[key] = v; continue; }
      out[key] = tmpC.fromArray(v).applyMatrix4(mCam).toArray();
    }
    return out;
  }
  const tmpC = new THREE.Vector3(), tmpK = new THREE.Vector3(), tmpK2 = new THREE.Vector3();
  function applyPose(entry, rawPose) {
    const pose = camToRoot(rawPose);
    for (const [name, part] of Object.entries(entry.parts || {})) applyPart(part, pose?.['part.' + name + '.p'], pose?.['part.' + name + '.r']);
    for (const [name, o] of Object.entries(props)) {
      const v = pose?.['prop.' + name + '.v'];
      o.visible = !!v;
      if (!v) continue;
      o.position.fromArray(pose['prop.' + name + '.p'] || ZERO);
      const r = pose['prop.' + name + '.r'] || ZERO; o.rotation.set(deg(r[0]), deg(r[1]), deg(r[2]));
    }
    // Arma inteira (ex.: baixa e some para encher carregador). weapon.v = 0 esconde.
    const wp = pose?.['weapon.p'];
    entry.object.position.copy(entry.grip).negate(); if (wp) entry.object.position.add(tmpV.fromArray(wp));
    entry.object.visible = !pose || pose['weapon.v'] === undefined || pose.weight <= .5 || !!pose['weapon.v'];
    let lp = pose?.['armL.p'], lr = pose?.['armL.r'], rp = pose?.['armR.p'], rr = pose?.['armR.r'];
    // armX.to: ponto absoluto (quadro da mão direita da arma) para onde vai a mão, igual em todas as armas.
    if (pose?.['armL.to'] && entry.handL) lp = tmpV.fromArray(pose['armL.to']).sub(entry.handL).multiplyScalar(pose.weight).toArray();
    if (pose?.['armR.to'] && entry.handR) rp = tmpV.fromArray(pose['armR.to']).sub(entry.handR).multiplyScalar(pose.weight).toArray();
    // armR.knob (0 a 1): a mão direita pega a bolinha da manivela do ferrolho e acompanha a peça (gira e corre junto).
    const knobW = pose?.['armR.knob'], bolt = entry.parts?.bolt; entry.knobW = knobW || 0;
    entry.openL = pose?.['maoL.aberta'] || 0;
    if (knobW > 0 && bolt?.knob && entry.handR && entry.pinchR) {
      const target = tmpK.copy(bolt.knob).applyMatrix4(bolt.delta).sub(entry.pinchR).sub(entry.handR).add(bolt.knobHand);
      rp = tmpK2.fromArray(rp || ZERO).lerp(target, Math.min(1, knobW)).toArray();
    }
    placeArm(armL, armLHome, lp ? entry.left.clone().add(v3(lp)) : entry.left, lr ? entry.leftRot.clone().add(v3(lr)) : entry.leftRot, entry.hideLeft && !pose?.['armL.show'], entry.pivotL);
    placeArm(armR, armRHome, rp ? entry.right.clone().add(v3(rp)) : entry.right, rr ? entry.rightRot.clone().add(v3(rr)) : entry.rightRot, false, entry.pivotR);
  }

  // Ação da arma na mão. name pode ser o nome lógico (cfg.actions: {bolt: "mosin_ferrolho"}) ou o da biblioteca.
  function actionName(name) { return current?.cfg.actions?.[name] || name; }
  function hasAction(name) { return !!current && actionPlayer.has(actionName(name)) && (name in (current.cfg.actions || {}) || !!actionLibrary[name]); }
  function play(name, options = {}) {
    if (!current) return false;
    const lib = actionName(name);
    if (!actionPlayer.has(lib)) return false;
    reloadClock = -1;
    return actionPlayer.play(lib, options);
  }
  function actionsFor(id) { return Object.keys(settingsFor(id).actions || {}); }

  // Pré-carga em segundo plano (kit equipado): constrói as armas uma a uma,
  // sem travar a entrada no jogo; o primeiro saque não paga mais o download.
  let preloading = null;
  function preload(ids) {
    const fila = [...new Set((ids || []).filter(id => id && config.weapons?.[id] && !built[id]))];
    if (!fila.length) return preloading || Promise.resolve();
    preloading = (preloading || Promise.resolve()).then(async () => {
      for (const id of fila) {
        if (built[id]) continue;
        try { await build(id); } catch (error) { console.warn('[arsenal] pré-carga falhou', id, error); }
      }
    });
    return preloading;
  }

  async function setWeapon(id) {
    const my = ++token;
    if (!id) { show(null); return null; }
    try {
      const entry = await build(id);
      if (my !== token) return entry;
      show(entry); return entry;
    } catch (error) {
      console.warn('[arsenal] arma não carregada', id, error);
      if (my === token) show(null);
      return null;
    }
  }

  function show(entry) {
    if (current?.object) { actionPlayer.cancel(); applyPose(current, null); current.object.removeFromParent(); }
    current = entry;
    if (!entry) return;
    root.add(entry.object);
    placeArm(armL, armLHome, entry.left, entry.leftRot, entry.hideLeft, entry.pivotL);
    placeArm(armR, armRHome, entry.right, entry.rightRot, false, entry.pivotR);
    if (!entry.handL) {
      root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
      const handOf = arm => { let h = null; arm?.traverse(o => { if (!h && /^hand(_\d+)?$/.test(o.name)) h = o; }); return h ? h.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv) : null; };
      entry.handL = handOf(armL); entry.handR = handOf(armR) || new THREE.Vector3();
      // Ponto de pinça da mão direita (entre a ponta do polegar e a do indicador), relativo ao punho.
      const tip = (finger) => { const c = fingerBones.R.filter(b => b.finger === finger).sort((a, b) => b.joint - a.joint)[0]; return c ? c.bone.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv) : null; };
      const th = tip(0), ix = tip(1);
      if (th && ix) entry.pinchR = th.add(ix).multiplyScalar(.5).sub(entry.handR);
    }
    flash.position.copy(entry.muzzle);
    reloadClock = -1; kick = 0;
    actionPlayer.cancel(); applyPose(entry, null);
    for (const part of Object.values(entry.parts || {})) if (part.knobAuto && !part.knob) part.knob = findKnob(part);
  }

  let flashClock = 0, reloadClock = -1, kick = 0, swayX = 0, swayY = 0, time = 0, reloadDuration = 1.6, drawClock = 0;
  function trigger(state, seconds) {
    if (state === 'fire') { kick = Math.min(1, kick + .55); flashClock = .05; }
    if (state === 'reload') { reloadClock = 0; if (Number.isFinite(seconds)) reloadDuration = seconds; }
    if (state === 'draw') drawClock = .35;
    return true;
  }

  function update(dt, {moving = false, sprint = false, aimBlend = 0, lookX = 0, lookY = 0, drop = 0, wall = 0} = {}) {
    // Parede à frente: a mira sai e a arma recua e abaixa (wall de 0 a 1).
    aimBlend *= 1 - wall;
    time += dt; mixer.update(dt);
    if (!current) return;
    // Ação tocando: tira a mira (o ferrolho e a recarga baixam a arma do olho) e aplica a pose.
    const acted = actionPlayer.update(dt);
    const weight = acted?.weight || 0, pose = acted ? weighPose(acted.pose, weight) : null;
    if (pose) aimBlend *= 1 - (pose['aim'] ?? weight);
    kick = Math.max(0, kick - dt * 6);
    flashClock -= dt; flash.visible = flashClock > 0;
    if (flash.visible) flash.material.rotation = Math.random() * Math.PI;
    swayX += (THREE.MathUtils.clamp(-lookX * .0006, -.03, .03) - swayX) * Math.min(1, dt * 8);
    swayY += (THREE.MathUtils.clamp(lookY * .0006, -.03, .03) - swayY) * Math.min(1, dt * 8);
    const hip = 1 - aimBlend, running = sprint && moving ? 1 : 0, speed = running ? 13 : 9;
    const bobAmp = moving ? (running ? .014 : .007) * (1 - .9 * aimBlend) : 0;
    const bobX = Math.sin(time * speed * .5) * bobAmp, bobY = -Math.abs(Math.sin(time * speed * .5)) * bobAmp;
    const breathe = Math.sin(time * 1.4) * .0018 * hip;
    drawClock = Math.max(0, drawClock - dt);
    let reloadLift = 0;
    if (reloadClock >= 0) {
      reloadClock += dt; const p = Math.min(1, reloadClock / reloadDuration);
      reloadLift = Math.sin(p * Math.PI);
      const mag = current.magazine;
      if (mag) {
        const out = p < .5 ? p / .5 : 1 - (p - .5) / .5;
        mag.position.copy(current.magazineHome); mag.position.y -= .22 * Math.min(1, out * 1.6);
        mag.visible = out < .9;
      }
      if (p >= 1) { reloadClock = -1; if (mag) { mag.position.copy(current.magazineHome); mag.visible = true; } }
    }
    root.position.lerpVectors(current.hip, current.aim, aimBlend);
    if (pose?.['root.p']) root.position.add(tmpV.fromArray(pose['root.p']));
    root.position.x += swayX * hip + bobX;
    root.position.y += swayY * hip + bobY + breathe - drop * .5 * hip - reloadLift * .05 - drawClock * .5;
    root.position.z += kick * .035 * (1 - .5 * aimBlend);
    root.position.z += wall * .16; root.position.y -= wall * .07; root.position.x += wall * .03;
    scopeBlend = current.scope ? aimBlend : 0;
    root.rotation.set(-.55 * wall + current.aimPitch * aimBlend + kick * .045 * (1 - .6 * aimBlend) + reloadLift * .28 - .12 * running * hip, swayX * 1.5 + .35 * running * hip + .35 * wall, -.35 * reloadLift + bobX * 2);
    const rr = pose?.['root.r'];
    if (rr) { root.rotation.x += deg(rr[0]); root.rotation.y += deg(rr[1]); root.rotation.z += deg(rr[2]); }
    if (acted || current.posed) { applyPose(current, pose); current.posed = !!acted; }
    // Na manivela do ferrolho a mão direita fecha em pinça (polegar e indicador na bolinha).
    const pegR = current.cfg.pegada?.R || [0, 0, 0, 0, 0], kw = current.knobW || 0, pinch = config.pincaR || [0, 12, 30, 34, 34];
    applyCurl('R', kw > 0 ? pegR.map((v, i) => v + (pinch[i] - v) * Math.min(1, kw)) : current.cfg.pegada?.R, true); { // maoL.aberta (0 a 1): mão esquerda espalmada (empurrar porta).
      const ow = current.openL || 0, pegL = current.cfg.pegada?.L || [0, 0, 0, 0, 0], flat = config.palmaL || [-20, -40, -40, -40, -40];
      applyCurl('L', ow > 0 ? pegL.map((v, i) => v + (flat[i] - v) * Math.min(1, ow)) : current.cfg.pegada?.L, true); }
    bendArm('L'); bendArm('R');
  }
  const tmpV = new THREE.Vector3();

  // Antes de desenhar o quadro: renderiza o mundo na lente (só com a luneta no olho).
  const lensPos = new THREE.Vector3();
  function renderScope(renderer, world, worldCamera, {size = 512, day = 1, hide = []} = {}) {
    const sc = current?.scope;
    if (!sc) return false;
    const u = sc.uniforms;
    u.uActive.value = THREE.MathUtils.smoothstep(scopeBlend, .55, .9);
    u.uDay.value = day;
    if (u.uActive.value <= 0) return false;
    // Onde a ocular está em relação ao olho (para a sombra da ocular).
    // Fase E (CPU): getWorldPosition sobe so a cadeia de pais da lente;
    // sem updateMatrixWorld(true) da raiz inteira a cada quadro de luneta.
    camera.updateWorldMatrix(true, false); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    sc.lens.getWorldPosition(lensPos); camera.worldToLocal(lensPos);
    const dist = Math.max(.01, -lensPos.z), angR = sc.options.lens / dist;
    u.uOffset.value.set(lensPos.x / dist / angR, lensPos.y / dist / angR);
    // Aumento: a imagem na lente fica `zoom` vezes maior que o mundo em volta.
    const tanLens = sc.options.lens / dist;
    const tanWorld = Math.tan(deg(worldCamera.fov / 2)), tanOverlay = Math.tan(deg(camera.fov / 2));
    const tanTrue = tanLens * tanWorld / (tanOverlay * current.scopeZoom);
    scopeCamera.fov = 2 * Math.atan(tanTrue) * 180 / Math.PI;
    scopeCamera.far = worldCamera.far; scopeCamera.updateProjectionMatrix();
    worldCamera.updateMatrixWorld();
    worldCamera.matrixWorld.decompose(scopeCamera.position, scopeCamera.quaternion, scopeCamera.scale);
    scopeCamera.updateMatrixWorld(true);
    if (!scopeTarget) scopeTarget = new THREE.WebGLRenderTarget(size, size, {type: THREE.HalfFloatType, depthBuffer: true});
    else if (scopeTarget.width !== size) scopeTarget.setSize(size, size);
    // Lente montada antes da alocação usa placeholder 1x1: religa na textura real.
    if (sc.lens.material.map !== scopeTarget.texture) { sc.lens.material.map = scopeTarget.texture; sc.lens.material.needsUpdate = true; }
    const prevTarget = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate, autoClear = renderer.autoClear;
    renderer.shadowMap.autoUpdate = false; renderer.autoClear = true;
    // Objetos presos à câmera do mundo (arma antiga, lanterna...) não entram na imagem da luneta.
    const hidden = hide.filter(o => o?.visible); for (const o of hidden) o.visible = false;
    renderer.setRenderTarget(scopeTarget); renderer.render(world, scopeCamera);
    for (const o of hidden) o.visible = true;
    renderer.setRenderTarget(prevTarget); renderer.shadowMap.autoUpdate = shadows; renderer.autoClear = autoClear;
    return true;
  }

  const sunDir = new THREE.Vector3(), worldQuat = new THREE.Quaternion();
  function syncLighting(world, worldCamera, {sun, hemi: worldHemi} = {}) {
    scene.environment = world.environment || null;
    if (sun) {
      sunDir.copy(sun.position).sub(sun.target.position).normalize();
      worldQuat.copy(worldCamera.getWorldQuaternion(worldQuat)).invert();
      key.position.copy(sunDir.applyQuaternion(worldQuat)); key.target.position.set(0, 0, 0);
      key.color.copy(sun.color); key.intensity = sun.intensity * .8;
    }
    if (worldHemi) { hemi.color.copy(worldHemi.color); hemi.groundColor.copy(worldHemi.groundColor); hemi.intensity = worldHemi.intensity; }
  }
  function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }

  return {scopeCamera, get scopeTarget() { return scopeTarget; }, scene, camera, root, rig, mixer, fitGrip, setWeapon, build, preload, trigger, update, syncLighting, resize, settingsFor, renderScope, setOptic, opticsFor, play, hasAction, actionsFor, stopAction: () => actionPlayer.stopAfterCurrent(), cancelAction: () => actionPlayer.cancel(), get acting() { return actionPlayer.playing; }, get actionName() { return actionPlayer.name; }, get actionLibrary() { return actionLibrary; }, opticOf: id => opticChoice[id] || null, hasFixedScope: id => Number(settingsFor(id).scope) > 1,
    get current() { return current; }, get scopeZoom() { return current?.scopeZoom || 0; }, get hasScope() { return !!current?.scope; }, get hasReflex() { return !!current?.optic?.reflex; }, get scopeActive() { return !!current?.scope && scopeBlend > .55; }, get ready() { return !!current; }};
}
