// Inventário em grade com módulos de volume (Especificação 03).
// Lógica pura, sem DOM: testável em Node (tests/domain/backpack.test.mjs).

export const CALIBERS = Object.freeze({
  '762x54': {label: '7.62×54R', stack: 60},
  '762x51': {label: '7.62×51', stack: 60},
  '762x39': {label: '7.62×39', stack: 60},
  '556x45': {label: '5.56×45', stack: 60},
  '545x39': {label: '5.45×39', stack: 60},
  '300blk': {label: '.300 BLK', stack: 60},
  '338lm': {label: '.338 LM', stack: 20},
  '9x19': {label: '9×19', stack: 60},
  '12ga': {label: 'CAL. 12', stack: 30}
});

// feed: 'mag' = carregador destacável; 'internal' = cartuchos direto na arma.
export const WEAPON_AMMO = Object.freeze({
  mosin: {caliber: '762x54', feed: 'internal', size: [6, 2]},
  svd: {caliber: '762x54', feed: 'mag', size: [6, 2]},
  hk_g3: {caliber: '762x51', feed: 'mag', size: [5, 2]},
  bolt_action: {caliber: '762x51', feed: 'internal', size: [6, 2]},
  akm: {caliber: '762x39', feed: 'mag', size: [5, 2]},
  m4: {caliber: '556x45', feed: 'mag', size: [5, 2]},
  carabina: {caliber: '556x45', feed: 'mag', size: [5, 2]},
  lmg: {caliber: '556x45', feed: 'mag', size: [6, 2]},
  rpk16: {caliber: '545x39', feed: 'mag', size: [6, 2]},
  honey_badger: {caliber: '300blk', feed: 'mag', size: [4, 2]},
  awm: {caliber: '338lm', feed: 'mag', size: [6, 2]},
  beretta_pmx: {caliber: '9x19', feed: 'mag', size: [4, 2]},
  pistol: {caliber: '9x19', feed: 'mag', size: [2, 2]},
  beretta92: {caliber: '9x19', feed: 'mag', size: [2, 2]},
  g17: {caliber: '9x19', feed: 'mag', size: [2, 2]},
  service_pistol: {caliber: '9x19', feed: 'mag', size: [2, 2]},
  romero: {caliber: '12ga', feed: 'internal', size: [5, 2]},
  spas12: {caliber: '12ga', feed: 'internal', size: [5, 2]},
  animated_shotgun: {caliber: '12ga', feed: 'internal', size: [5, 2]}
});

export const SLOT_ORDER = Object.freeze(['primary1', 'primary2', 'sidearm']);
export const SLOT_LABELS = Object.freeze({primary1: 'PRINCIPAL 1', primary2: 'PRINCIPAL 2', sidearm: 'PISTOLA'});

// Recipientes do kit de teste: cada módulo é uma grade independente.
export function kitContainers() {
  const list = [];
  for (let i = 0; i < 4; i++) list.push({id: `bolso${i + 1}`, group: 'pockets', w: 1, h: 1});
  for (let i = 0; i < 6; i++) list.push({id: `colete${i + 1}`, group: 'vest', w: 1, h: 2});
  for (let i = 0; i < 2; i++) list.push({id: `coleteG${i + 1}`, group: 'vest', w: 2, h: 2});
  for (let i = 0; i < 5; i++) list.push({id: `mochila${i + 1}`, group: 'backpack', w: 10, h: 6});
  return list;
}

export const GROUP_LABELS = Object.freeze({pockets: 'BOLSOS', vest: 'COLETE TÁTICO', backpack: 'MOCHILA DE EXPEDIÇÃO'});

const LONG_SCOPES = new Set(['x4', 'x6', 'x8']);
const FIXED_SCOPE = new Set(['mosin', 'awm', 'svd', 'bolt_action']);
const PISTOL_RAIL = new Set(['pistol', 'beretta92', 'g17', 'service_pistol']);
const OPTIC_ZOOM = {holo: 1, reddot: 1, x2: 2, x3: 3, x4: 4, x6: 6, x8: 8};
// Mesma regra do arsenal 3D (armas.json): luneta fixa não troca; trilho de pistola só aceita 1×.
export function opticFits(weaponId, opticId) {
  if (!(opticId in OPTIC_ZOOM) || FIXED_SCOPE.has(weaponId)) return false;
  return PISTOL_RAIL.has(weaponId) ? OPTIC_ZOOM[opticId] <= 1 : true;
}

export function createBackpack({catalog, optics = {}, acceptsOptic = opticFits} = {}) {
  let uidSeq = 1;
  let containers = kitContainers();
  let items = [];           // itens nas grades: {uid, kind, ref, w, h, container, x, y, ...}
  let slots = {primary1: null, primary2: null, sidearm: null};

  const nextUid = () => `i${uidSeq++}`;
  const profile = id => catalog?.[id] || null;
  const ammoInfo = id => WEAPON_AMMO[id] || {caliber: '9x19', feed: 'mag', size: [4, 2]};
  const magCap = id => profile(id)?.capacity || 10;
  const stackMax = cal => CALIBERS[cal]?.stack || 60;

  function makeWeapon(id, {rounds = magCap(id), withMag = true} = {}) {
    const info = ammoInfo(id);
    const item = {uid: nextUid(), kind: 'weapon', ref: id, w: info.size[0], h: info.size[1], optic: null};
    if (info.feed === 'mag') item.mag = withMag ? makeMag(id, rounds) : null;
    else item.rounds = Math.min(rounds, magCap(id));
    return item;
  }
  function makeMag(weaponId, rounds = 0) {
    const pistol = profile(weaponId)?.slotType === 'sidearm';
    return {uid: nextUid(), kind: 'mag', ref: weaponId, w: 1, h: pistol ? 1 : 2, rounds: Math.max(0, Math.min(rounds, magCap(weaponId))), cap: magCap(weaponId)};
  }
  function makeAmmo(caliber, count) { return {uid: nextUid(), kind: 'ammo', ref: caliber, w: 1, h: 1, count}; }
  function makeOptic(id) { return {uid: nextUid(), kind: 'optic', ref: id, w: LONG_SCOPES.has(id) ? 2 : 1, h: 1}; }
  function makeMisc(label, count) { return {uid: nextUid(), kind: 'misc', ref: label, w: 1, h: 1, count}; }

  const container = id => containers.find(c => c.id === id);
  function fits(cid, x, y, w, h, ignoreUid = null) {
    const c = container(cid);
    if (!c || x < 0 || y < 0 || x + w > c.w || y + h > c.h) return false;
    return !items.some(it => it.container === cid && it.uid !== ignoreUid && x < it.x + it.w && it.x < x + w && y < it.y + it.h && it.y < y + h);
  }
  // Ordem de preferência por tipo: munição e carregadores vão primeiro para o colete/bolsos.
  function groupOrder(item) {
    if (item.kind === 'mag') return ['vest', 'pockets', 'backpack'];
    if (item.kind === 'ammo' || item.kind === 'misc') return ['pockets', 'vest', 'backpack'];
    return ['backpack', 'vest', 'pockets'];
  }
  function findSpot(item, groups = groupOrder(item)) {
    // Primeiro sem girar em todos os recipientes; só depois tenta girado.
    for (const [w, h] of item.w === item.h ? [[item.w, item.h]] : [[item.w, item.h], [item.h, item.w]]) {
      for (const g of groups) {
        for (const c of containers.filter(c => c.group === g)) {
          for (let y = 0; y + h <= c.h; y++) for (let x = 0; x + w <= c.w; x++) {
            if (fits(c.id, x, y, w, h, item.uid)) return {container: c.id, x, y, w, h};
          }
        }
      }
    }
    return null;
  }
  function autoPlace(item, groups) {
    const spot = findSpot(item, groups);
    if (!spot) return false;
    Object.assign(item, spot);
    if (!items.includes(item)) items.push(item);
    return true;
  }
  const byUid = uid => items.find(it => it.uid === uid) || null;
  function detach(uid) {
    const it = byUid(uid);
    if (!it) return null;
    items = items.filter(other => other !== it);
    delete it.container; delete it.x; delete it.y;
    return it;
  }

  // Empilha munição nas caixas do mesmo calibre e cria caixas novas para o resto.
  function addAmmo(caliber, amount) {
    let left = Math.max(0, Math.floor(amount));
    for (const it of items) {
      if (left <= 0) break;
      if (it.kind !== 'ammo' || it.ref !== caliber) continue;
      const room = stackMax(caliber) - it.count;
      const n = Math.min(room, left);
      it.count += n; left -= n;
    }
    while (left > 0) {
      const box = makeAmmo(caliber, Math.min(left, stackMax(caliber)));
      if (!autoPlace(box)) break;
      left -= box.count;
    }
    return Math.floor(amount) - left;
  }
  const looseAmmo = caliber => items.filter(it => it.kind === 'ammo' && it.ref === caliber).reduce((s, it) => s + it.count, 0);
  function takeAmmo(caliber, amount) {
    let need = amount, got = 0;
    // Gasta primeiro as caixas menores para liberar espaço.
    for (const it of items.filter(it => it.kind === 'ammo' && it.ref === caliber).sort((a, b) => a.count - b.count)) {
      if (need <= 0) break;
      const n = Math.min(it.count, need);
      it.count -= n; need -= n; got += n;
      if (it.count <= 0) detach(it.uid);
    }
    return got;
  }

  function slotAccepts(slot, item) {
    if (!item || item.kind !== 'weapon') return false;
    const side = profile(item.ref)?.slotType === 'sidearm';
    return slot === 'sidearm' ? side : !side;
  }

  // Move um item (da grade ou de um slot) para uma posição na grade.
  function moveTo(source, cid, x, y, rotate = null) {
    const it = typeof source === 'string' ? byUid(source) : null;
    const fromSlot = typeof source === 'object' && source?.slot ? source.slot : null;
    const item = it || (fromSlot ? slots[fromSlot] : null);
    if (!item) return false;
    let w = item.w, h = item.h;
    if (rotate) [w, h] = [h, w];
    const tries = rotate === null ? [[w, h], [h, w]] : [[w, h]];
    for (const [tw, th] of tries) {
      if (fits(cid, x, y, tw, th, item.uid)) {
        if (fromSlot) slots[fromSlot] = null;
        Object.assign(item, {container: cid, x, y, w: tw, h: th});
        if (!items.includes(item)) items.push(item);
        return true;
      }
    }
    return false;
  }
  function rotate(uid) {
    const it = byUid(uid);
    if (!it || it.w === it.h) return false;
    if (fits(it.container, it.x, it.y, it.h, it.w, it.uid)) { [it.w, it.h] = [it.h, it.w]; return true; }
    const old = {container: it.container, x: it.x, y: it.y, w: it.w, h: it.h};
    [it.w, it.h] = [it.h, it.w];
    if (autoPlace(it, [containers.find(c => c.id === old.container)?.group || 'backpack'])) return true;
    Object.assign(it, old);
    return false;
  }

  // Equipa uma arma da grade num slot. A arma que estava no slot vai para a vaga liberada.
  function equip(uid, slot) {
    const it = byUid(uid);
    if (!it || !slotAccepts(slot, it)) return false;
    const old = slots[slot];
    const spot = {container: it.container, x: it.x, y: it.y};
    detach(uid);
    slots[slot] = it;
    if (old) {
      if (!placeAt(old, spot) && !autoPlace(old)) {
        // Sem espaço: desfaz.
        slots[slot] = old; placeAt(it, spot) || autoPlace(it);
        return false;
      }
    }
    return true;
  }
  function placeAt(item, spot) {
    for (const [w, h] of [[item.w, item.h], [item.h, item.w]]) {
      if (fits(spot.container, spot.x, spot.y, w, h, item.uid)) {
        Object.assign(item, {container: spot.container, x: spot.x, y: spot.y, w, h});
        if (!items.includes(item)) items.push(item);
        return true;
      }
    }
    return false;
  }
  function swapSlots(a, b) {
    const A = slots[a], B = slots[b];
    if (A && !slotAccepts(b, A)) return false;
    if (B && !slotAccepts(a, B)) return false;
    slots[a] = B; slots[b] = A;
    return true;
  }
  function unequip(slot) {
    const it = slots[slot];
    if (!it) return false;
    if (!autoPlace(it, ['backpack', 'vest', 'pockets'])) return false;
    slots[slot] = null;
    return true;
  }
  // Tira o item do inventário para largar no chão.
  function takeOut(source) {
    if (source?.slot) { const it = slots[source.slot]; slots[source.slot] = null; return it; }
    return detach(source);
  }
  function putBack(item) {
    if (item.kind === 'weapon') {
      for (const slot of SLOT_ORDER) if (!slots[slot] && slotAccepts(slot, item)) { slots[slot] = item; return true; }
    }
    if (item.kind === 'ammo') {
      const added = addAmmo(item.ref, item.count);
      if (added >= item.count) return true;
      item.count -= added;
      return false;
    }
    return autoPlace(item);
  }

  // Munição: carregadores.
  function fillMagStep(uid, maxRounds = 1) {
    const mag = byUid(uid);
    if (!mag || mag.kind !== 'mag' || mag.rounds >= mag.cap) return 0;
    const got = takeAmmo(ammoInfo(mag.ref).caliber, Math.min(maxRounds, mag.cap - mag.rounds));
    mag.rounds += got;
    return got;
  }
  function unloadMag(uid) {
    const mag = byUid(uid);
    if (!mag || mag.kind !== 'mag' || mag.rounds <= 0) return 0;
    const n = mag.rounds;
    const added = addAmmo(ammoInfo(mag.ref).caliber, n);
    mag.rounds -= added;
    return added;
  }
  function removeMagFromWeapon(source) {
    const w = source?.slot ? slots[source.slot] : byUid(source);
    if (!w || w.kind !== 'weapon' || !w.mag) return false;
    const mag = w.mag;
    if (!autoPlace(mag)) return false;
    w.mag = null;
    return true;
  }
  function insertMag(source, magUid) {
    const w = source?.slot ? slots[source.slot] : byUid(source);
    const mag = byUid(magUid);
    if (!w || !mag || mag.kind !== 'mag' || mag.ref !== w.ref || ammoInfo(w.ref).feed !== 'mag') return false;
    const spot = {container: mag.container, x: mag.x, y: mag.y};
    detach(magUid);
    const old = w.mag;
    w.mag = mag;
    if (old && !placeAt(old, spot) && !autoPlace(old)) { w.mag = old; placeAt(mag, spot); return false; }
    return true;
  }
  const compatibleMags = weaponId => items.filter(it => it.kind === 'mag' && it.ref === weaponId);
  function roundsIn(slot) {
    const w = slots[slot];
    if (!w) return 0;
    return ammoInfo(w.ref).feed === 'mag' ? (w.mag?.rounds || 0) : (w.rounds || 0);
  }
  function setRounds(slot, n) {
    const w = slots[slot];
    if (!w) return;
    if (ammoInfo(w.ref).feed === 'mag') { if (w.mag) w.mag.rounds = Math.max(0, Math.min(w.mag.cap, n)); }
    else w.rounds = Math.max(0, Math.min(magCap(w.ref), n));
  }
  function reserveFor(slot) {
    const w = slots[slot];
    if (!w) return 0;
    const info = ammoInfo(w.ref);
    return info.feed === 'mag' ? compatibleMags(w.ref).reduce((s, m) => s + m.rounds, 0) : looseAmmo(info.caliber);
  }
  // Diz o que a recarga faria, sem mudar nada: {ok, reason, magUid}.
  function reloadPlan(slot) {
    const w = slots[slot];
    if (!w) return {ok: false, reason: 'SEM ARMA'};
    const info = ammoInfo(w.ref);
    if (info.feed === 'mag') {
      const best = compatibleMags(w.ref).filter(m => m.rounds > 0).sort((a, b) => b.rounds - a.rounds)[0];
      if (!best) return {ok: false, reason: compatibleMags(w.ref).length ? 'SEM CARREGADOR CHEIO — ENCHA NA MOCHILA' : 'SEM CARREGADOR NA MOCHILA'};
      if (w.mag && w.mag.rounds >= best.rounds) return {ok: false, reason: 'CARREGADOR JÁ É O MAIS CHEIO'};
      return {ok: true, magUid: best.uid};
    }
    if ((w.rounds || 0) >= magCap(w.ref)) return {ok: false, reason: 'ARMA CHEIA'};
    if (looseAmmo(info.caliber) <= 0) return {ok: false, reason: 'SEM MUNIÇÃO ' + (CALIBERS[info.caliber]?.label || '')};
    return {ok: true};
  }
  function performReload(slot) {
    const plan = reloadPlan(slot);
    if (!plan.ok) return plan;
    const w = slots[slot];
    if (plan.magUid) { insertMag({slot}, plan.magUid); return {ok: true}; }
    w.rounds = (w.rounds || 0) + takeAmmo(ammoInfo(w.ref).caliber, magCap(w.ref) - (w.rounds || 0));
    return {ok: true};
  }

  // Cartucho a cartucho (ferrolho, espingarda): põe até `count` balas soltas direto na arma. Devolve quantas entraram.
  function loadRounds(slot, count = 1) {
    const w = slots[slot];
    if (!w) return 0;
    const info = ammoInfo(w.ref);
    if (info.feed !== 'internal') return 0;
    const room = magCap(w.ref) - (w.rounds || 0);
    const got = takeAmmo(info.caliber, Math.max(0, Math.min(room, count)));
    w.rounds = (w.rounds || 0) + got;
    return got;
  }

  // Miras: viram itens; acoplar tira a mira da grade e guarda na arma.
  function attachOptic(source, opticUid) {
    const w = source?.slot ? slots[source.slot] : byUid(source);
    const o = byUid(opticUid);
    if (!w || !o || o.kind !== 'optic' || !acceptsOptic(w.ref, o.ref)) return false;
    const spot = {container: o.container, x: o.x, y: o.y};
    detach(opticUid);
    const old = w.optic;
    w.optic = o;
    if (old && !placeAt(old, spot) && !autoPlace(old)) { w.optic = old; placeAt(o, spot); return false; }
    return true;
  }
  function detachOptic(source) {
    const w = source?.slot ? slots[source.slot] : byUid(source);
    if (!w?.optic) return false;
    if (!autoPlace(w.optic)) return false;
    w.optic = null;
    return true;
  }

  function addWeapon(id) {
    if (!profile(id)) return false;
    return putBack(makeWeapon(id, {rounds: 0, withMag: false}));
  }
  function addMisc(label, count) {
    const same = items.find(it => it.kind === 'misc' && it.ref === label);
    if (same) { same.count += count; return true; }
    return autoPlace(makeMisc(label, count));
  }

  // Kit de teste: todas as armas, todas as miras, carregadores e munição.
  function resetKit({primary1 = 'mosin', primary2 = 'akm', sidearm = 'g17'} = {}) {
    containers = kitContainers();
    items = [];
    slots = {primary1: null, primary2: null, sidearm: null};
    const ids = Object.keys(catalog || {}).filter(id => WEAPON_AMMO[id]);
    const wanted = {primary1, primary2, sidearm};
    for (const slot of SLOT_ORDER) if (ids.includes(wanted[slot])) slots[slot] = makeWeapon(wanted[slot]);
    // Armas grandes primeiro: o empacotamento fica mais justo.
    const rest = ids.filter(id => !Object.values(wanted).includes(id)).sort((a, b) => ammoInfo(b).size[0] * ammoInfo(b).size[1] - ammoInfo(a).size[0] * ammoInfo(a).size[1]);
    for (const id of rest) autoPlace(makeWeapon(id), ['backpack']);
    for (const id of Object.keys(optics)) autoPlace(makeOptic(id), ['backpack']);
    // Um carregador cheio e um vazio por arma de carregador (o vazio é para encher na mochila).
    for (const id of ids) {
      if (ammoInfo(id).feed !== 'mag') continue;
      autoPlace(makeMag(id, magCap(id)));
      autoPlace(makeMag(id, 0));
    }
    const calibers = [...new Set(ids.map(id => ammoInfo(id).caliber))];
    for (const cal of calibers) addAmmo(cal, stackMax(cal) * 2);
    return snapshot();
  }

  function snapshot() {
    return {containers: containers.map(c => ({...c})), items: items.map(it => ({...it})), slots: {...slots}};
  }

  return {
    get containers() { return containers; },
    get items() { return items; },
    get slots() { return slots; },
    byUid, fits, place: placeAt, moveTo, rotate, equip, unequip, swapSlots, slotAccepts, takeOut, putBack,
    addAmmo, takeAmmo, looseAmmo, addWeapon, addMisc,
    fillMagStep, unloadMag, removeMagFromWeapon, insertMag, compatibleMags,
    roundsIn, setRounds, reserveFor, reloadPlan, performReload, loadRounds,
    attachOptic, detachOptic, resetKit, snapshot,
    ammoInfo, magCap, makeWeapon
  };
}
