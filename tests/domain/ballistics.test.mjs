import assert from 'node:assert/strict';
import {ballisticsFor, flightAt, zeroAngle, damageScale, createStamina, updateStamina, canSprint, spendStamina, STAMINA, createBreath, updateBreath, swayOffset, BREATH} from '../../prototype/weapons/ballistics.js';

const mosin = ballisticsFor({id: 'mosin', type: 'RIFLE DE PRECISÃO'});
const pistol = ballisticsFor({id: 'g17', type: 'PISTOLA'});
const z = zeroAngle(mosin);

// 1) tempo de voo cresce com a distância e depende da arma
const m300 = flightAt(mosin, 300, z), p50 = flightAt(pistol, 50, zeroAngle(pistol));
assert.ok(m300.time > 0.33 && m300.time < 0.48, `Mosin 300 m: ${m300.time.toFixed(3)} s`);
assert.ok(p50.time > 0.12 && p50.time < 0.18, `Pistola 50 m: ${p50.time.toFixed(3)} s`);
assert.ok(flightAt(mosin, 10, z).time < 1 / 60, 'alvo a 10 m é atingido no mesmo quadro');

// 2) queda: zero no centro a 100 m, abaixo depois
assert.ok(Math.abs(flightAt(mosin, 100, z).drop) < 0.005, 'zeragem 100 m');
assert.ok(flightAt(mosin, 50, z).drop > 0, 'antes do zero passa acima');
const d300 = -m300.drop, d500 = -flightAt(mosin, 500, z).drop;
assert.ok(d300 > 0.45 && d300 < 0.95, `queda 300 m: ${d300.toFixed(2)} m`);
assert.ok(d500 > 2.0 && d500 < 3.5, `queda 500 m: ${d500.toFixed(2)} m`);
const v500 = flightAt(mosin, 500, z).speed / mosin.muzzle;
assert.ok(v500 > 0.55 && v500 < 0.7, `velocidade a 500 m: ${(v500 * 100).toFixed(0)}%`);
assert.equal(damageScale(mosin.muzzle, mosin.muzzle), 1);
assert.ok(damageScale(100, mosin.muzzle) >= 0.45);

// 4) energia
const s = createStamina();
let t = 0;
while (canSprint(s) && t < 30) { updateStamina(s, 0.1, {sprinting: true}); t += 0.1; }
assert.ok(t > 8 && t < 10.5, `corrida dura ${t.toFixed(1)} s`);
assert.ok(s.locked);
for (let i = 0; i < 10; i++) updateStamina(s, 0.1);
assert.ok(!canSprint(s), 'travado até recuperar');
for (let i = 0; i < 40; i++) updateStamina(s, 0.1);
assert.ok(canSprint(s), 'destrava após recuperar');
spendStamina(s, STAMINA.jumpCost);

// 3) fôlego
const b = createBreath();
for (let i = 0; i < 30; i++) updateBreath(b, 0.05, {aiming: true});
const normal = Math.abs(swayOffset(b, mosin).yaw) + 1e-9;
for (let i = 0; i < 20; i++) updateBreath(b, 0.05, {aiming: true, wantHold: true});
assert.ok(b.holding && b.factor < 0.2, 'segurar o fôlego estabiliza');
for (let i = 0; i < 80; i++) updateBreath(b, 0.05, {aiming: true, wantHold: true});
assert.ok(!b.holding && b.exhausted > 0, `fôlego acaba após ${BREATH.hold}s`);
for (let i = 0; i < 20; i++) updateBreath(b, 0.05, {aiming: true, wantHold: true});
assert.ok(b.factor > 1.3, 'sem fôlego treme mais');
assert.ok(normal > 0);

console.log(`ballistics: PASS (Mosin 300 m: ${m300.time.toFixed(2)} s, queda ${d300.toFixed(2)} m · 500 m: queda ${d500.toFixed(2)} m, ${(v500 * 100).toFixed(0)}% vel · corrida ${t.toFixed(1)} s)`);
