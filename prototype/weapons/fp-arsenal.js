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
    const aimPitch = front ? Math.atan((front.y - sight.y) / (front.z - sight.z)) : 0;
    const muzzle = cfg.muzzle ? (cfg.native ? v3(cfg.muzzle) : toHand(cfg.muzzle)) : new THREE.Vector3(0, sight.y - (cfg.boreDrop ?? .07), box.min.z - .01);
    let magazine = null;
    if (cfg.magazine) object.traverse(o => { if (!magazine && o.name === cfg.magazine) magazine = o; });
    const scopeZoom = Number(cfg.scope) || 0;
    const entry = {id, cfg, object, sight, muzzle, magazine, magazineHome: magazine?.position.clone(), scopeZoom,
      hip: v3(cfg.hip || defaults.hip, [.11, -.15, -.3]),
      aimPitch, aim: new THREE.Vector3(0, 0, -(Number(cfg.eyeRelief ?? defaults.eyeRelief ?? .24))).sub(sight.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), aimPitch)),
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
    root.rotation.set(-.55 * wall + current.aimPitch * aimBlend + kick * .045 * (1 - .6 * aimBlend) + reloadLift * .28 - .12 * running * hip, swayX * 1.5 + .35 * running * hip + .35 * wall, -.35 * reloadLift + bobX * 2);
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

  return {scene, camera, root, rig, mixer, setWeapon, build, trigger, update, syncLighting, resize, settingsFor,
    get current() { return current; }, get scopeZoom() { return current?.scopeZoom || 0; }, get ready() { return !!current; }};
}
