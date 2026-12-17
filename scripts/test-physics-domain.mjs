#!/usr/bin/env node
import assert from 'node:assert/strict';
import {createObb, obbOverlap, circleIntersectsObb, resolveCircleObb, normalizeObbRotation, sweepPath} from '../prototype/physics/obb.js';
import {PHYSICS_VOLUMES, getPhysicsVolume} from '../prototype/physics/volumes.js';
import {validateStructure, connectStructureGraph} from '../prototype/physics/structure.js';
import {stepDoorRotation} from '../prototype/physics/door-motion.js';
import {classifyHitZone, calculateHitDamage} from '../prototype/physics/ballistics.js';
import {isWithinViewCone, updateTargetMemory} from '../prototype/physics/perception.js';

assert.equal(normalizeObbRotation(0), 0, 'rotação 0 deveria ser válida');
assert.equal(normalizeObbRotation(Math.PI / 2), Math.PI / 2, 'rotação 90 deveria ser válida');
assert.equal(normalizeObbRotation(Math.PI / 4), null, 'rotação inválida foi aceita');
assert.ok(Math.abs(stepDoorRotation(0, 1.2, .1) - .32) < 1e-12, 'porta não respeitou velocidade angular');
assert.equal(stepDoorRotation(1, 1.1, .25), 1.1, 'animação da porta ultrapassou o alvo');
assert.equal(stepDoorRotation(0, 1, -.1), 0, 'delta-time inválido moveu a porta');
assert.equal(stepDoorRotation(.4, NaN, .1), .4, 'alvo inválido corrompeu a rotação');
assert.equal(classifyHitZone(1.6), 'head', 'impacto alto não foi classificado como cabeça');
assert.equal(classifyHitZone(1.1), 'torso', 'impacto médio não foi classificado como torso');
assert.equal(classifyHitZone(.4), 'limb', 'impacto baixo não foi classificado como membro');
assert.equal(calculateHitDamage(100, 0, 'head', {start: 10, end: 100, minMultiplier: .5}), 200, 'multiplicador de cabeça incorreto');
assert.equal(calculateHitDamage(100, 100, 'torso', {start: 10, end: 100, minMultiplier: .5}), 50, 'dano mínimo por distância incorreto');
assert.ok(Math.abs(calculateHitDamage(100, 55, 'torso', {start: 10, end: 100, minMultiplier: .5}) - 75) < 1e-12, 'queda de dano não é linear');
assert.equal(calculateHitDamage(0, 20), 0, 'dano base inválido não foi neutralizado');
assert.equal(isWithinViewCone({x: 0, z: 0}, {x: 0, z: 10}, 0), true, 'alvo à frente ficou fora do campo de visão');
assert.equal(isWithinViewCone({x: 0, z: 0}, {x: 10, z: 0}, 0), false, 'alvo lateral fora do cone foi detectado');
assert.equal(isWithinViewCone({x: 0, z: 0}, {x: 0, z: -10}, 0), false, 'alvo atrás foi detectado');
assert.equal(isWithinViewCone({x: 0, z: 0}, {x: 10, z: 0}, Math.PI / 2), true, 'rotação do bot não orientou o cone');
assert.equal(isWithinViewCone({x: 2, z: 2}, {x: 2, z: 2}, 0), false, 'posição coincidente gerou direção inválida');
let targetMemory=updateTargetMemory(null,{x:4,z:5},true,0,3);
assert.deepEqual(targetMemory,{x:4,z:5,remaining:3},'bot não registrou a última posição observada');
targetMemory=updateTargetMemory(targetMemory,{x:9,z:10},false,1,3);
assert.deepEqual(targetMemory,{x:4,z:5,remaining:2},'bot atualizou posição sem visão ou não reduziu memória');
assert.equal(updateTargetMemory(targetMemory,{x:9,z:10},false,2,3),null,'memória do bot não expirou');
assert.equal(updateTargetMemory(null,{x:4,z:5},false,1,3),null,'bot ganhou memória sem ter observado o jogador');
const wall0 = createObb({x: 0, z: 0, width: 4, depth: .24, rotation: 0});
const wall90 = createObb({x: 0, z: 0, width: 4, depth: .24, rotation: Math.PI / 2});
const far = createObb({x: 5, z: 5, width: 1, depth: 1, rotation: 0});
assert.equal(obbOverlap(wall0, wall90), true, 'paredes cruzadas deveriam colidir');
assert.equal(obbOverlap(wall0, far), false, 'OBBs distantes não deveriam colidir');
assert.equal(circleIntersectsObb({x: 0, z: 1, radius: .42}, wall0), false, 'cápsula distante da parede foi bloqueada');
assert.equal(circleIntersectsObb({x: 0, z: .2, radius: .42}, wall0), true, 'cápsula atravessou a parede');
const embedded = resolveCircleObb({x: 0, z: 0, radius: .42}, wall0);
assert.equal(embedded.hit, true, 'penetração dentro da parede não foi detectada');
assert.ok(Math.hypot(embedded.x, embedded.z) > .4, 'resolução não retirou a cápsula da parede');
const rotatedEmbedded = resolveCircleObb({x: .1, z: .1, radius: .42}, wall90);
assert.equal(rotatedEmbedded.hit, true, 'penetração em OBB rotacionado não foi detectada');
assert.equal(circleIntersectsObb({x: rotatedEmbedded.x, z: rotatedEmbedded.z, radius: .42}, wall90, -.001), false, 'cápsula continuou dentro após resolução');

const obstacle = createObb({x: 2, z: 0, width: .4, depth: 4, rotation: 0});
const sweep = sweepPath({x: 0, z: 0}, {x: 4, z: 0}, {maxStep: .35, collides: point => circleIntersectsObb({...point, radius: .42}, obstacle)});
assert.equal(sweep.hit, true, 'deslocamento grande atravessou o obstáculo');
assert.ok(sweep.steps > 1, 'sweep não subdividiu o deslocamento');

for (const id of ['foundation', 'wall', 'doorWall', 'windowWall', 'door', 'window', 'stairs', 'roof', 'roofSloped', 'player', 'bot', 'vehicle']) {
  const volume = getPhysicsVolume(id);
  assert.ok(volume && Number.isFinite(volume.width) && Number.isFinite(volume.depth) && Number.isFinite(volume.height), `volume incompleto: ${id}`);
  for (const key of ['collider', 'supportSurface', 'walkable', 'coverValue', 'material']) assert.ok(key in volume, `campo ${key} ausente em ${id}`);
}
assert.equal(PHYSICS_VOLUMES.foundation.walkable, true, 'fundação deveria ser caminhável');

const foundation = {id: 'f1', pieceId: 'floor', connections: []};
const wall = {id: 'w1', pieceId: 'wall', connections: ['f1']};
const doorWall = {id: 'dw1', pieceId: 'doorWall', connections: ['f1']};
const door = {id: 'd1', pieceId: 'door', connections: ['dw1']};
const roof = {id: 'r1', pieceId: 'roof', connections: ['w1']};
const stair = {id: 's1', pieceId: 'stairs', connections: ['f1', 'f2']};
const upperFoundation = {id: 'f2', pieceId: 'floor', level: 1, connections: []};
assert.equal(validateStructure([foundation, wall, doorWall, door, roof]).valid, true, 'cadeia estrutural válida foi rejeitada');
assert.equal(validateStructure([foundation, {id: 'orphan-stair', pieceId: 'stairs', connections: ['f1']}]).valid, false, 'escada sem piso de destino foi aceita');
assert.equal(validateStructure([foundation, upperFoundation, stair]).valid, true, 'escada entre níveis foi rejeitada');
assert.equal(validateStructure([{id: 'orphan', pieceId: 'wall', connections: []}]).valid, false, 'parede órfã foi aceita');
assert.ok(validateStructure([{id: 'orphan-door', pieceId: 'door', connections: []}]).errors.some(error => error.code === 'door-without-door-wall'), 'porta sem parede não foi diagnosticada');
assert.ok(validateStructure([{id: 'orphan-roof', pieceId: 'roof', connections: []}]).errors.some(error => error.code === 'roof-without-wall'), 'teto sem suporte não foi diagnosticado');
const inferred = connectStructureGraph([{id: 'floor-1', pieceId: 'floor', x: 0, z: 0, level: 0}, {id: 'wall-1', pieceId: 'wall', x: 0, z: 2, level: 0}, {id: 'roof-1', pieceId: 'roof', x: 0, z: 2, level: 1}]);
assert.equal(validateStructure(inferred).valid, true, 'conexões espaciais não foram inferidas para o preset');
const inferredStair = connectStructureGraph([{id: 'lower', pieceId: 'floor', x: 0, z: 0, level: 0}, {id: 'upper', pieceId: 'floor', x: 0, z: 0, level: 1}, {id: 'stair', pieceId: 'stairs', x: 0, z: 0, level: 0}]);
assert.equal(validateStructure(inferredStair).valid, true, 'escada não recebeu pisos de origem e destino');
assert.equal(inferredStair.find(item => item.id === 'stair').connections.length, 2, 'escada não recebeu duas conexões');
console.log('test-physics-domain: PASS');
