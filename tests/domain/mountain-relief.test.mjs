import assert from 'node:assert/strict';
import {MOUNTAIN_CHAINS, MOUNTAIN_LOWLANDS, mountainHeightAt} from '../../prototype/world/mountain-relief.js';

const peaks = MOUNTAIN_CHAINS.flatMap(chain => chain.peaks.map(peak => ({chain: chain.id, ...peak})));
assert.ok(MOUNTAIN_CHAINS.length >= 4, 'o relevo precisa de várias cadeias de montanhas');
assert.ok(peaks.length >= 20, `esperados pelo menos 20 picos; encontrados ${peaks.length}`);
assert.ok(MOUNTAIN_LOWLANDS.length >= 8, 'assentamentos e infraestrutura precisam de áreas baixas protegidas');
assert.equal(new Set(MOUNTAIN_CHAINS.map(chain => chain.id)).size, MOUNTAIN_CHAINS.length, 'ids das cadeias devem ser únicos');

for (const chain of MOUNTAIN_CHAINS) {
  assert.ok(chain.spine.length >= 3, `${chain.id}: crista muito curta`);
  assert.ok(chain.width >= 250 && chain.width <= 1000, `${chain.id}: largura de crista fora da faixa`);
  for (const point of chain.spine) {
    assert.ok(point[0] >= 0 && point[0] <= 10000 && point[1] >= 0 && point[1] <= 10000, `${chain.id}: ponto fora do mapa`);
  }
  for (const peak of chain.peaks) {
    assert.ok(peak.x >= 0 && peak.x <= 10000 && peak.z >= 0 && peak.z <= 10000, `${chain.id}: pico fora do mapa`);
    assert.ok(peak.height > 0 && peak.rx > 0 && peak.rz > 0, `${chain.id}: pico inválido`);
    const height = mountainHeightAt(peak.x, peak.z);
    assert.ok(Number.isFinite(height) && height > 20, `${chain.id}: pico sem elevação útil (${height})`);
    assert.equal(height, mountainHeightAt(peak.x, peak.z), `${chain.id}: terreno não é determinístico`);
  }
}

for (const zone of MOUNTAIN_LOWLANDS) {
  const atCenter = mountainHeightAt(zone.x, zone.z);
  const outside = mountainHeightAt(zone.x + zone.radius * 1.2, zone.z);
  assert.ok(atCenter < outside, `${zone.id}: centro protegido não está mais baixo que a borda`);
}

assert.ok(mountainHeightAt(2650, 7700) > 180, 'Serra do Vigia deve ter um cume destacado');
assert.ok(mountainHeightAt(4300, 9360) > 180, 'a crista norte deve ter cumes altos');
assert.ok(mountainHeightAt(8830, 8460) > 180, 'a Serra do Cedro deve ter cumes altos');
assert.equal(mountainHeightAt(-1, 3000), 0, 'fora do mapa não deve criar relevo');
assert.equal(mountainHeightAt(Number.NaN, 3000), 0, 'entrada inválida deve ser segura');

for (let z = 0; z <= 10000; z += 250) {
  for (let x = 0; x <= 10000; x += 250) {
    const height = mountainHeightAt(x, z);
    assert.ok(Number.isFinite(height) && height >= 0 && height < 400, `altura inválida em ${x},${z}: ${height}`);
  }
}

console.log(`mountain-relief: PASS (${MOUNTAIN_CHAINS.length} cadeias, ${peaks.length} picos, ${MOUNTAIN_LOWLANDS.length} áreas protegidas)`);
