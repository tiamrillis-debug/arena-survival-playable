import * as THREE from 'three';

// Mãos e arma em primeira pessoa vindas do Blender (.glb com esqueleto e
// animações). O formato está em docs/MAOS_ARMA_BLENDER_EXPORTACAO.md.
// Sem `assets/viewmodel/viewmodel.json`, o jogo continua com as mãos simples.
//
// O conjunto é desenhado numa cena própria, com uma câmera própria (FOV fixo
// de ~58°), por cima do mundo e com o depth limpo: a arma não atravessa
// paredes e não muda de tamanho quando a câmera do mundo aproxima na mira.

const DEFAULT_CLIPS = {idle: 'Idle', walk: 'Walk', sprint: 'Sprint', fire: 'Fire', reload: 'Reload', aim: 'ADS', draw: 'Draw'};
const DEFAULT_BASE_POSE = ['Grip_R', 'Grip_L'];
const ONE_SHOT = ['fire', 'reload', 'draw'];

export async function loadViewmodelConfig(url) {
  const response = await fetch(url, {cache: 'no-cache'});
  if (!response.ok) return null;
  const config = await response.json();
  if (!config || typeof config.hands !== 'string') throw new Error('viewmodel.json precisa do campo "hands"');
  return config;
}

const vec = (value, fallback) => Array.isArray(value) && value.length === 3 ? new THREE.Vector3().fromArray(value) : fallback.clone();
const findClips = (clips, name) => clips.filter(c => c.name === name || c.name.endsWith('|' + name));

export async function createViewmodel({config, baseUrl, loader}) {
  const load = file => loader.loadAsync(new URL(file, baseUrl).href);
  const handsGltf = await load(config.hands);
  const weaponGltf = config.weapon ? await load(config.weapon) : null;

  // Cena e câmera próprias. A luz é copiada da cena do mundo a cada quadro (syncLighting).
  const scene = new THREE.Scene(); scene.name = 'viewmodel';
  const camera = new THREE.PerspectiveCamera(Number.isFinite(config.fov) ? config.fov : 58, innerWidth / innerHeight, .01, 5);
  scene.add(camera);
  const hemi = new THREE.HemisphereLight(0xc4d6e4, 0x4d4a39, .7); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffeed6, 2.2); key.position.set(.4, 1, .3); scene.add(key); scene.add(key.target);

  const root = new THREE.Group(); root.name = 'mãos e arma (Blender)'; camera.add(root);
  const rig = handsGltf.scene; root.add(rig);
  const t = config.transform || {};
  const home = vec(t.position, new THREE.Vector3(.10, -.12, -.25));
  const aim = vec(t.aimPosition, new THREE.Vector3(0, -.117, -.17));
  if (Array.isArray(t.rotation)) rig.rotation.set(...t.rotation.map(THREE.MathUtils.degToRad));
  if (Number.isFinite(t.scale)) rig.scale.setScalar(t.scale);

  let weapon = null;
  if (weaponGltf) {
    weapon = weaponGltf.scene; weapon.name = 'arma (Blender)';
    const socketName = config.weaponSocket || 'weapon_socket';
    let socket = null; rig.traverse(o => { if (!socket && o.name === socketName) socket = o; });
    (socket || rig).add(weapon);
    const w = config.weaponTransform || {};
    if (Array.isArray(w.position)) weapon.position.fromArray(w.position);
    if (Array.isArray(w.rotation)) weapon.rotation.set(...w.rotation.map(THREE.MathUtils.degToRad));
    if (Number.isFinite(w.scale)) weapon.scale.setScalar(w.scale);
  }
  // Arquivo único (mãos + arma já alinhadas): as peças da arma são nós "Weapon_*".
  const weaponParts = [];
  root.traverse(o => { if (o.isMesh && (/^weapon_/i.test(o.name) || (weapon && o !== weapon && isDescendant(o, weapon)))) weaponParts.push(o); });
  const hasWeapon = weaponParts.length > 0;

  let magazine = null;
  const magazineName = config.magazine || 'Weapon_Magazine';
  root.traverse(o => {
    if (!magazine && o.name === magazineName) magazine = o;
    if (!o.isMesh) return;
    // Malhas com esqueleto mudam de forma a cada quadro; o descarte por
    // frustum usaria a caixa da pose de repouso e poderia sumir com a mão.
    o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    // Lente do red dot (BLEND): desenhada por último, sem escrever depth.
    for (const m of mats) if (m.transparent) { m.depthWrite = false; o.renderOrder = 2; }
  });
  const magazineHome = magazine?.position.clone();

  // Clarão do cano: ponto do cano vem do config ou da ponta da arma mais à frente.
  let muzzle = Array.isArray(config.muzzle) ? new THREE.Vector3().fromArray(config.muzzle) : null;
  if (!muzzle && weaponParts.length) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3(), inv = root.matrixWorld.clone().invert(), local = new THREE.Box3();
    for (const part of weaponParts) { part.geometry.computeBoundingBox(); local.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld).applyMatrix4(inv); box.union(local); }
    muzzle = new THREE.Vector3(0, Number.isFinite(config.barrelY) ? config.barrelY : .04, box.min.z - .01);
  }
  const flashTexture = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,246,210,1)'); grad.addColorStop(.35, 'rgba(255,178,74,.75)'); grad.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  })();
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({map: flashTexture, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true}));
  flash.scale.setScalar(.12); flash.visible = false; flash.renderOrder = 3; flash.name = 'clarão do cano';
  if (muzzle) { flash.position.copy(muzzle); root.add(flash); }

  // Animações: pose base (Grip_R/Grip_L) sempre ligada; as demais por estado.
  const mixer = new THREE.AnimationMixer(root);
  const clips = [...handsGltf.animations, ...(weaponGltf?.animations || [])];
  const targetOf = clip => handsGltf.animations.includes(clip) ? rig : weapon;
  const basePose = [];
  for (const name of config.basePose || DEFAULT_BASE_POSE) {
    for (const clip of findClips(clips, name)) { mixer.clipAction(clip, targetOf(clip)).play(); basePose.push(clip.name); }
  }
  const names = {...DEFAULT_CLIPS, ...(config.clips || {})};
  const actions = {};
  for (const [state, clipName] of Object.entries(names)) {
    const matching = findClips(clips, clipName);
    if (!matching.length) continue;
    actions[state] = matching.map(clip => {
      const action = mixer.clipAction(clip, targetOf(clip));
      if (ONE_SHOT.includes(state)) { action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = false; }
      return action;
    });
  }

  let current = null, oneShot = null, flashClock = 0, reloadClock = -1, kick = 0, swayX = 0, swayY = 0, time = 0;
  const reloadDuration = Number.isFinite(config.reloadSeconds) ? config.reloadSeconds : 1.6;
  const fadeTo = state => {
    if (state === current || !actions[state]) return;
    const previous = current ? actions[current] : [];
    for (const action of actions[state]) action.reset().setEffectiveWeight(1).fadeIn(.18).play();
    for (const action of previous) action.fadeOut(.18);
    current = state;
  };
  mixer.addEventListener('finished', event => {
    if (oneShot && actions[oneShot]?.includes(event.action)) { for (const action of actions[oneShot]) action.fadeOut(.12); oneShot = null; }
  });

  // Disparo e recarga funcionam mesmo sem clipe: recuo e troca de carregador procedurais.
  function trigger(state) {
    if (state === 'fire') { kick = Math.min(1, kick + .55); flashClock = .05; }
    if (state === 'reload') reloadClock = 0;
    if (!actions[state]) return state === 'fire' || state === 'reload';
    if (current) { for (const action of actions[current]) action.fadeOut(.08); current = null; }
    if (oneShot && oneShot !== state) for (const action of actions[oneShot]) action.fadeOut(.08);
    for (const action of actions[state]) { action.stop(); action.reset().setEffectiveWeight(1).fadeIn(.05).play(); }
    oneShot = state; return true;
  }

  function update(dt, {moving = false, sprint = false, aiming = false, aimBlend = 0, lookX = 0, lookY = 0, drop = 0} = {}) {
    time += dt;
    if (!oneShot) fadeTo(aiming && actions.aim ? 'aim' : moving && sprint && actions.sprint ? 'sprint' : moving && actions.walk ? 'walk' : 'idle');
    mixer.update(dt);

    kick = Math.max(0, kick - dt * 6);
    flashClock -= dt; flash.visible = flashClock > 0;
    if (flash.visible) flash.material.rotation = Math.random() * Math.PI;
    // Balanço: a arma atrasa um pouco em relação à câmera e "respira" parada.
    swayX += (THREE.MathUtils.clamp(-lookX * .0006, -.03, .03) - swayX) * Math.min(1, dt * 8);
    swayY += (THREE.MathUtils.clamp(lookY * .0006, -.03, .03) - swayY) * Math.min(1, dt * 8);
    const hip = 1 - aimBlend, running = sprint && moving ? 1 : 0, speed = running ? 13 : 9;
    const bobAmp = moving ? (running ? .014 : .007) * (1 - .8 * aimBlend) : 0;
    const bobX = Math.sin(time * speed * .5) * bobAmp, bobY = -Math.abs(Math.sin(time * speed * .5)) * bobAmp;
    const breathe = Math.sin(time * 1.4) * .0018 * hip;

    let reloadLift = 0;
    if (reloadClock >= 0) {
      reloadClock += dt; const p = Math.min(1, reloadClock / reloadDuration);
      reloadLift = Math.sin(p * Math.PI);
      if (magazine) {
        // Carregador desce e some na primeira metade; volta na segunda.
        const out = p < .5 ? p / .5 : 1 - (p - .5) / .5;
        magazine.position.copy(magazineHome); magazine.position.y -= .22 * Math.min(1, out * 1.6);
        magazine.visible = out < .9;
      }
      if (p >= 1) { reloadClock = -1; if (magazine) { magazine.position.copy(magazineHome); magazine.visible = true; } }
    }

    root.position.lerpVectors(home, aim, aimBlend);
    root.position.x += swayX * hip + bobX;
    root.position.y += swayY * hip + bobY + breathe - drop * .5 * hip - reloadLift * .05;
    root.position.z += kick * .035;
    root.rotation.set(kick * .045 + reloadLift * .28 - .12 * running * hip, swayX * 1.5 + .35 * running * hip, -.35 * reloadLift + bobX * 2);
  }

  // Luz do mundo -> cena da arma (direção do sol, cores do céu e o mapa de ambiente).
  const sunDir = new THREE.Vector3(), worldQuat = new THREE.Quaternion();
  function syncLighting(world, worldCamera, {sun, hemi: worldHemi} = {}) {
    scene.environment = world.environment || null;
    if (sun) {
      // A câmera da arma não gira; a direção do sol vai para o espaço da câmera do mundo.
      sunDir.copy(sun.position).sub(sun.target.position).normalize();
      worldQuat.copy(worldCamera.getWorldQuaternion(worldQuat)).invert();
      key.position.copy(sunDir.applyQuaternion(worldQuat)); key.target.position.set(0, 0, 0);
      key.color.copy(sun.color); key.intensity = sun.intensity * .8;
    }
    if (worldHemi) { hemi.color.copy(worldHemi.color); hemi.groundColor.copy(worldHemi.groundColor); hemi.intensity = worldHemi.intensity; }
  }

  function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }

  if (actions.draw) trigger('draw'); else fadeTo('idle');
  return {scene, camera, root, rig, weapon, mixer, trigger, update, syncLighting, resize, muzzle,
    clipNames: Object.keys(actions), basePose, hasWeapon, magazine};
}

function isDescendant(object, ancestor) {
  for (let o = object.parent; o; o = o.parent) if (o === ancestor) return true;
  return false;
}
