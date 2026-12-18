import * as THREE from 'three';

// Portas dos mapas do Blender.
//
// O Blender exporta as paredes como caixas COL_ separadas, deixando o vão da porta
// aberto e uma verga (caixa baixa e fina) por cima. Aqui cada verga sem peitoril
// embaixo e com parede alta dos dois lados vira uma porta: uma folha de madeira
// com dobradiça numa ponta, que abre para dentro da casa, e uma colisão que só
// existe enquanto ela está fechada. O vão da colisão das paredes ao lado também é
// alargado um pouco, para o jogador passar sem enroscar no batente.

const DOOR_MIN = .7, DOOR_MAX = 1.8;      // largura do vão (m)
const OPEN_ANGLE = 1.5;                   // rad
const JAMB_CLEARANCE = .15;               // m tirados de cada parede ao lado do vão
const doorState = new Map();              // aberta/fechada sobrevive ao bloco sair e voltar

function isThin(c) { return Math.min(c.w, c.d) < .5; }
function length(c) { return Math.max(c.w, c.d); }
function axisOf(c) {
  // Direção do comprimento no mundo: o eixo X local do cubo girado em Y.
  const cos = c.yaw ? c.cos : 1, sin = c.yaw ? c.sin : 0;
  return c.w >= c.d ? {x: cos, z: -sin} : {x: sin, z: cos};
}
function local(c, x, z) {
  const dx = x - c.x, dz = z - c.z, cos = c.yaw ? c.cos : 1, sin = c.yaw ? c.sin : 0;
  return {u: dx * cos - dz * sin, v: dx * sin + dz * cos};
}
function contains(c, x, z, pad = 0) { const p = local(c, x, z); return Math.abs(p.u) <= c.w / 2 + pad && Math.abs(p.v) <= c.d / 2 + pad; }
function parallel(a, b) { const da = axisOf(a), db = axisOf(b); return Math.abs(da.x * db.z - da.z * db.x) < .1; }

// Encontra as portas entre as colisões de um bloco e devolve as especificações
// (sem malha). Também alarga a colisão das paredes ao lado de cada vão.
export function detectDoors(colliders) {
  const doors = [];
  for (const header of colliders) {
    if (!isThin(header) || header.h > 1.3) continue;
    const width = length(header);
    if (width < DOOR_MIN || width > DOOR_MAX) continue;
    const dir = axisOf(header), side = [];
    for (const s of [-1, 1]) {
      const px = header.x + dir.x * s * (width / 2 + .15), pz = header.z + dir.z * s * (width / 2 + .15);
      const wall = colliders.find(c => c !== header && isThin(c) && c.h >= 1.9 && c.y <= header.y - 1.7 && parallel(c, header) && contains(c, px, pz, .05));
      if (wall) side.push(wall);
    }
    if (side.length !== 2) continue;
    // Parede inteira embaixo (ex.: peitoril de janela do andar de cima sobre parede cheia): não é porta.
    if (side.some(w => contains(w, header.x, header.z, -.02))) continue;
    const bottom = Math.min(side[0].y, side[1].y), height = header.y - bottom;
    if (height < 1.8 || height > 3.2) continue;
    // Janela tem peitoril embaixo da verga; porta não.
    const sill = colliders.some(c => c !== header && !side.includes(c) && isThin(c) && c.y + c.h > bottom + .45 && c.y < header.y - .2 && contains(c, header.x, header.z, -.02));
    if (sill) continue;
    // Para que lado é dentro: o lado em que há piso de construção.
    const normal = {x: -dir.z, z: dir.x};
    const floorAt = (s) => colliders.some(c => !isThin(c) && c.h < .8 && Math.abs(c.y + c.h - bottom) < .35 && contains(c, header.x + normal.x * s * 1.2, header.z + normal.z * s * 1.2));
    const inside = floorAt(1) ? 1 : floorAt(-1) ? -1 : 1;
    const yaw = Math.atan2(-dir.z, dir.x);
    doors.push({id: header.name, x: header.x, z: header.z, y: bottom, width, height, yaw, inside, thickness: Math.min(header.w, header.d)});
    for (const wall of side) widenJamb(wall, header);
  }
  return doors;
}

function widenJamb(wall, header) {
  if (wall.jambWidened || length(wall) < .6) return;
  const dir = axisOf(wall), along = (header.x - wall.x) * dir.x + (header.z - wall.z) * dir.z;
  const shift = -Math.sign(along) * JAMB_CLEARANCE / 2;
  wall.x += dir.x * shift; wall.z += dir.z * shift;
  if (wall.w >= wall.d) wall.w -= JAMB_CLEARANCE; else wall.d -= JAMB_CLEARANCE;
  wall.jambWidened = true;
}

let doorMaterial = null, handleMaterial = null;
function materials(textureUrl) {
  if (!doorMaterial) {
    const map = textureUrl ? new THREE.TextureLoader().load(textureUrl) : null;
    if (map) { map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4; }
    doorMaterial = new THREE.MeshStandardMaterial({map, color: map ? 0xffffff : 0x6b5138, roughness: .85, metalness: 0});
    handleMaterial = new THREE.MeshStandardMaterial({color: 0x8a8a84, roughness: .35, metalness: .8});
    // Compartilhados entre blocos: o descarte do bloco não pode liberá-los.
    doorMaterial.userData.shared = handleMaterial.userData.shared = true;
  }
  return {door: doorMaterial, handle: handleMaterial};
}

// Cria a malha e a colisão de cada porta dentro do grupo do bloco.
export function buildDoors(specs, group, chunkId, textureUrl) {
  const mats = materials(textureUrl);
  const doors = [], colliders = [];
  for (const spec of specs) {
    const w = spec.width - .05, h = spec.height - .04, t = .05;
    const frame = new THREE.Group();
    frame.name = 'porta ' + spec.id;
    // Dobradiça na ponta "esquerda" do vão (−X local); a folha cresce para +X.
    const cos = Math.cos(spec.yaw), sin = Math.sin(spec.yaw);
    frame.position.set(spec.x - cos * spec.width / 2 + cos * .025, spec.y + .02, spec.z + sin * spec.width / 2 - sin * .025);
    frame.rotation.y = spec.yaw;
    const hinge = new THREE.Group(); frame.add(hinge);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mats.door);
    panel.position.set(w / 2, h / 2, 0); panel.castShadow = true; panel.receiveShadow = true;
    // Escala a UV para a madeira não esticar: ~1 repetição por metro.
    const uv = panel.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    hinge.add(panel);
    for (const s of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), mats.handle);
      knob.position.set(w - .09, 1.0, s * (t / 2 + .03)); hinge.add(knob);
    }
    group.add(frame);
    const collider = {x: spec.x, z: spec.z, w: spec.width, d: Math.max(.12, spec.thickness * .6), y: spec.y, h: spec.height,
      chunkId, mapChunk: true, door: true, name: 'PORTA_' + spec.id};
    if (Math.abs(sin) > 1e-3) { collider.yaw = spec.yaw; collider.cos = cos; collider.sin = sin; }
    const open = doorState.get(spec.id) === true;
    // Abre para dentro: girar −θ leva a folha para o +Z local (o lado "dentro" quando inside > 0).
    const place = (/^COL_-?\d+_-?\d+_([a-zà-ú]+)/i.exec(spec.id)?.[1] || 'construção').toUpperCase();
    const door = {id: spec.id, name: place, prompt: 'Abrir porta', group: hinge, collider,
      closedRotation: 0, openRotation: spec.inside > 0 ? -OPEN_ANGLE : OPEN_ANGLE, mapDoor: true,
      // O estado fica guardado por porta, para o bloco sair e voltar com a porta como estava.
      get open() { return doorState.get(spec.id) === true; },
      set open(value) { doorState.set(spec.id, !!value); }};
    hinge.rotation.y = open ? door.openRotation : 0; collider.active = !open;
    doors.push(door); colliders.push(collider);
  }
  return {doors, colliders};
}

