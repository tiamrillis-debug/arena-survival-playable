import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BROAD_UPLANDS, MOUNTAIN_CHAINS, MOUNTAIN_LOWLANDS, MOUNTAIN_PASSES, mountainHeightAt, mountainLowlandFactorAt} from '../../prototype/world/mountain-relief.js';

const peaks = MOUNTAIN_CHAINS.flatMap(chain => chain.peaks.map(peak => ({chain: chain.id, ...peak})));
const previousWidths = new Map([
  ['serra-do-vigia', 560], ['crista-norte', 540], ['serra-do-cedro', 590],
  ['contrafortes-centrais', 660], ['colinas-do-leste', 500], ['colinas-da-ilha-sul', 520]
]);
assert.ok(MOUNTAIN_CHAINS.length >= 4, 'o relevo precisa de várias cadeias de montanhas');
assert.ok(peaks.length >= 30, `esperados pelo menos 30 picos; encontrados ${peaks.length}`);
assert.ok(MOUNTAIN_LOWLANDS.length >= 8, 'assentamentos e infraestrutura precisam de áreas baixas protegidas');
assert.ok(MOUNTAIN_PASSES.length >= 2, 'o relevo precisa preservar corredores entre montanhas');
assert.ok(BROAD_UPLANDS.length >= 4, 'cada ilha precisa ter uma elevação ampla que defina sua paisagem');
assert.deepEqual(new Set(MOUNTAIN_CHAINS.map(chain => chain.category)), new Set(['high', 'intermediate', 'rocky-outcrops']), 'faltam categorias de formações');
assert.equal(new Set(MOUNTAIN_CHAINS.map(chain => chain.id)).size, MOUNTAIN_CHAINS.length, 'ids das cadeias devem ser únicos');

for (const chain of MOUNTAIN_CHAINS) {
  assert.ok(chain.spine.length >= 3, `${chain.id}: crista muito curta`);
  assert.ok(chain.width >= 250 && chain.width <= 450, `${chain.id}: largura de crista fora da faixa estreita`);
  const reduction = 1 - chain.width / previousWidths.get(chain.id);
  assert.ok(reduction >= .35 && reduction <= .50, `${chain.id}: a largura mudou ${(reduction * 100).toFixed(1)}%, fora do alvo de 35–50%`);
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
  const atCenter = mountainLowlandFactorAt(zone.x, zone.z);
  const outside = mountainLowlandFactorAt(zone.x + zone.radius * 1.2, zone.z);
  assert.ok(atCenter < outside, `${zone.id}: centro protegido não está mais baixo que a borda`);
}

for (const mass of BROAD_UPLANDS) {
  assert.ok(mass.rx >= 600 && mass.rz >= 400, `${mass.id}: macroforma estreita demais para ser um morro dominante`);
  assert.ok(mountainHeightAt(mass.x, mass.z) >= 35, `${mass.id}: núcleo sem elevação útil`);
  assert.ok(mountainHeightAt(mass.x + mass.rx, mass.z) >= 25, `${mass.id}: encosta não se estende por uma área larga`);
}

for (const [x, z] of [[2650, 7700], [4300, 9360], [8830, 8460]]) {
  assert.ok(mountainHeightAt(x, z) >= 300, `cume principal em ${x},${z} precisa ultrapassar 300 m de contribuição`);
}

function halfHeightRadius(x, z) {
  const summit = mountainHeightAt(x, z), threshold = summit * .5;
  let radius = 0;
  for (let distance = 10; distance <= 1500; distance += 10) {
    if (mountainHeightAt(x + distance, z) <= threshold) { radius = distance; break; }
  }
  assert.ok(radius > 0, `não foi possível medir a meia largura do pico ${x},${z}`);
  return radius;
}
for (const [x, z] of [[2650, 7700], [4300, 9360], [8830, 8460]]) {
  assert.ok(halfHeightRadius(x, z) <= 260, `pico em ${x},${z} ainda está largo demais`);
}

for (const chain of MOUNTAIN_CHAINS) {
  for (let i = 0; i < chain.peaks.length - 1; i++) {
    const a = chain.peaks[i], b = chain.peaks[i + 1];
    const saddle = mountainHeightAt((a.x + b.x) / 2, (a.z + b.z) / 2);
    const lowerSummit = Math.min(mountainHeightAt(a.x, a.z), mountainHeightAt(b.x, b.z));
    assert.ok(saddle < lowerSummit * .82, `${chain.id}: falta um colo/vale entre os cumes ${i} e ${i + 1}`);
  }
}

assert.equal(mountainHeightAt(-1, 3000), 0, 'fora do mapa não deve criar relevo');
assert.equal(mountainHeightAt(Number.NaN, 3000), 0, 'entrada inválida deve ser segura');
for (let z = 0; z <= 10000; z += 250) {
  for (let x = 0; x <= 10000; x += 250) {
    const height = mountainHeightAt(x, z);
    assert.ok(Number.isFinite(height) && height >= 0 && height < 500, `altura inválida em ${x},${z}: ${height}`);
  }
}

const islandMap = readFileSync(new URL('../../prototype/island-map.js', import.meta.url), 'utf8');
const terrain = readFileSync(new URL('../../prototype/world/terrain.js', import.meta.url), 'utf8');
assert.match(islandMap, /const gaussian = \(x, z, cx, cz, rx, rz\)/, 'o mapa precisa fornecer a função gaussiana usada por bacias e vales');
assert.match(islandMap, /const southeastIsland = \[/, 'o blockout precisa ter três silhuetas de ilha');
assert.match(islandMap, /resolution:\s*640/, 'grade fina precisa continuar amostrando as encostas');
assert.match(islandMap, /clamp\(1\.2 \+ land \* 16 \+ mountain - basin \+ rolling, 0, 480\)/, 'o limite de elevação precisa preservar os novos picos');
assert.match(islandMap, /buildMinimapCanvas\(512, mapHeightAt/, 'minimapa precisa usar a mesma altura física/renderizada, incluindo as pontes');
assert.match(terrain, /const LOD_STEPS = \[1, 2, 4\]/, 'o LOD distante não pode reduzir os cumes a uma amostra de 125 m');
assert.match(terrain, /const LOD_DISTANCES = \[900, 2200\]/, 'o LOD de detalhe deve persistir até a distância de leitura dos cumes');
assert.match(terrain, /float rockW = clamp\(smoothstep\(\.16, \.31, slope[\s\S]*smoothstep\(190\.0, 285\.0, vTerrainWorld\.y\)/, 'encostas íngremes e cumes altos precisam transicionar para rocha');

console.log(`mountain-relief: PASS (${MOUNTAIN_CHAINS.length} cadeias, ${peaks.length} picos, ${MOUNTAIN_LOWLANDS.length} áreas protegidas, ${MOUNTAIN_PASSES.length} passes)`);
