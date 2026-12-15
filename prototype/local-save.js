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
      corpses: []
    }
  };
}

function normalizeState(value) {
  const base = freshState();
  if (!value || value.version !== SAVE_VERSION) return base;
  const player = value.player || {};
  const inventory = player.inventory || {};
  return {
    version: SAVE_VERSION,
    settings: {quality: ['auto', 'low', 'medium', 'high'].includes(value.settings?.quality) ? value.settings.quality : 'auto'},
    player: {
      inventory: {
        equippedWeapon: typeof inventory.equippedWeapon === 'string' ? inventory.equippedWeapon : base.player.inventory.equippedWeapon,
        weapons: Array.isArray(inventory.weapons) ? [...new Set(inventory.weapons.filter(v => typeof v === 'string'))] : base.player.inventory.weapons,
        ammoReserve: Number.isFinite(inventory.ammoReserve) ? Math.max(0, Math.min(120, Math.floor(inventory.ammoReserve))) : base.player.inventory.ammoReserve,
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
      })) : base.world.corpses)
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
      const draft = structuredClone(state);
      mutator(draft);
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
