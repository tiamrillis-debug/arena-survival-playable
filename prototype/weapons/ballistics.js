// Física de disparo: projétil com tempo de voo e queda, mira trêmula com
// fôlego, energia (stamina) para correr, traçante e marcas de impacto.
// Especificação: docs/ESPEC_02_DISPARO_BALISTICA.md
//
// A parte de física (stepProjectile, zeroAngle, updateStamina, updateBreath,
// swayOffset) não usa three.js e é testada em tests/domain/ballistics.test.mjs.

export const GRAVITY = 9.81;
export const MAX_FLIGHT_TIME = 4;
export const MAX_FLIGHT_DISTANCE = 1500;
const SUBSTEP = 1 / 120;

// muzzle: velocidade de boca (m/s) · drag: perda por metro (v' = -drag·|v|·v)
// zero: distância em que o tiro cai no centro da mira (m)
// sway: amplitude (rad) e frequência (Hz) da oscilação com a mira aberta
const BY_TYPE = {
  'RIFLE DE PRECISÃO': {muzzle: 860, drag: 0.00095, zero: 100, sway: 0.0034, swayHz: 0.30},
  'FUZIL DE PRECISÃO': {muzzle: 830, drag: 0.00095, zero: 100, sway: 0.0034, swayHz: 0.30},
  'FUZIL DE BATALHA': {muzzle: 800, drag: 0.0011, zero: 100, sway: 0.0036, swayHz: 0.34},
  'FUZIL DE ASSALTO': {muzzle: 715, drag: 0.0013, zero: 100, sway: 0.0032, swayHz: 0.38},
  'FUZIL COMPACTO': {muzzle: 600, drag: 0.0016, zero: 50, sway: 0.003, swayHz: 0.4},
  CARABINA: {muzzle: 720, drag: 0.0013, zero: 100, sway: 0.003, swayHz: 0.38},
  METRALHADORA: {muzzle: 740, drag: 0.0012, zero: 100, sway: 0.004, swayHz: 0.3},
  'METRALHADORA LEVE': {muzzle: 740, drag: 0.0012, zero: 100, sway: 0.004, swayHz: 0.3},
  SUBMETRALHADORA: {muzzle: 390, drag: 0.0022, zero: 50, sway: 0.003, swayHz: 0.42},
  PISTOLA: {muzzle: 365, drag: 0.0024, zero: 25, sway: 0.0038, swayHz: 0.45},
  ESCOPETA: {muzzle: 420, drag: 0.004, zero: 25, sway: 0.0036, swayHz: 0.4}
};
const BY_ID = {
  mosin: {muzzle: 860},
  awm: {muzzle: 900, drag: 0.0008, sway: 0.0036, swayHz: 0.26},
  svd: {muzzle: 830},
  bolt_action: {muzzle: 850},
  akm: {muzzle: 715},
  m4: {muzzle: 880, drag: 0.0014, zero: 100},
  hk_g3: {muzzle: 800},
  beretta_pmx: {muzzle: 390},
  g17: {muzzle: 375},
  beretta92: {muzzle: 380}
};
const DEFAULT = {muzzle: 700, drag: 0.0013, zero: 100, sway: 0.0032, swayHz: 0.36};

export function ballisticsFor(profile = {}) {
  return {...DEFAULT, ...(BY_TYPE[profile.type] || {}), ...(BY_ID[profile.id] || {})};
}

// Avança um projétil {pos:[x,y,z], vel:[x,y,z]} por dt segundos (um subpasso).
export function stepProjectile(p, dt, drag, gravity = GRAVITY) {
  const [vx, vy, vz] = p.vel;
  const speed = Math.hypot(vx, vy, vz);
  const k = Math.max(0, 1 - drag * speed * dt);
  p.vel[0] = vx * k;
  p.vel[1] = vy * k - gravity * dt;
  p.vel[2] = vz * k;
  p.pos[0] += p.vel[0] * dt;
  p.pos[1] += p.vel[1] * dt;
  p.pos[2] += p.vel[2] * dt;
  return p;
}

// Simula um tiro horizontal a partir da origem e devolve a altura (m) e o
// tempo (s) quando o projétil atravessa a distância pedida.
export function flightAt(ball, distance, angle = 0) {
  const p = {pos: [0, 0, 0], vel: [Math.cos(angle) * ball.muzzle, Math.sin(angle) * ball.muzzle, 0]};
  let t = 0;
  while (p.pos[0] < distance && t < MAX_FLIGHT_TIME * 2) {
    const prevX = p.pos[0], prevY = p.pos[1];
    stepProjectile(p, SUBSTEP, ball.drag);
    t += SUBSTEP;
    if (p.pos[0] >= distance) {
      const f = (distance - prevX) / (p.pos[0] - prevX);
      return {drop: prevY + (p.pos[1] - prevY) * f, time: t - SUBSTEP * (1 - f), speed: Math.hypot(...p.vel)};
    }
  }
  return {drop: p.pos[1], time: t, speed: Math.hypot(...p.vel)};
}

// Ângulo (rad, para cima) entre a linha de visada e o cano para o tiro cair
// no centro da mira na distância de zeragem.
const zeroCache = new Map();
export function zeroAngle(ball) {
  const key = ball.muzzle + ':' + ball.drag + ':' + ball.zero;
  if (zeroCache.has(key)) return zeroCache.get(key);
  let angle = 0;
  for (let i = 0; i < 6; i++) angle -= flightAt(ball, ball.zero, angle).drop / ball.zero;
  zeroCache.set(key, angle);
  return angle;
}

// Dano proporcional à energia que sobrou (mínimo 45%).
export function damageScale(speed, muzzle) {
  const e = (speed / muzzle) ** 2;
  return Math.max(0.45, Math.min(1, 0.45 + 0.55 * e));
}

// Redução adicional por distância: cada calibre informa quando começa a cair,
// em que distância atinge o piso e qual é o dano mínimo permitido.
export function distanceDamageScale(distance, rule = {}) {
  const start = Math.max(0, Number(rule.start ?? 20));
  const end = Math.max(start + 1, Number(rule.end ?? 300));
  const minimum = Math.max(0.1, Math.min(1, Number(rule.minimum ?? 0.5)));
  if (distance <= start) return 1;
  return Math.max(minimum, 1 - (1 - minimum) * Math.min(1, (distance - start) / (end - start)));
}

// ---------- Energia (stamina) ----------
export const STAMINA = {max: 100, sprintCost: 11, jumpCost: 8, breathCost: 3, regenIdle: 14, regenMove: 8, regenDelay: 0.8, unlockAt: 25};

export function createStamina() {
  return {value: STAMINA.max, delay: 0, locked: false};
}

export function canSprint(s) {
  return !s.locked && s.value > 0;
}

export function spendStamina(s, amount) {
  s.value = Math.max(0, s.value - amount);
  s.delay = STAMINA.regenDelay;
  if (s.value <= 0) s.locked = true;
}

export function updateStamina(s, dt, {sprinting = false, moving = false, holdingBreath = false} = {}) {
  if (sprinting) spendStamina(s, STAMINA.sprintCost * dt);
  else if (holdingBreath) spendStamina(s, STAMINA.breathCost * dt);
  else if (s.delay > 0) s.delay = Math.max(0, s.delay - dt);
  else s.value = Math.min(STAMINA.max, s.value + (moving ? STAMINA.regenMove : STAMINA.regenIdle) * dt);
  if (s.locked && s.value >= STAMINA.unlockAt) s.locked = false;
  return s;
}

// ---------- Fôlego e mira trêmula ----------
export const BREATH = {hold: 4, recover: 3, exhausted: 2.5, heldFactor: 0.12, exhaustedFactor: 2.0};

export function createBreath() {
  return {value: 1, holding: false, exhausted: 0, factor: 1, time: Math.random() * 20};
}

export function updateBreath(b, dt, {wantHold = false, aiming = false} = {}) {
  b.time += dt;
  if (b.exhausted > 0) b.exhausted = Math.max(0, b.exhausted - dt);
  const canHold = aiming && wantHold && b.exhausted <= 0 && b.value > 0 && (b.holding || b.value > 0.2);
  b.holding = canHold;
  if (b.holding) {
    b.value = Math.max(0, b.value - dt / BREATH.hold);
    if (b.value <= 0) { b.holding = false; b.exhausted = BREATH.exhausted; }
  } else {
    b.value = Math.min(1, b.value + dt / BREATH.recover);
  }
  const target = b.holding ? BREATH.heldFactor : b.exhausted > 0 ? BREATH.exhaustedFactor : 1;
  b.factor += (target - b.factor) * Math.min(1, dt * (b.holding ? 7 : 3));
  return b;
}

// Oscilação suave (curva de Lissajous) em radianos: {pitch, yaw}.
export function swayOffset(b, ball, {crouching = false, moving = false, stamina = 100} = {}) {
  const tired = 1 + Math.max(0, (60 - stamina) / 60);
  const amp = ball.sway * b.factor * (crouching ? 0.6 : 1) * (moving ? 2.2 : 1) * tired;
  const w = b.time * Math.PI * 2 * ball.swayHz;
  return {
    yaw: amp * (Math.sin(w) * 0.75 + Math.sin(w * 2.3 + 1.1) * 0.25),
    pitch: amp * 0.8 * (Math.sin(w * 1.6 + 0.5) * 0.6 + Math.sin(w * 0.7 + 2.0) * 0.4)
  };
}

// ---------- Projéteis, traçantes e impactos (three.js) ----------
export function createShotSystem(THREE, scene, {groundY = () => -Infinity, onHit = () => {}, camera = null} = {}) {
  const projectiles = [];
  const raycaster = new THREE.Raycaster();
  const from = new THREE.Vector3(), dir = new THREE.Vector3();
  const MAX_DECALS = 80, MAX_PUFFS = 14, MAX_TRACERS = 24;

  const canvasTexture = draw => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const softDot = canvasTexture(g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.45, 'rgba(255,255,255,.55)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
  const holeTex = canvasTexture(g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(8,6,5,1)');
    r.addColorStop(0.22, 'rgba(14,11,9,.98)');
    r.addColorStop(0.34, 'rgba(60,52,44,.75)');
    r.addColorStop(0.6, 'rgba(40,34,30,.28)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(20,16,12,.55)'; g.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + Math.random() * .6, l = 12 + Math.random() * 14;
      g.beginPath(); g.moveTo(32 + Math.cos(a) * 7, 32 + Math.sin(a) * 7); g.lineTo(32 + Math.cos(a) * l, 32 + Math.sin(a) * l); g.stroke();
    }
  });

  // Traçante: linha fina (sempre 1 px, visível longe) + ponto brilhante na ponta.
  const tracerMat = new THREE.LineBasicMaterial({color: 0xffd38a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false});
  const headMat = new THREE.PointsMaterial({color: 0xffe2a8, size: 5, sizeAttenuation: false, map: softDot, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false});
  const tracerPool = [];
  function takeTracer() {
    let t = tracerPool.find(x => !x.inUse);
    if (!t) {
      if (tracerPool.length >= MAX_TRACERS) return null;
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const headGeo = new THREE.BufferGeometry();
      headGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
      const line = new THREE.Line(lineGeo, tracerMat), head = new THREE.Points(headGeo, headMat);
      for (const o of [line, head]) { o.frustumCulled = false; o.renderOrder = 5; o.userData.noBulletHit = true; }
      t = {line, head, inUse: false};
      tracerPool.push(t);
    }
    t.inUse = true;
    scene.add(t.line, t.head);
    t.line.visible = t.head.visible = false;
    return t;
  }
  function freeTracer(t) {
    if (!t) return;
    t.inUse = false;
    scene.remove(t.line, t.head);
  }

  // Poeira: um sprite que cresce e some + partículas que saltam do ponto.
  const puffs = [];
  function spawnPuff(point, normal, color, blood = false) {
    let p = puffs.find(x => x.life <= 0);
    if (!p) {
      if (puffs.length >= MAX_PUFFS) p = puffs.reduce((a, b) => (a.life < b.life ? a : b));
      else {
        const n = 16;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        const points = new THREE.Points(geo, new THREE.PointsMaterial({size: 0.07, map: softDot, transparent: true, depthWrite: false}));
        const cloud = new THREE.Sprite(new THREE.SpriteMaterial({map: softDot, transparent: true, depthWrite: false}));
        for (const o of [points, cloud]) { o.frustumCulled = false; o.userData.noBulletHit = true; }
        p = {points, cloud, vel: new Float32Array(n * 3), life: 0, max: 1, n};
        puffs.push(p);
      }
    }
    p.blood = blood;
    p.max = p.life = blood ? 0.45 : 0.9;
    const col = new THREE.Color(color);
    p.points.material.color.copy(col);
    p.cloud.material.color.copy(col).lerp(new THREE.Color(blood ? 0x5a0b08 : 0xb8ab94), 0.35);
    p.cloud.position.copy(point).addScaledVector(normal, 0.08);
    p.cloud.scale.setScalar(0.15);
    const pos = p.points.geometry.attributes.position.array;
    const side = new THREE.Vector3(), up = new THREE.Vector3();
    side.set(normal.y, normal.z, -normal.x).cross(normal).normalize();
    up.crossVectors(normal, side);
    for (let i = 0; i < p.n; i++) {
      pos[i * 3] = point.x; pos[i * 3 + 1] = point.y; pos[i * 3 + 2] = point.z;
      const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 2.2;
      const v = normal.clone().multiplyScalar(1.2 + Math.random() * 2.4)
        .addScaledVector(side, Math.cos(a) * s).addScaledVector(up, Math.sin(a) * s);
      p.vel[i * 3] = v.x; p.vel[i * 3 + 1] = v.y + (blood ? 0 : 0.8); p.vel[i * 3 + 2] = v.z;
    }
    p.points.geometry.attributes.position.needsUpdate = true;
    p.points.material.size = blood ? 0.05 : 0.07;
    scene.add(p.points, p.cloud);
  }
  function updatePuffs(dt) {
    for (const p of puffs) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { scene.remove(p.points, p.cloud); continue; }
      const f = 1 - p.life / p.max;
      const pos = p.points.geometry.attributes.position.array;
      for (let i = 0; i < p.n; i++) {
        p.vel[i * 3 + 1] -= (p.blood ? 9.8 : 4.5) * dt;
        for (let k = 0; k < 3; k++) { p.vel[i * 3 + k] *= 1 - Math.min(1, dt * 2.4); pos[i * 3 + k] += p.vel[i * 3 + k] * dt; }
      }
      p.points.geometry.attributes.position.needsUpdate = true;
      p.points.material.opacity = (1 - f) * 0.95;
      p.cloud.scale.setScalar((p.blood ? 0.25 : 0.3) + f * (p.blood ? 0.5 : 1.3));
      p.cloud.material.opacity = (1 - f) ** 1.6 * (p.blood ? 0.8 : 0.7);
      p.cloud.position.y += dt * (p.blood ? 0 : 0.35);
    }
  }

  // Marcas de tiro: ficam presas ao objeto atingido; as 80 mais recentes ficam.
  const decalGeo = new THREE.PlaneGeometry(1, 1);
  const decalMat = new THREE.MeshBasicMaterial({map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4});
  const decals = [];
  const tmpQ = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1);
  function spawnDecal(point, normal, object, size) {
    const d = new THREE.Mesh(decalGeo, decalMat);
    d.userData.noBulletHit = true;
    d.castShadow = d.receiveShadow = false;
    d.renderOrder = 2;
    d.position.copy(point).addScaledVector(normal, 0.004);
    d.quaternion.setFromUnitVectors(zAxis, normal);
    d.quaternion.multiply(tmpQ.setFromAxisAngle(zAxis, Math.random() * Math.PI * 2));
    d.scale.setScalar(size);
    scene.add(d);
    if (object && object.parent && !object.isSkinnedMesh) object.attach(d);
    decals.push(d);
    while (decals.length > MAX_DECALS) decals.shift().removeFromParent();
  }

  function surfaceColor(object) {
    const m = Array.isArray(object?.material) ? object.material[0] : object?.material;
    const c = new THREE.Color(0x8f8170);
    if (m?.color) c.copy(m.color).lerp(new THREE.Color(0xa89880), 0.45);
    return c;
  }

  // Dispara um projétil. origin/direction em Vector3 (direção normalizada).
  function fire({origin, direction, ball, damage, targets, muzzle = null, data = null}) {
    const p = {
      pos: [origin.x, origin.y, origin.z],
      vel: [direction.x * ball.muzzle, direction.y * ball.muzzle, direction.z * ball.muzzle],
      ball, damage, targets, data, age: 0, traveled: 0,
      muzzle: muzzle ? muzzle.clone() : new THREE.Vector3(),
      tail: [origin.x, origin.y, origin.z], tracer: null
    };
    projectiles.push(p);
    advance(p, 0);
    return p;
  }

  function finish(p) {
    freeTracer(p.tracer);
    const i = projectiles.indexOf(p);
    if (i >= 0) projectiles.splice(i, 1);
  }

  function impact(p, hit, normal) {
    const speed = Math.hypot(...p.vel);
    const result = onHit({hit, point: hit.point, normal, projectile: p, speed, damage: p.damage * damageScale(speed, p.ball.muzzle) * distanceDamageScale(p.traveled, p.data?.damageRule)}) || {};
    if (result.bot) spawnPuff(hit.point, normal, 0x8a1410, true);
    else {
      spawnPuff(hit.point, normal, surfaceColor(hit.object));
      spawnDecal(hit.point, normal, hit.object, 0.07 + Math.random() * 0.03);
    }
    finish(p);
  }


  // Grade espacial dos alvos (Fase 2): meshes estáticos entram em células de
  // 32 m pelo círculo envolvente; meshes que se movem (skinned, bots) e os
  // enormes (chão do bloco) ficam na lista sempre-testada, com rejeição barata
  // por esfera antes do raycast detalhado. A grade é refeita quando a lista
  // de alvos muda (cache invalidado por versão dos blocos no jogo).
  const targetGrids = new WeakMap();
  let targetStamp = 0;
  function buildTargetGrid(targets) {
    const cells = new Map(), always = [];
    for (const mesh of targets) {
      const geo = mesh.geometry;
      if (!geo) { always.push(mesh); continue; }
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const sphere = geo.boundingSphere;
      const e = mesh.matrixWorld.elements;
      const scale = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])) || 1;
      const cx = e[12] + sphere.center.x * scale, cz = e[14] + sphere.center.z * scale;
      const r = sphere.radius * scale;
      if (mesh.isSkinnedMesh || !(r <= 64)) { always.push(mesh); continue; }
      for (let i = Math.floor((cx - r) / 32); i <= Math.floor((cx + r) / 32); i++)
        for (let k = Math.floor((cz - r) / 32); k <= Math.floor((cz + r) / 32); k++) {
          const key = i + ',' + k;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(mesh);
        }
    }
    return {cells, always};
  }
  const nearOut = [];
  function targetsNearSegment(targets, from, to) {
    nearOut.length = 0;
    if (!targets.length) return nearOut;
    let grid = targetGrids.get(targets);
    if (!grid) { grid = buildTargetGrid(targets); targetGrids.set(targets, grid); }
    targetStamp++;
    const minX = Math.min(from.x, to[0]) - 1, maxX = Math.max(from.x, to[0]) + 1;
    const minZ = Math.min(from.z, to[2]) - 1, maxZ = Math.max(from.z, to[2]) + 1;
    for (let i = Math.floor(minX / 32); i <= Math.floor(maxX / 32); i++)
      for (let k = Math.floor(minZ / 32); k <= Math.floor(maxZ / 32); k++)
        for (const mesh of grid.cells.get(i + ',' + k) || [])
          if (mesh.userData.__bulletStamp !== targetStamp) { mesh.userData.__bulletStamp = targetStamp; nearOut.push(mesh); }
    for (const mesh of grid.always) {
      // Rejeição barata: esfera envolvente atual contra o segmento (XZ + Y).
      const geo = mesh.geometry;
      if (geo && !geo.boundingSphere) geo.computeBoundingSphere();
      const sphere = geo?.boundingSphere, e = mesh.matrixWorld.elements;
      if (sphere) {
        const scale = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])) || 1;
        const cx = e[12] + sphere.center.x * scale, cy = e[13] + sphere.center.y * scale, cz = e[14] + sphere.center.z * scale;
        const r = sphere.radius * scale + 1;
        if (cx < minX - r || cx > maxX + r || cz < minZ - r || cz > maxZ + r ||
            cy < Math.min(from.y, to[1]) - r || cy > Math.max(from.y, to[1]) + r) continue;
      }
      nearOut.push(mesh);
    }
    return nearOut;
  }

  // Avança um projétil dt segundos (0 = só o primeiro subpasso), testando colisão.
  function advance(p, dt) {
    // Alvos podem vir como função (cache do jogo invalidado por versão dos
    // blocos): projétil em voo enxerga bloco recém-carregado.
    const targets = typeof p.targets === 'function' ? p.targets() : p.targets;
    let remaining = Math.max(dt, SUBSTEP);
    while (remaining > 1e-6) {
      const h = Math.min(SUBSTEP, remaining);
      remaining -= h;
      from.set(p.pos[0], p.pos[1], p.pos[2]);
      stepProjectile(p, h, p.ball.drag);
      p.age += h;
      dir.set(p.pos[0] - from.x, p.pos[1] - from.y, p.pos[2] - from.z);
      const len = dir.length();
      p.traveled += len;
      dir.divideScalar(len || 1);
      raycaster.set(from, dir);
      raycaster.near = 0;
      raycaster.far = len;
      // Fase 2: só os alvos perto do segmento entram no raycast (grade
      // espacial); antes eram todos os meshes da cena, a 120 Hz por projétil.
      const nearTargets = targetsNearSegment(targets, from, p.pos);
      const hits = nearTargets.length ? raycaster.intersectObjects(nearTargets, false) : [];
      const hit = hits.find(x => !x.object.userData?.noBulletHit && x.object.visible !== false);
      if (hit) {
        const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
        if (n.dot(dir) > 0) n.negate();
        impact(p, hit, n);
        return false;
      }
      const g = groundY(p.pos[0], p.pos[2]);
      if (Number.isFinite(g) && p.pos[1] <= g) {
        // Interpola até o chão.
        const prevAbove = from.y - groundY(from.x, from.z);
        const f = prevAbove > 0 ? prevAbove / (prevAbove + (g - p.pos[1])) : 0;
        const point = from.clone().addScaledVector(dir, len * f);
        impact(p, {point, object: null}, new THREE.Vector3(0, 1, 0));
        return false;
      }
      if (p.age > MAX_FLIGHT_TIME || p.traveled > MAX_FLIGHT_DISTANCE) { finish(p); return false; }
    }
    return true;
  }

  function drawTracer(p) {
    if (!p.tracer) p.tracer = takeTracer();
    const t = p.tracer;
    if (!t) return;
    // O projétil sai do olho (linha de visada); o desenho sai do cano e
    // converge para a trajetória real nos primeiros metros.
    const blend = Math.max(0, 1 - p.traveled / 45);
    const hx = p.pos[0] + p.muzzle.x * blend, hy = p.pos[1] + p.muzzle.y * blend, hz = p.pos[2] + p.muzzle.z * blend;
    const speed = Math.hypot(...p.vel) || 1;
    const len = Math.min(p.traveled, speed * 0.018);
    const lp = t.line.geometry.attributes.position.array;
    lp[0] = hx - p.vel[0] / speed * len; lp[1] = hy - p.vel[1] / speed * len; lp[2] = hz - p.vel[2] / speed * len;
    lp[3] = hx; lp[4] = hy; lp[5] = hz;
    t.line.geometry.attributes.position.needsUpdate = true;
    const hp = t.head.geometry.attributes.position.array;
    hp[0] = hx; hp[1] = hy; hp[2] = hz;
    t.head.geometry.attributes.position.needsUpdate = true;
    t.line.visible = t.head.visible = true;
  }

  function update(dt) {
    for (const p of projectiles.slice()) {
      if (advance(p, dt)) drawTracer(p);
    }
    updatePuffs(dt);
  }

  function clear() {
    for (const p of projectiles.slice()) finish(p);
    for (const d of decals) d.removeFromParent();
    decals.length = 0;
    for (const p of puffs) { p.life = 0; scene.remove(p.points, p.cloud); }
  }

  return {fire, update, clear, spawnPuff, spawnDecal, get projectiles() { return projectiles; }, get decals() { return decals; }};
}
