import assert from 'node:assert/strict';
import {foundationNeighborCandidates, footprintsOverlap, intersectRayWithHeightfield, selectFoundationNeighborCandidate} from '../../prototype/build-placement.js';

const base = {x: 0, z: 0, width: 4, depth: 4, rotation: 0};
const forwardNeighbors = foundationNeighborCandidates(base, {x: 0, z: -1});
assert.equal(forwardNeighbors.length, 4);
assert.deepEqual({x: forwardNeighbors[0].x, z: forwardNeighbors[0].z}, {x: 0, z: -4}, 'primeiro candidato deve ficar à frente e encostado');
assert.equal(new Set(forwardNeighbors.map(candidate => `${candidate.x},${candidate.z}`)).size, 4, 'candidatos adjacentes devem ser distintos');
assert.ok(Math.abs(Math.hypot(forwardNeighbors[0].x, forwardNeighbors[0].z) - 4) < 1e-9, 'o centro vizinho deve ficar a uma largura de fundação');
const nextOpen = selectFoundationNeighborCandidate(base, {x: 0, z: -1}, candidate => candidate.direction === 'west');
assert.equal(nextOpen.direction, 'west', 'o próximo preview deve ignorar os lados ocupados e escolher uma vaga válida');
assert.equal(nextOpen.valid, true);
const noOpenSide = selectFoundationNeighborCandidate(base, {x: 0, z: -1}, () => false);
assert.equal(noOpenSide.valid, false, 'se os quatro lados estiverem ocupados, nenhum candidato deve parecer válido');
const rotated = foundationNeighborCandidates({...base, rotation: Math.PI / 2}, {x: 0, z: -1});
assert.ok(Math.abs(rotated[0].x) < 1e-9 && Math.abs(rotated[0].z + 4) < 1e-9, 'rotação de 90 graus deve manter o encaixe alinhado ao retículo');

const touching = {x: 4, z: 0, width: 4, depth: 4, rotation: 0};
assert.equal(footprintsOverlap(base, touching), false, 'fundações que só compartilham uma borda podem encostar');
assert.equal(footprintsOverlap(base, {...touching, x: 3.9}), true, 'sobreposição física de 10 cm deve continuar inválida');
assert.equal(footprintsOverlap(base, {...touching, x: 3.99}), false, 'a tolerância de contato deve absorver ruído numérico inferior a 2 cm');
assert.equal(footprintsOverlap(base, {x: 10, z: 0, width: 4, depth: 4}), false, 'peças distantes não se sobrepõem');

const rayHit = intersectRayWithHeightfield(
  {origin: {x: 0, y: 5, z: 0}, direction: {x: 0, y: -1, z: 0}},
  () => 0,
  12
);
assert.ok(rayHit, 'a mira descendente deve encontrar terreno plano');
assert.ok(Math.abs(rayHit.x) < 1e-9 && Math.abs(rayHit.y) < 1e-3 && Math.abs(rayHit.z) < 1e-9, 'a interseção deve preservar o ponto central do retículo');
assert.ok(Math.abs(rayHit.distance - 5) < 1e-3, 'a distância do ponto de mira deve ser real');
assert.equal(intersectRayWithHeightfield(
  {origin: {x: 0, y: 5, z: 0}, direction: {x: 0, y: 1, z: 0}},
  () => 0,
  12
), null, 'mira para o céu sem terreno elevado não deve inventar uma interseção');
console.log('build-placement: PASS');
