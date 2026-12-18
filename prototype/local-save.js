const SAVE_KEY = 'arena-survival.local-save.v1';
const SAVE_BACKUP_KEY = 'arena-survival.local-save.v1.backup';
const SAVE_VERSION = 1;

function freshState() {
  return {
    version: SAVE_VERSION,
    settings: {quality: 'auto'},
    player: {
      inventory: {
        equippedWeapon: 'mosin',
        weapons: ['mosin'],
        weaponSlots: {primary1: 'mosin', primary2: null, sidearm: null},
        weaponAmmo: {mosin: {magazine: 5, reserve: 20}},
        ammoReserve: 20,
        items: []
      },
      deathRecords: [],
      lastSafeSpawn: {x: -300, z: -840},
      progress: {trainingCompleted: false}
    },
    world: {
      collectedLoot: [],
      defeatedBots: [],
      beds: [{id: 'bed-alpha', x: -300, z: -840, owned: true, lastUsedAt: 0}],
      vehicles: [{id: 'utility-01', x: -285, z: -820, yaw: 0, condition: 1}],
      corpses: [],
      // Móveis já vasculhados: id do ponto -> {t (quando), x, z, itens que sobraram}.
      vasculhados: {}
    }
  };
}

function normalizeState(value) {
  const base = freshState();
  if (!value || value.version !== SAVE_VERSION) return base;
  const player = value.player || {};
  const inventory = player.inventory || {};
  const validWeapons = new Set(['mosin', 'romero', 'pistol']);
  const weapons = Array.isArray(inventory.weapons) ? [...new Set(inventory.weapons.filter(v => typeof v === 'string' && validWeapons.has(v)))] : [...base.player.inventory.weapons];
  if (!weapons.includes('mosin')) weapons.unshift('mosin');
  const oldEquipped = typeof inventory.equippedWeapon === 'string' && validWeapons.has(inventory.equippedWeapon) ? inventory.equippedWeapon : 'mosin';
  const oldSlots = inventory.weaponSlots && typeof inventory.weaponSlots === 'object' ? inventory.weaponSlots : {};
  const weaponSlots = {
    primary1: validWeapons.has(oldSlots.primary1) ? oldSlots.primary1 : (oldEquipped !== 'pistol' ? oldEquipped : 'mosin'),
    primary2: validWeapons.has(oldSlots.primary2) && oldSlots.primary2 !== 'pistol' ? oldSlots.primary2 : null,
    sidearm: validWeapons.has(oldSlots.sidearm) && oldSlots.sidearm === 'pistol' ? oldSlots.sidearm : (oldEquipped === 'pistol' ? 'pistol' : null)
  };
  const assignedWeapons = new Set();
  for (const slot of ['primary1', 'primary2', 'sidearm']) {
    const weapon = weaponSlots[slot];
    if (!weapon || assignedWeapons.has(weapon)) weaponSlots[slot] = null;
    else assignedWeapons.add(weapon);
  }
  if (!weaponSlots.primary1) weaponSlots.primary1 = weapons.find(weapon => weapon !== 'pistol') || 'mosin';
  for (const weapon of Object.values(weaponSlots)) {
    if (weapon && !weapons.includes(weapon)) weapons.push(weapon);
  }
  const oldAmmo = inventory.weaponAmmo && typeof inventory.weaponAmmo === 'object' ? inventory.weaponAmmo : {};
  const legacyReserve = Number.isFinite(inventory.ammoReserve) ? Math.max(0, Math.min(120, Math.floor(inventory.ammoReserve))) : base.player.inventory.ammoReserve;
  const weaponAmmo = {
    mosin: {magazine: Number.isFinite(oldAmmo.mosin?.magazine) ? Math.max(0, Math.min(5, Math.floor(oldAmmo.mosin.magazine))) : 5, reserve: Number.isFinite(oldAmmo.mosin?.reserve) ? Math.max(0, Math.min(120, Math.floor(oldAmmo.mosin.reserve))) : legacyReserve},
    romero: {magazine: Number.isFinite(oldAmmo.romero?.magazine) ? Math.max(0, Math.min(2, Math.floor(oldAmmo.romero.magazine))) : 2, reserve: Number.isFinite(oldAmmo.romero?.reserve) ? Math.max(0, Math.min(40, Math.floor(oldAmmo.romero.reserve))) : 0},
    pistol: {magazine: Number.isFinite(oldAmmo.pistol?.magazine) ? Math.max(0, Math.min(12, Math.floor(oldAmmo.pistol.magazine))) : 12, reserve: Number.isFinite(oldAmmo.pistol?.reserve) ? Math.max(0, Math.min(180, Math.floor(oldAmmo.pistol.reserve))) : 0}
  };
  // Saves antigos guardavam uma única reserva; ela migra para a arma equipada
  // somente quando essa arma ainda não possui um valor canônico próprio.
  if (!Object.prototype.hasOwnProperty.call(oldAmmo, oldEquipped) && weaponAmmo[oldEquipped]) {
    weaponAmmo[oldEquipped].reserve = legacyReserve;
  }
  return {
    version: SAVE_VERSION,
    settings: {quality: ['auto', 'low', 'medium', 'high'].includes(value.settings?.quality) ? value.settings.quality : 'auto'},
    player: {
      inventory: {
        equippedWeapon: oldEquipped,
        weapons,
        weaponSlots,
        weaponAmmo,
        ammoReserve: weaponAmmo[oldEquipped]?.reserve ?? legacyReserve,
        items: Array.isArray(inventory.items) ? inventory.items.filter(item => item && typeof item.id === 'string' && Number.isFinite(item.amount)).map(item => ({id: item.id, amount: Math.max(0, Math.floor(item.amount))})) : []
      },
      deathRecords: Array.isArray(player.deathRecords) ? player.deathRecords.slice(-20) : [],
      lastSafeSpawn: player.lastSafeSpawn && Number.isFinite(player.lastSafeSpawn.x) && Number.isFinite(player.lastSafeSpawn.z) ? {x: player.lastSafeSpawn.x, z: player.lastSafeSpawn.z} : base.player.lastSafeSpawn,
      progress: {...base.player.progress, ...(player.progress || {})}
    },
    world: {
      collectedLoot: Array.isArray(value.world?.collectedLoot) ? [...new Set(value.world.collectedLoot.filter(v => typeof v === 'string'))] : [],
      defeatedBots: Array.isArray(value.world?.defeatedBots) ? [...new Set(value.world.defeatedBots.filter(v => typeof v === 'string'))] : [],
      beds: (Array.isArray(value.world?.beds) ? value.world.beds.filter(bed => bed && typeof bed.id === 'string' && Number.isFinite(bed.x) && Number.isFinite(bed.z)).map(bed => ({id: bed.id, x: bed.x, z: bed.z, owned: bed.owned !== false, lastUsedAt: Number.isFinite(bed.lastUsedAt) ? bed.lastUsedAt : 0})) : base.world.beds).slice(0, 2),
      vehicles: (Array.isArray(value.world?.vehicles) ? value.world.vehicles.filter(vehicle => vehicle && typeof vehicle.id === 'string' && Number.isFinite(vehicle.x) && Number.isFinite(vehicle.z)).map(vehicle => ({id: vehicle.id, x: vehicle.x, z: vehicle.z, yaw: Number.isFinite(vehicle.yaw) ? vehicle.yaw : 0, condition: Number.isFinite(vehicle.condition) ? Math.max(0, Math.min(1, vehicle.condition)) : 1})) : base.world.vehicles),
      corpses: (Array.isArray(value.world?.corpses) ? value.world.corpses.filter(corpse => corpse && typeof corpse.corpseId === 'string' && typeof corpse.sourceBotId === 'string' && Number.isFinite(corpse.x) && Number.isFinite(corpse.z) && Number.isFinite(corpse.createdAt)).map(corpse => ({
        corpseId: corpse.corpseId, sourceBotId: corpse.sourceBotId, createdAt: corpse.createdAt, x: corpse.x, z: corpse.z,
        inventory: Array.isArray(corpse.inventory) ? corpse.inventory.filter(item => item && typeof item.id === 'string' && Number.isFinite(item.amount) && item.amount > 0).map(item => ({id: item.id, amount: Math.max(0, Math.floor(item.amount))})) : []
      })) : base.world.corpses),
      vasculhados: Object.fromEntries(Object.entries(value.world?.vasculhados && typeof value.world.vasculhados === 'object' ? value.world.vasculhados : {})
        .filter(([id, v]) => typeof id === 'string' && v && Number.isFinite(v.t) && Number.isFinite(v.x) && Number.isFinite(v.z)).slice(-3000)
        .map(([id, v]) => [id, {t: v.t, x: v.x, z: v.z, itens: Array.isArray(v.itens) ? v.itens.filter(item => item && typeof item.id === 'string' && Number.isFinite(item.amount) && item.amount > 0)
          .map(item => ({id: item.id, amount: Math.floor(item.amount), ...(item.municao ? {municao: String(item.municao)} : {})})) : []}]))
    }
  };
}

export function createLocalSave(storage = globalThis.localStorage) {
  let state = freshState();
  let autosaveTimer = null;
  let lastPersistOk = true;
  return {
    load() {
      try {
        const raw = storage?.getItem(SAVE_KEY);
        state = normalizeState(raw ? JSON.parse(raw) : null);
      } catch (error) {
        console.warn('[local-save] save inválido; tentando backup local', error);
        try {
          const backup = storage?.getItem(SAVE_BACKUP_KEY);
          state = normalizeState(backup ? JSON.parse(backup) : null);
        } catch (backupError) {
          console.warn('[local-save] backup inválido; usando estado novo', backupError);
          state = freshState();
        }
      }
      return structuredClone(state);
    },
    get() { return structuredClone(state); },
    replace(nextState) { state = normalizeState(nextState); return this.persist(); },
    update(mutator) {
      const previous = structuredClone(state);
      const draft = structuredClone(state);
      mutator(draft);
      // Compatibilidade com o protótipo legado: durante a transição, alguns
      // fluxos ainda escrevem somente ammoReserve. Sincronizamos essa escrita
      // apenas quando o bloco canônico weaponAmmo não foi alterado. Se os dois
      // forem alterados em conflito, weaponAmmo vence deterministicamente.
      const previousInventory = previous.player?.inventory || {};
      const nextInventory = draft.player?.inventory || {};
      const equipped = typeof nextInventory.equippedWeapon === 'string' ? nextInventory.equippedWeapon : 'mosin';
      const previousCanonical = previousInventory.weaponAmmo?.[equipped]?.reserve;
      const nextCanonical = nextInventory.weaponAmmo?.[equipped]?.reserve;
      const legacyChanged = Number.isFinite(nextInventory.ammoReserve) && nextInventory.ammoReserve !== previousInventory.ammoReserve;
      const canonicalChanged = Number.isFinite(nextCanonical) && nextCanonical !== previousCanonical;
      if (legacyChanged && !canonicalChanged && nextInventory.weaponAmmo?.[equipped]) {
        nextInventory.weaponAmmo[equipped].reserve = nextInventory.ammoReserve;
      } else if (canonicalChanged && !legacyChanged) {
        nextInventory.ammoReserve = nextCanonical;
      }
      state = normalizeState(draft);
      return this.persist();
    },
    persist() {
      try {
        if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') throw new Error('storage indisponível');
        const serialized = JSON.stringify(state);
        const previous = storage?.getItem(SAVE_KEY);
        if (previous) storage?.setItem(SAVE_BACKUP_KEY, previous);
        storage.setItem(SAVE_KEY, serialized);
        lastPersistOk = true;
        return true;
      } catch (error) {
        lastPersistOk = false;
        console.warn('[local-save] falha ao salvar estado local', error);
        return false;
      }
    },
    schedulePersist(delay = 250) {
      if (autosaveTimer !== null) clearTimeout(autosaveTimer);
      autosaveTimer = setTimeout(() => { autosaveTimer = null; this.persist(); }, Math.max(0, delay));
      return true;
    },
    flush() {
      if (autosaveTimer !== null) { clearTimeout(autosaveTimer); autosaveTimer = null; }
      return this.persist();
    },
    dispose() {
      if (autosaveTimer !== null) { clearTimeout(autosaveTimer); autosaveTimer = null; }
    },
    lastPersistOk() { return lastPersistOk; },
    reset() {
      state = freshState();
      try { storage?.removeItem(SAVE_KEY); storage?.removeItem(SAVE_BACKUP_KEY); } catch (error) { console.warn('[local-save] falha ao limpar save', error); }
      return structuredClone(state);
    }
  };
}

export {SAVE_KEY, SAVE_BACKUP_KEY, SAVE_VERSION, freshState, normalizeState};
