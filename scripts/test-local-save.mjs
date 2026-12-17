#!/usr/bin/env node
import assert from 'node:assert/strict';
import {createLocalSave, SAVE_KEY, SAVE_BACKUP_KEY} from '../prototype/local-save.js';

const data = new Map();
const storage = {
  getItem: key => data.get(key) ?? null,
  setItem: (key, value) => data.set(key, String(value)),
  removeItem: key => data.delete(key)
};

// Escrita legada: alterar apenas ammoReserve ainda deve atualizar a arma equipada.
const first = createLocalSave(storage);
first.load();
first.update(state => { state.player.inventory.ammoReserve = 37; });
assert.equal(first.get().player.inventory.weaponAmmo.mosin.reserve, 37, 'compatibilidade legada não sincronizou weaponAmmo');

const second = createLocalSave(storage);
second.load();
second.update(state => { state.player.inventory.ammoReserve = 42; });
assert.equal(data.has(SAVE_BACKUP_KEY), true, 'backup não foi criado');
data.set(SAVE_KEY, '{corrompido');
assert.equal(createLocalSave(storage).load().player.inventory.ammoReserve, 37, 'backup não restaurou o estado anterior');
assert.equal(createLocalSave(storage).load().player.inventory.weaponAmmo.mosin.reserve, 37, 'backup restaurou duas fontes divergentes');

data.set(SAVE_BACKUP_KEY, '{corrompido');
assert.equal(createLocalSave(storage).load().player.inventory.ammoReserve, 20, 'fallback novo não foi aplicado');

// Escrita canônica: weaponAmmo vence quando somente o bloco novo é alterado.
data.clear();
const canonical = createLocalSave(storage);
canonical.load();
canonical.update(state => { state.player.inventory.weaponAmmo.mosin.reserve = 33; });
const canonicalState = createLocalSave(storage).load();
assert.equal(canonicalState.player.inventory.weaponAmmo.mosin.reserve, 33, 'reserva canônica não foi preservada');
assert.equal(canonicalState.player.inventory.ammoReserve, 33, 'reflexo legado não acompanhou a reserva canônica');

// Migração de save antigo sem weaponAmmo e limites de munição.
const legacy = {
  version: 1,
  player: {
    inventory: {
      equippedWeapon: 'pistol',
      weapons: ['mosin', 'romero', 'pistol'],
      weaponSlots: {primary1: 'mosin', primary2: 'romero', sidearm: 'pistol'},
      ammoReserve: 77,
      items: []
    }
  }
};
data.set(SAVE_KEY, JSON.stringify(legacy));
data.delete(SAVE_BACKUP_KEY);
const migrated = createLocalSave(storage).load();
assert.equal(migrated.player.inventory.weaponAmmo.pistol.reserve, 77, 'save antigo não migrou ammoReserve para a arma equipada');
assert.deepEqual(migrated.player.inventory.weaponSlots, {primary1: 'mosin', primary2: 'romero', sidearm: 'pistol'}, 'slots válidos não foram preservados');
assert.equal(migrated.player.inventory.weaponAmmo.pistol.magazine, 12, 'carregador padrão da pistola foi perdido');

const bounded = createLocalSave(storage);
bounded.replace({
  ...legacy,
  player: {inventory: {
    equippedWeapon: 'mosin', weapons: ['mosin'],
    weaponAmmo: {mosin: {magazine: 999, reserve: -8}}, ammoReserve: 40, items: []
  }}
});
const boundedState = bounded.load();
assert.equal(boundedState.player.inventory.weaponAmmo.mosin.magazine, 5, 'carregador acima da capacidade não foi limitado');
assert.equal(boundedState.player.inventory.weaponAmmo.mosin.reserve, 0, 'reserva negativa não foi limitada');

// Slots duplicados devem ser resolvidos em ordem determinística e continuar coerentes com weapons.
const duplicateSlots = createLocalSave(storage);
duplicateSlots.replace({
  version: 1,
  player: {inventory: {
    equippedWeapon: 'pistol',
    weapons: ['pistol'],
    weaponSlots: {primary1: 'mosin', primary2: 'mosin', sidearm: 'pistol'},
    weaponAmmo: {mosin: {magazine: 4, reserve: 10}, pistol: {magazine: 6, reserve: 20}},
    ammoReserve: 20,
    items: []
  }}
});
const duplicateState = duplicateSlots.get();
assert.deepEqual(duplicateState.player.inventory.weaponSlots, {primary1: 'mosin', primary2: null, sidearm: 'pistol'}, 'slots duplicados não foram resolvidos');
assert.ok(duplicateState.player.inventory.weapons.includes('mosin'), 'arma atribuída ao slot não foi preservada na lista');

// Autosave/flush e storage indisponível.
const scheduled = createLocalSave(storage);
scheduled.load();
scheduled.update(state => { state.player.inventory.ammoReserve = 51; });
scheduled.schedulePersist(5);
scheduled.schedulePersist(5);
assert.equal(scheduled.flush(), true, 'flush do autosave falhou');
assert.equal(createLocalSave(storage).load().player.inventory.ammoReserve, 51, 'autosave não persistiu estado');
scheduled.dispose();
const unavailable = createLocalSave(null);
assert.equal(unavailable.persist(), false, 'storage indisponível deveria falhar');
assert.equal(unavailable.lastPersistOk(), false, 'falha de persistência não foi registrada');
console.log('test-local-save: PASS');
