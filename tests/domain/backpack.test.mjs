import assert from 'node:assert/strict';
import {createBackpack, WEAPON_AMMO} from '../../prototype/inventory/backpack.js';

const ids = Object.keys(WEAPON_AMMO);
const catalog = Object.fromEntries(ids.map(id => [id, {id, capacity: id === 'lmg' ? 75 : id === 'mosin' ? 5 : 10, slotType: ['pistol', 'beretta92', 'g17', 'service_pistol'].includes(id) ? 'sidearm' : 'primary'}]));
const optics = {holo: {}, reddot: {}, x2: {}, x3: {}, x4: {}, x6: {}, x8: {}};
const inv = createBackpack({catalog, optics});
inv.resetKit();

// 1. Kit completo: 3 armas nos slots, 16 na mochila, 7 miras.
assert.equal(Object.values(inv.slots).filter(Boolean).length, 3);
assert.equal(inv.items.filter(it => it.kind === 'weapon').length, ids.length - 3, 'todas as armas cabem');
assert.equal(inv.items.filter(it => it.kind === 'optic').length, 7, 'todas as miras cabem');
const magFed = ids.filter(id => WEAPON_AMMO[id].feed === 'mag').length;
assert.equal(inv.items.filter(it => it.kind === 'mag').length, magFed * 2, 'carregadores reserva cabem');

// 2. Nada se sobrepõe nem sai do módulo.
function checkOverlap() {
  for (const c of inv.containers) {
    const grid = new Set();
    for (const it of inv.items.filter(it => it.container === c.id)) {
      assert.ok(it.x >= 0 && it.y >= 0 && it.x + it.w <= c.w && it.y + it.h <= c.h, 'dentro do módulo');
      for (let y = it.y; y < it.y + it.h; y++) for (let x = it.x; x < it.x + it.w; x++) {
        const k = x + ',' + y; assert.ok(!grid.has(k), 'sem sobreposição em ' + c.id); grid.add(k);
      }
    }
  }
}
checkOverlap();

// 3. Largar e pegar de volta.
const w = inv.items.find(it => it.kind === 'weapon');
const out = inv.takeOut(w.uid);
assert.ok(!inv.items.includes(out));
assert.ok(inv.putBack(out));
checkOverlap();

// 5. Munição: arma de carregador. Esvazia a arma e os carregadores cheios; R falha até encher.
inv.setRounds('primary2', 0); // AKM
for (const m of inv.compatibleMags('akm')) m.rounds = 0;
assert.equal(inv.reloadPlan('primary2').ok, false);
const empty = inv.compatibleMags('akm')[0];
const before = inv.looseAmmo('762x39');
let got = 0; while (inv.fillMagStep(empty.uid, 1)) got++;
assert.equal(empty.rounds, 10);
assert.equal(inv.looseAmmo('762x39'), before - 10);
assert.ok(inv.reloadPlan('primary2').ok);
inv.performReload('primary2');
assert.equal(inv.roundsIn('primary2'), 10);
assert.equal(inv.compatibleMags('akm').length, 2, 'carregador vazio voltou para a mochila');
checkOverlap();

// Carga interna: Mosin pega cartuchos soltos.
inv.setRounds('primary1', 0);
const loose = inv.looseAmmo('762x54');
inv.performReload('primary1');
assert.equal(inv.roundsIn('primary1'), 5);
assert.equal(inv.looseAmmo('762x54'), loose - 5);

// 6. Mira: acopla e tira.
const holo = inv.items.find(it => it.kind === 'optic' && it.ref === 'holo');
assert.ok(inv.attachOptic({slot: 'primary2'}, holo.uid));
assert.ok(!inv.items.includes(holo));
assert.ok(inv.detachOptic({slot: 'primary2'}));
assert.ok(inv.items.includes(holo));

// Slot: pistola não entra em principal.
const pistol = inv.items.find(it => it.kind === 'weapon' && it.ref === 'beretta92');
assert.equal(inv.equip(pistol.uid, 'primary1'), false);
assert.ok(inv.equip(pistol.uid, 'sidearm'));
assert.equal(inv.slots.sidearm.ref, 'beretta92');
assert.ok(inv.items.some(it => it.ref === 'g17'), 'G17 voltou para a grade');
checkOverlap();

// 4. Reset restaura o kit.
inv.takeOut({slot: 'primary1'});
inv.resetKit();
assert.equal(inv.slots.primary1.ref, 'mosin');

// 5. Cartucho a cartucho: Mosin vazia recebe 1 bala por vez das soltas; não passa da capacidade.
inv.setRounds('primary1', 0);
const loose0 = inv.looseAmmo('762x54');
assert.equal(inv.loadRounds('primary1', 1), 1);
assert.equal(inv.roundsIn('primary1'), 1);
assert.equal(inv.looseAmmo('762x54'), loose0 - 1);
assert.equal(inv.loadRounds('primary1', 99), 4, 'para na capacidade (5)');
assert.equal(inv.loadRounds('primary1', 1), 0, 'cheia');
assert.equal(inv.loadRounds('primary2', 1), 0, 'AKM usa carregador, não cartucho a cartucho');
inv.resetKit();
const free = inv.containers.filter(c => c.group === 'backpack').reduce((s, c) => s + c.w * c.h, 0) - inv.items.filter(it => it.container?.startsWith('mochila')).reduce((s, it) => s + it.w * it.h, 0);
console.log('backpack ok · células livres na mochila:', free);
