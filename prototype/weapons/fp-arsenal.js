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
// Luneta 3D (modelo e retículo próprios). O corpo da luneta fica na arma; a
// lente da ocular mostra o mundo de novo, renderizado por uma câmera estreita
// (o aumento), com o retículo desenhado na própria lente. Olho desalinhado
// (entrando na mira, balanço, recuo) escurece a borda: sombra da ocular.
// Medidas em metros, eixo da luneta em z, ocular em z = 0, objetiva para -z.
const SCOPE_DEFAULTS = {length: .3, tube: .0135, ocular: .0235, objective: .0265, lens: .0185, ringHeight: .03, eyeRelief: .085};

function lathe(points, segments = 40) {
  // points: [raio, distância à frente da ocular]
  const g = new THREE.LatheGeometry(points.map(([r, d]) => new THREE.Vector2(r, d)), segments);
  g.rotateX(-Math.PI / 2); // eixo Y do torno vira -Z (para a frente)
  return g;
}

function scopeLensMaterial(rt) {
  const uniforms = {uOffset: {value: new THREE.Vector2()}, uActive: {value: 0}, uDay: {value: 1}};
  const m = new THREE.MeshBasicMaterial({map: rt.texture, color: 0xffffff});
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform vec2 uOffset; uniform float uActive; uniform float uDay;
float scopeLine(float d, float w) { float a = fwidth(d) * 1.2; return 1. - smoothstep(w - a, w + a, abs(d)); }
float scopeBox(vec2 p, vec2 lo, vec2 hi) { vec2 a = fwidth(p) * 1.2; vec2 s = smoothstep(lo - a, lo + a, p) * (1. - smoothstep(hi - a, hi + a, p)); return s.x * s.y; }
void main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec2 p = vMapUv * 2. - 1.;
  float r = length(p);
  // Retículo próprio: cruz fina, três barras grossas (esquerda, direita, baixo) e marcas de queda.
  float ink = 0.;
  ink = max(ink, scopeLine(p.x, .0045) * step(p.y, .93) * step(-.93, p.y));
  ink = max(ink, scopeLine(p.y, .0045) * step(abs(p.x), .93));
  ink = max(ink, scopeBox(p, vec2(-1., -.022), vec2(-.42, .022)));
  ink = max(ink, scopeBox(p, vec2(.42, -.022), vec2(1., .022)));
  ink = max(ink, scopeBox(p, vec2(-.03, -1.), vec2(.03, -.42)));
  for (int i = 1; i <= 3; i++) { float y = -.09 * float(i); ink = max(ink, scopeBox(p, vec2(-.035 + .01 * float(i), y - .004), vec2(.035 - .01 * float(i), y + .004))); }
  vec3 world = diffuseColor.rgb;
  // Vidro: leve tom frio e queda de luz para a borda.
  world *= vec3(.94, .98, 1.) * (1. - .35 * smoothstep(.55, 1., r));
  // Ponto central iluminado fraco (ajuda à noite).
  float dotC = 1. - smoothstep(.006, .014, r);
  vec3 col = mix(world, vec3(.015), ink * .95) + vec3(.9, .08, .05) * dotC * (1. - uDay) * .6;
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

function buildScope(cfg, rt) {
  const o = {...SCOPE_DEFAULTS, ...(typeof cfg.scopeModel === 'object' ? cfg.scopeModel : {})};
  const L = o.length, T = o.tube;
  const group = new THREE.Group(); group.name = 'luneta';
  const metal = new THREE.MeshStandardMaterial({color: 0x181a1b, metalness: .55, roughness: .42, side: THREE.DoubleSide});
  const rubber = new THREE.MeshStandardMaterial({color: 0x0c0d0d, metalness: 0, roughness: .85, side: THREE.DoubleSide});
  const edge = new THREE.MeshStandardMaterial({color: 0x2a2c2c, metalness: .7, roughness: .3});
  // Corpo: ocular, tubo e objetiva num torno só (perfil de fora e a volta para dentro nas pontas).
  const body = new THREE.Mesh(lathe([
    [o.lens + .001, .004], [o.ocular - .002, 0], [o.ocular, .004], [o.ocular, .03], [o.ocular - .002, .034], [o.ocular - .002, .05],
    [T + .002, .08], [T, .09], [T, L - .085], [T + .001, L - .075], [o.objective, L - .03], [o.objective, L - .004], [o.objective - .003, L], [o.objective - .006, L - .003]]), metal);
  group.add(body);
  // Anel de borracha da ocular (o que o olho vê em volta da lente).
  const eyeCup = new THREE.Mesh(lathe([[o.lens + .0005, .0045], [o.ocular + .0012, -.003], [o.ocular + .0016, .002], [o.ocular + .0008, .03]]), rubber);
  group.add(eyeCup);
  // Torres de elevação (em cima) e de deriva (à direita).
  const mid = -(L * .47);
  const saddle = new THREE.Mesh(new THREE.CylinderGeometry(T + .004, T + .004, .05, 28), metal); saddle.rotation.x = Math.PI / 2; saddle.position.z = mid; group.add(saddle);
  const turret = new THREE.CylinderGeometry(.0105, .0105, .02, 24);
  const up = new THREE.Mesh(turret, edge); up.position.set(0, T + .012, mid); group.add(up);
  const side = new THREE.Mesh(turret, edge); side.rotation.z = Math.PI / 2; side.position.set(T + .012, 0, mid); group.add(side);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(.0112, .0112, .004, 24), metal); capTop.position.set(0, T + .023, mid); group.add(capTop);
  // Anéis e base de montagem até a arma.
  for (const z of [-.075, -(L - .1)]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(T + .0015, .0035, 8, 28), metal); ring.position.z = z; group.add(ring);
    const base = new THREE.Mesh(new THREE.BoxGeometry(.018, o.ringHeight, .016), metal); base.position.set(0, -T - o.ringHeight / 2 + .004, z); group.add(base);
  }
  // Lente da objetiva (frente): vidro escuro com reflexo.
  const front = new THREE.Mesh(new THREE.CircleGeometry(o.objective - .004, 32), new THREE.MeshStandardMaterial({color: 0x0a1418, metalness: .9, roughness: .08}));
  front.rotation.y = Math.PI; front.position.z = -(L - .006); group.add(front);
  // Lente da ocular: o mundo aumentado.
  const lensMat = scopeLensMaterial(rt);
  // Um pouco maior que a abertura: a borda fica escondida atrás do lábio da ocular (sem fresta).
  const lens = new THREE.Mesh(new THREE.CircleGeometry(o.lens + .0025, 48), lensMat); lens.position.z = -.0045; lens.renderOrder = 1; group.add(lens);
  group.traverse(m => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = m.receiveShadow = false; } });
  return {group, lens, uniforms: lensMat.userData.scopeUniforms, options: o};
}

export async function createArsenal({config, loader, baseUrl, resolveModel}) {
  if (!loader.userData?.specGloss) { loader.register(parser => new SpecularGlossinessPlugin(parser)); loader.userData = {...loader.userData, specGloss: true}; }
  const load = url => loader.loadAsync(url);
  const handsGltf = await load(new URL(config.hands || 'maos_fp.glb', baseUrl).href);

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

  const mixer = new THREE.AnimationMixer(rig);
  for (const name of config.basePose || ['Grip_R', 'Grip_L']) for (const clip of findClips(handsGltf.animations, name)) mixer.clipAction(clip).play();
  mixer.update(0);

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
  const scopeTarget = new THREE.WebGLRenderTarget(512, 512, {type: THREE.HalfFloatType, depthBuffer: true});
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
    const scopeZoom = Number(cfg.scope) || 0;
    let scope = null;
    if (scopeZoom > 1 && !cfg.native && cfg.scopeModel !== false) {
      // Luneta própria sobre a arma: ocular perto do punho, eixo acima do topo da caixa da culatra.
      scope = buildScope(cfg, scopeTarget);
      const m = cfg.scopeMount || {}, L = scope.options.length;
      const ocularZ = Number.isFinite(m.z) ? m.z : grip.z - .02;
      let axisY = m.y;
      if (!Number.isFinite(axisY)) {
        const zs = []; for (let z = ocularZ - .04; z >= ocularZ - L + .03; z -= .015) zs.push(z - grip.z);
        const tops = sightSlices(object, zs, .02).filter(Number.isFinite);
        axisY = (tops.length ? Math.max(...tops) + grip.y : 0) + scope.options.tube + scope.options.ringHeight - .006;
      }
      scope.group.position.set(0, axisY, ocularZ);
      object.add(scope.group);
      sight = new THREE.Vector3(0, axisY, ocularZ).sub(grip);
      front = null;
    }
    const aimPitch = front ? Math.atan((front.y - sight.y) / (front.z - sight.z)) : 0;
    const muzzle = cfg.muzzle ? (cfg.native ? v3(cfg.muzzle) : toHand(cfg.muzzle)) : new THREE.Vector3(0, sight.y - (cfg.boreDrop ?? .07), box.min.z - .01);
    let magazine = null;
    if (cfg.magazine) object.traverse(o => { if (!magazine && o.name === cfg.magazine) magazine = o; });
    const entry = {id, scope, cfg, object, sight, muzzle, magazine, magazineHome: magazine?.position.clone(), scopeZoom,
      hip: v3(cfg.hip || defaults.hip, [.11, -.15, -.3]),
      aimPitch, aim: new THREE.Vector3(0, 0, -(scope ? Number(cfg.scopeEyeRelief ?? scope.options.eyeRelief) : Number(cfg.eyeRelief ?? defaults.eyeRelief ?? .24))).sub(sight.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), aimPitch)),
      left: cfg.leftHand ? toHand(cfg.leftHand).sub(v3(config.leftRef, [0, 0, -.29])).add(v3(cfg.left)) : v3(cfg.left), leftRot: v3(cfg.leftRot), right: v3(cfg.right), rightRot: v3(cfg.rightRot),
      hideLeft: !!cfg.hideLeft};
    built[id] = entry;
    return entry;
  }

  const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  function placeArm(arm, home, offset, rot, hidden) {
    if (!arm) return;
    arm.position.copy(home.p).add(offset);
    tmpQ.setFromEuler(tmpE.set(deg(rot.x), deg(rot.y), deg(rot.z)));
    arm.quaternion.copy(tmpQ).multiply(home.q);
    arm.visible = !hidden;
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
    if (current?.object) current.object.removeFromParent();
    current = entry;
    if (!entry) return;
    root.add(entry.object);
    placeArm(armL, armLHome, entry.left, entry.leftRot, entry.hideLeft);
    placeArm(armR, armRHome, entry.right, entry.rightRot, false);
    flash.position.copy(entry.muzzle);
    reloadClock = -1; kick = 0;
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
    root.position.x += swayX * hip + bobX;
    root.position.y += swayY * hip + bobY + breathe - drop * .5 * hip - reloadLift * .05 - drawClock * .5;
    root.position.z += kick * .035 * (1 - .5 * aimBlend);
    root.position.z += wall * .16; root.position.y -= wall * .07; root.position.x += wall * .03;
    scopeBlend = current.scope ? aimBlend : 0;
    root.rotation.set(-.55 * wall + current.aimPitch * aimBlend + kick * .045 * (1 - .6 * aimBlend) + reloadLift * .28 - .12 * running * hip, swayX * 1.5 + .35 * running * hip + .35 * wall, -.35 * reloadLift + bobX * 2);
  }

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
    root.updateMatrixWorld(true);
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
    if (scopeTarget.width !== size) scopeTarget.setSize(size, size);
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

  return {scopeCamera, scopeTarget, scene, camera, root, rig, mixer, setWeapon, build, trigger, update, syncLighting, resize, settingsFor, renderScope,
    get current() { return current; }, get scopeZoom() { return current?.scopeZoom || 0; }, get hasScope() { return !!current?.scope; }, get scopeActive() { return !!current?.scope && scopeBlend > .55; }, get ready() { return !!current; }};
}
