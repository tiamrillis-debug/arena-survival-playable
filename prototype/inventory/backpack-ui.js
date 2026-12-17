// Tela do inventário (Especificação 03): PRÓXIMO | PERSONAGEM | BOLSOS / COLETE / MOCHILA.
// Visual próprio do Arena Survival. Toque e mouse usam os mesmos eventos de ponteiro.
import {SLOT_ORDER, SLOT_LABELS, GROUP_LABELS, CALIBERS} from './backpack.js';

const STYLE = `
#inventoryPanel.bp{display:none;position:fixed;inset:0;left:0;top:0;transform:none;width:auto;max-height:none;padding:0;border:0;border-radius:0;overflow:hidden;background:radial-gradient(ellipse at 30% 20%,rgba(36,44,38,.97),rgba(8,11,11,.985) 70%);box-shadow:none;z-index:30;color:#e6e4da;font-family:inherit;user-select:none;-webkit-user-select:none;touch-action:none}
#inventoryPanel.bp.open{display:flex;flex-direction:column}
.bp{--cell:34px;--line:#c9c2a51f;--amber:#e1af70;--amber2:#f3cf98;--bad:#d86a4f;--good:#8fc27a}
.bp-top{display:flex;align-items:center;gap:12px;padding:calc(env(safe-area-inset-top) + 8px) max(14px,env(safe-area-inset-right)) 8px max(14px,env(safe-area-inset-left));border-bottom:1px solid #ffffff14;background:#0b0f0ecc}
.bp-tab{padding:7px 16px;border:1px solid var(--amber);border-radius:3px;background:linear-gradient(#3a2b1a,#231a10);color:var(--amber2);font-size:11px;font-weight:900;letter-spacing:.18em}
.bp-top .bp-sum{margin-left:auto;display:flex;gap:16px;font-size:10px;color:#aeb4a8;letter-spacing:.08em}.bp-sum b{color:#f1ede0;font-size:12px}
.bp-close{display:flex;align-items:center;justify-content:center;width:34px;height:34px;padding:0;border:1px solid #ffffff33;border-radius:4px;background:#ffffff0d;color:#eee;font-size:22px;line-height:1;cursor:pointer}
.bp-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(130px,190px) minmax(230px,320px) 1fr;gap:0}
.bp-col{min-height:0;overflow:auto;padding:10px 12px;border-right:1px solid #ffffff0f;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#6b6150 transparent}
.bp-h{display:flex;align-items:center;gap:8px;margin:6px 0 6px;color:#c9c0a6;font-size:9px;font-weight:900;letter-spacing:.2em}.bp-h:after{content:"";flex:1;height:1px;background:#ffffff1a}.bp-h small{color:#7f8579;font-weight:700;letter-spacing:.06em}
.bp-ground{display:flex;flex-direction:column;gap:5px;min-height:120px;padding:6px;border:1px dashed #ffffff22;border-radius:4px}
.bp-ground.drop-ok{border-color:var(--amber);background:#e1af7014}
.bp-ground .bp-g{display:flex;align-items:center;gap:7px;padding:6px;border:1px solid #ffffff14;border-radius:3px;background:#ffffff08;font-size:10px;cursor:pointer;touch-action:none}.bp-g:hover{border-color:var(--amber)}
.bp-g .bp-ico{width:38px;height:24px;flex:none}.bp-g span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bp-empty{color:#747a70;font-size:9px;text-align:center;padding:14px 4px;line-height:1.5}
.bp-figure{position:relative;height:200px;margin:2px 0 8px;border-radius:4px;background:radial-gradient(ellipse at 50% 60%,#2b332d,#121614 70%);overflow:hidden}
.bp-figure svg{position:absolute;left:50%;top:6px;height:190px;transform:translateX(-50%);opacity:.9}
.bp-gear{position:absolute;width:86px;padding:5px 6px;border:1px solid #ffffff1f;border-radius:3px;background:#0d1110d9;font-size:8px;color:#9aa093;letter-spacing:.06em}.bp-gear b{display:block;margin-top:2px;color:#ebe6d6;font-size:9px;letter-spacing:.02em}
.bp-gear.g1{left:6px;top:8px}.bp-gear.g2{right:6px;top:62px}.bp-gear.g3{left:6px;bottom:8px}
.bp-slot{position:relative;display:grid;grid-template-columns:1fr auto;gap:2px 8px;margin-bottom:7px;padding:6px 8px 7px;min-height:70px;border:1px solid #ffffff1f;border-radius:4px;background:linear-gradient(145deg,#1c2220,#101413);cursor:pointer;touch-action:none}
.bp-slot.held{border-color:var(--amber);box-shadow:inset 0 0 0 1px #e1af7044}
.bp-slot.sel{outline:2px solid var(--amber2);outline-offset:1px}
.bp-slot.drop-ok{border-color:var(--good);background:#22311f}.bp-slot.drop-bad{border-color:var(--bad)}
.bp-slot .bp-sl{font-size:8px;font-weight:900;color:#9ea495;letter-spacing:.16em}.bp-slot .bp-key{font-size:8px;color:#7f8579;text-align:right}
.bp-slot img{grid-column:1/-1;width:100%;height:46px;object-fit:cover;border-radius:3px;mix-blend-mode:screen;pointer-events:none}
.bp-slot .bp-sn{font-size:10px;font-weight:900;letter-spacing:.06em}.bp-slot .bp-sa{font-size:10px;color:var(--amber2);text-align:right;font-variant-numeric:tabular-nums}
.bp-slot .bp-so{grid-column:1/-1;font-size:8px;color:#8f9688}
.bp-slot.empty{display:flex;align-items:center;justify-content:center;flex-direction:column;color:#6d7268;font-size:9px}
.bp-group{margin-bottom:10px}
.bp-mods{display:flex;flex-wrap:wrap;gap:6px;align-items:flex-start}
.bp-mod{position:relative;flex:none;border:1px solid #ffffff2a;border-radius:2px;background-color:#0a0d0cb3;background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:var(--cell) var(--cell)}
.bp-it{position:absolute;box-sizing:border-box;margin:1px;border:1px solid #ffffff2e;border-radius:2px;background:linear-gradient(160deg,#323a35,#1a201d);overflow:hidden;cursor:grab;touch-action:none}
.bp-it.k-weapon{background:linear-gradient(160deg,#2f3a36,#151b19)}.bp-it.k-mag{background:linear-gradient(160deg,#2c2f2a,#181a17)}.bp-it.k-ammo{background:linear-gradient(160deg,#3b3222,#1c170f)}.bp-it.k-optic{background:linear-gradient(160deg,#25303a,#121820)}
.bp-it.sel{border-color:var(--amber2);box-shadow:inset 0 0 0 1px var(--amber2)}
.bp-it.dragging{opacity:.25}
.bp-it img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;mix-blend-mode:screen;opacity:.95;pointer-events:none}
.bp-it.rot img{width:var(--h);height:var(--w);left:50%;top:50%;transform:translate(-50%,-50%) rotate(90deg)}
.bp-it .bp-n{position:absolute;left:3px;top:2px;right:3px;font-size:7px;font-weight:900;letter-spacing:.04em;color:#d9d5c6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;text-shadow:0 1px 2px #000}
.bp-it .bp-c{position:absolute;right:3px;bottom:1px;font-size:8px;font-weight:900;color:var(--amber2);font-variant-numeric:tabular-nums;pointer-events:none;text-shadow:0 1px 2px #000}
.bp-it .bp-ico{position:absolute;left:50%;top:54%;transform:translate(-50%,-50%);width:70%;height:56%;pointer-events:none}
.bp-it .bp-fill{position:absolute;left:0;bottom:0;height:2px;background:var(--good);pointer-events:none}
.bp-it.filling{border-color:var(--good)}
.bp-prev{position:absolute;pointer-events:none;border:2px solid var(--good);background:#8fc27a2e;border-radius:2px;box-sizing:border-box}.bp-prev.bad{border-color:var(--bad);background:#d86a4f2e}
.bp-ghost{position:fixed;z-index:60;pointer-events:none;opacity:.9;box-shadow:0 8px 24px #000a}
.bp-bar{display:flex;align-items:center;gap:8px;min-height:48px;padding:6px max(14px,env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 6px) max(14px,env(safe-area-inset-left));border-top:1px solid #ffffff14;background:#0b0f0ee6}
.bp-bar .bp-info{flex:1;min-width:0;font-size:10px;color:#aeb4a8}.bp-bar .bp-info b{display:block;color:#f1ede0;font-size:12px;letter-spacing:.06em}
.bp-bar button,.bp-rot{padding:9px 11px;min-height:36px;border:1px solid #ffffff38;border-radius:3px;background:#1b2220;color:#efeadb;font:900 9px/1 inherit;letter-spacing:.12em;cursor:pointer;touch-action:manipulation}
.bp-bar button:hover{border-color:var(--amber)}.bp-bar button.warn{border-color:#b55a44;color:#f3b49f}.bp-bar button.main{border-color:var(--amber);background:#3a2b1a;color:var(--amber2)}
.bp-rot{position:fixed;right:max(18px,env(safe-area-inset-right));bottom:calc(env(safe-area-inset-bottom) + 70px);z-index:61;display:none;padding:14px 18px;font-size:11px;border-color:var(--amber);background:#3a2b1aee;color:var(--amber2)}
.bp.dragmode .bp-rot{display:block}
@media(max-height:500px),(max-width:980px){.bp{--cell:30px}.bp-body{grid-template-columns:minmax(118px,150px) minmax(200px,250px) 1fr}.bp-figure{height:112px}.bp-figure svg{height:106px}.bp-gear{width:74px;padding:3px 5px}.bp-gear.g1{top:4px}.bp-gear.g2{top:38px}.bp-gear.g3{bottom:4px}.bp-slot{min-height:60px}.bp-slot img{height:36px}.bp-top{padding-top:calc(env(safe-area-inset-top) + 5px);padding-bottom:5px}.bp-bar{min-height:42px}}
@media(pointer:coarse){.bp-it,.bp-slot,.bp-g{touch-action:pan-y}}
@media(max-width:640px){.bp-body{grid-template-columns:1fr;overflow:auto}.bp-col{overflow:visible;border-right:0;border-bottom:1px solid #ffffff0f}.bp{--cell:28px}}
`;

const FIGURE = `<svg viewBox="0 0 120 240" aria-hidden="true"><defs><linearGradient id="bpf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7c8676"/><stop offset="1" stop-color="#3c443b"/></linearGradient></defs><g fill="url(#bpf)" stroke="#11150f" stroke-width="1.2"><path d="M44 20c0-12 32-12 32 0v8H44z"/><ellipse cx="60" cy="30" rx="13" ry="15"/><path d="M38 52c6-6 38-6 44 0l8 52-10 4-4-34-2 44H46l-2-44-4 34-10-4z"/><rect x="44" y="54" width="32" height="40" rx="4" fill="#4b5446"/><path d="M47 118h26l3 62-4 54h-10l-2-50-2 50H48l-4-54z"/></g><g fill="none" stroke="#b9a57a" stroke-opacity=".5"><path d="M48 66h24M48 74h24M48 82h24"/></g></svg>`;

const svgMag = (pistol) => `<svg class="bp-ico" viewBox="0 0 20 40"><path d="M5 2h10v6l3 28-12 2-3-28z" fill="#565a52" stroke="#0e100e"/><path d="M6 4h8" stroke="#c8b78f"/></svg>`;
const svgAmmo = () => `<svg class="bp-ico" viewBox="0 0 40 30"><g fill="#c9a24f" stroke="#3a2b10"><rect x="4" y="9" width="7" height="18" rx="1"/><rect x="16" y="9" width="7" height="18" rx="1"/><rect x="28" y="9" width="7" height="18" rx="1"/></g><g fill="#b9b2a2"><path d="M4 9l3.5-7 3.5 7zM16 9l3.5-7 3.5 7zM28 9l3.5-7 3.5 7z"/></g></svg>`;
const svgOptic = (long) => long ? `<svg class="bp-ico" viewBox="0 0 60 24"><rect x="10" y="7" width="40" height="10" rx="3" fill="#2f3a44" stroke="#0b0f13"/><rect x="2" y="5" width="11" height="14" rx="3" fill="#3c4954" stroke="#0b0f13"/><rect x="47" y="4" width="11" height="16" rx="3" fill="#3c4954" stroke="#0b0f13"/><circle cx="52.5" cy="12" r="4" fill="#6fa0c4" opacity=".6"/></svg>` : `<svg class="bp-ico" viewBox="0 0 30 30"><rect x="4" y="8" width="22" height="16" rx="3" fill="#2f3a44" stroke="#0b0f13"/><circle cx="15" cy="16" r="5" fill="#6fa0c4" opacity=".55"/><circle cx="15" cy="16" r="1.2" fill="#e5533d"/></svg>`;
const svgMisc = () => `<svg class="bp-ico" viewBox="0 0 30 30"><rect x="5" y="8" width="20" height="16" rx="2" fill="#6b5b3b" stroke="#1d160a"/><path d="M5 13h20" stroke="#d8c08d"/></svg>`;

export function createBackpackUI({panel, inv, catalog, optics = {}, hooks}) {
  if (!document.getElementById('backpack-ui-style')) {
    const st = document.createElement('style'); st.id = 'backpack-ui-style'; st.textContent = STYLE; document.head.append(st);
  }
  panel.className = 'bp';
  panel.setAttribute('aria-label', 'Inventário');
  panel.innerHTML = `<div class="bp-top"><span class="bp-tab">EQUIPAMENTO</span><div class="bp-sum"><span>MOCHILA <b id="bpFree">—</b></span><span>MUNIÇÃO SOLTA <b id="bpLoose">—</b></span></div><button class="bp-close" id="inventoryClose" type="button" aria-label="Fechar inventário">×</button></div>
<div class="bp-body"><section class="bp-col"><div class="bp-h">PRÓXIMO</div><div class="bp-ground" id="bpGround"></div></section>
<section class="bp-col"><div class="bp-h">PERSONAGEM</div><div class="bp-figure">${FIGURE}<div class="bp-gear g1">CABEÇA<b>Capacete leve</b></div><div class="bp-gear g2">TRONCO<b>Colete modular</b></div><div class="bp-gear g3">COSTAS<b>Mochila 60 L</b></div></div><div id="bpSlots"></div></section>
<section class="bp-col" id="bpGrids"></section></div>
<div class="bp-bar" id="bpBar"></div><button class="bp-rot" id="bpRot" type="button">⟳ GIRAR</button>`;
  const $ = s => panel.querySelector(s);
  const opticLabel = id => optics[id]?.label || id?.toUpperCase();
  const wLabel = id => catalog[id]?.label || id;
  let selected = null;            // {uid} | {slot} | {ground: entry}
  const filling = new Map();      // uid do carregador -> timer

  function itemName(it) {
    if (!it) return '';
    if (it.kind === 'weapon') return wLabel(it.ref);
    if (it.kind === 'mag') return 'CARREGADOR ' + wLabel(it.ref);
    if (it.kind === 'ammo') return 'CARTUCHOS ' + (CALIBERS[it.ref]?.label || it.ref);
    if (it.kind === 'optic') return opticLabel(it.ref);
    return String(it.ref).toUpperCase();
  }
  function itemCount(it) {
    if (it.kind === 'mag') return `${it.rounds}/${it.cap}`;
    if (it.kind === 'ammo' || it.kind === 'misc') return String(it.count);
    if (it.kind === 'weapon') {
      const feed = inv.ammoInfo(it.ref).feed;
      return feed === 'mag' ? (it.mag ? String(it.mag.rounds) : '—') : String(it.rounds || 0);
    }
    return '';
  }
  function itemInner(it, w, h) {
    const rot = it.kind === 'weapon' && h > w;
    let art = '';
    if (it.kind === 'weapon') art = `<img src="${catalog[it.ref]?.thumb || ''}" alt="">`;
    else if (it.kind === 'mag') art = svgMag();
    else if (it.kind === 'ammo') art = svgAmmo();
    else if (it.kind === 'optic') art = svgOptic(it.w * it.h > 1);
    else art = svgMisc();
    const fill = it.kind === 'mag' ? `<i class="bp-fill" style="width:${Math.round(100 * it.rounds / it.cap)}%"></i>` : '';
    return {rot, html: `${art}<span class="bp-n">${it.kind === 'mag' ? wLabel(it.ref) : itemName(it).replace(/^CARTUCHOS /, '')}</span><span class="bp-c">${itemCount(it)}</span>${fill}`};
  }

  function renderGround() {
    const box = $('#bpGround');
    const list = hooks.groundNearby();
    box.innerHTML = list.length ? '' : '<div class="bp-empty">Nada por perto.<br>Arraste um item para cá para largar no chão.</div>';
    for (const entry of list) {
      const row = document.createElement('div');
      row.className = 'bp-g'; row.dataset.ground = entry.id;
      const art = entry.item.kind === 'weapon' ? `<img class="bp-ico" style="object-fit:contain;mix-blend-mode:screen" src="${catalog[entry.item.ref]?.thumb || ''}" alt="">` : entry.item.kind === 'mag' ? svgMag() : entry.item.kind === 'ammo' ? svgAmmo() : entry.item.kind === 'optic' ? svgOptic(false) : svgMisc();
      row.innerHTML = `${art}<span>${itemName(entry.item)}</span><b style="color:var(--amber2);font-size:9px">${itemCount(entry.item)}</b>`;
      box.append(row);
    }
  }
  function renderSlots() {
    const box = $('#bpSlots'); box.innerHTML = '';
    const held = hooks.activeSlot();
    SLOT_ORDER.forEach((slot, i) => {
      const it = inv.slots[slot];
      const el = document.createElement('div');
      el.dataset.slot = slot;
      if (!it) { el.className = 'bp-slot empty'; el.innerHTML = `<span class="bp-sl">${SLOT_LABELS[slot]}</span><span>ARRASTE UMA ${slot === 'sidearm' ? 'PISTOLA' : 'ARMA'}</span>`; box.append(el); return; }
      el.className = 'bp-slot' + (held === slot ? ' held' : '') + (selected?.slot === slot ? ' sel' : '');
      el.dataset.uid = it.uid;
      const info = inv.ammoInfo(it.ref);
      const ammoTxt = info.feed === 'mag' ? (it.mag ? `${it.mag.rounds}/${it.mag.cap}` : 'SEM CARR.') : `${it.rounds || 0}/${inv.magCap(it.ref)}`;
      el.innerHTML = `<span class="bp-sl">${SLOT_LABELS[slot]}${held === slot ? ' · NA MÃO' : ''}</span><span class="bp-key">${i + 1}</span><img src="${catalog[it.ref]?.thumb || ''}" alt=""><span class="bp-sn">${wLabel(it.ref)}</span><span class="bp-sa">${ammoTxt}</span><span class="bp-so">${CALIBERS[info.caliber]?.label || ''} · ${info.feed === 'mag' ? 'carregador' : 'carga interna'}${it.optic ? ' · ' + opticLabel(it.optic.ref) : ''}</span>`;
      box.append(el);
    });
  }
  function renderGrids() {
    const box = $('#bpGrids'); box.innerHTML = '';
    const cell = parseFloat(getComputedStyle(panel).getPropertyValue('--cell')) || 34;
    for (const group of ['pockets', 'vest', 'backpack']) {
      const mods = inv.containers.filter(c => c.group === group);
      const total = mods.reduce((s, c) => s + c.w * c.h, 0);
      const used = inv.items.filter(it => mods.some(c => c.id === it.container)).reduce((s, it) => s + it.w * it.h, 0);
      const g = document.createElement('div'); g.className = 'bp-group';
      g.innerHTML = `<div class="bp-h">${GROUP_LABELS[group]} <small>${total - used}/${total} livres</small></div>`;
      const wrap = document.createElement('div'); wrap.className = 'bp-mods';
      for (const c of mods) {
        const mod = document.createElement('div');
        mod.className = 'bp-mod'; mod.dataset.container = c.id;
        mod.style.width = c.w * cell + 'px'; mod.style.height = c.h * cell + 'px';
        if (group === 'backpack') mod.style.flexBasis = '100%', mod.style.maxWidth = c.w * cell + 'px';
        for (const it of inv.items.filter(it => it.container === c.id)) {
          const el = document.createElement('div');
          const {rot, html} = itemInner(it, it.w, it.h);
          el.className = `bp-it k-${it.kind}` + (rot ? ' rot' : '') + (selected?.uid === it.uid ? ' sel' : '') + (filling.has(it.uid) ? ' filling' : '');
          el.dataset.uid = it.uid;
          el.style.left = it.x * cell + 'px'; el.style.top = it.y * cell + 'px';
          el.style.width = it.w * cell - 2 + 'px'; el.style.height = it.h * cell - 2 + 'px';
          el.style.setProperty('--w', it.w * cell - 2 + 'px'); el.style.setProperty('--h', it.h * cell - 2 + 'px');
          el.innerHTML = html;
          mod.append(el);
        }
        wrap.append(mod);
      }
      g.append(wrap); box.append(g);
    }
    const bp = inv.containers.filter(c => c.group === 'backpack');
    const bpTotal = bp.reduce((s, c) => s + c.w * c.h, 0), bpUsed = inv.items.filter(it => bp.some(c => c.id === it.container)).reduce((s, it) => s + it.w * it.h, 0);
    $('#bpFree').textContent = `${bpUsed}/${bpTotal}`;
    $('#bpLoose').textContent = String(inv.items.filter(it => it.kind === 'ammo').reduce((s, it) => s + it.count, 0));
  }

  function selectedItem() {
    if (!selected) return null;
    if (selected.slot) return inv.slots[selected.slot];
    if (selected.uid) return inv.byUid(selected.uid);
    return null;
  }
  function button(label, fn, cls = '') { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cls) b.className = cls; b.addEventListener('click', e => { e.stopPropagation(); fn(); }); return b; }
  function renderBar() {
    const bar = $('#bpBar'); bar.innerHTML = '';
    const it = selectedItem();
    const info = document.createElement('div'); info.className = 'bp-info';
    if (!it) { info.innerHTML = '<b>MOCHILA</b>Toque num item para ver as ações. Segure e arraste para mover, equipar num slot ou largar em PRÓXIMO. Girar: R ou botão GIRAR durante o arraste.'; bar.append(info); return; }
    let detail = '';
    if (it.kind === 'weapon') { const a = inv.ammoInfo(it.ref); detail = `${CALIBERS[a.caliber]?.label} · ${a.feed === 'mag' ? (it.mag ? `carregador ${it.mag.rounds}/${it.mag.cap}` : 'sem carregador') : `${it.rounds || 0}/${inv.magCap(it.ref)} na arma`}${it.optic ? ' · ' + opticLabel(it.optic.ref) : ''} · reserva ${selected.slot ? inv.reserveFor(selected.slot) : '—'}`; }
    else if (it.kind === 'mag') detail = `${it.rounds}/${it.cap} cartuchos ${CALIBERS[inv.ammoInfo(it.ref).caliber]?.label} · soltos: ${inv.looseAmmo(inv.ammoInfo(it.ref).caliber)}`;
    else if (it.kind === 'ammo') detail = `${it.count} cartuchos soltos · encha carregadores com eles`;
    else if (it.kind === 'optic') detail = `Mira acoplável · ${it.w > 1 ? 'luneta' : 'compacta'}`;
    else detail = `${it.count} unidade(s)`;
    info.innerHTML = `<b>${itemName(it)}</b>${detail}`;
    bar.append(info);
    const act = hooks.actions;
    if (it.kind === 'weapon') {
      if (selected.slot) {
        bar.append(button(hooks.activeSlot() === selected.slot ? 'GUARDAR' : 'NA MÃO', () => { act.draw(selected.slot); refresh(); }, 'main'));
        if (it.mag) bar.append(button('TIRAR CARREGADOR', () => { act.beforeChange(); if (!inv.removeMagFromWeapon({slot: selected.slot})) hooks.say('SEM ESPAÇO NA MOCHILA'); changed(); }));
        else if (inv.ammoInfo(it.ref).feed === 'mag') bar.append(button('POR CARREGADOR', () => { act.reload(); refresh(); }));
        if (it.optic) bar.append(button('TIRAR MIRA', () => { if (!inv.detachOptic({slot: selected.slot})) hooks.say('SEM ESPAÇO NA MOCHILA'); changed(); }));
        bar.append(button('PARA A MOCHILA', () => { act.beforeChange(); const s = selected.slot; if (inv.unequip(s)) { selected = null; act.slotEmptied(s); } else hooks.say('SEM ESPAÇO NA MOCHILA'); changed(); }));
      } else {
        const target = SLOT_ORDER.find(s => inv.slotAccepts(s, it) && !inv.slots[s]) || SLOT_ORDER.find(s => inv.slotAccepts(s, it));
        bar.append(button('EQUIPAR', () => { act.beforeChange(); if (inv.equip(it.uid, target)) { selected = {slot: target}; act.slotChanged(target); } else hooks.say('SEM ESPAÇO PARA TROCAR'); changed(); }, 'main'));
        bar.append(button('GIRAR', () => { inv.rotate(it.uid); changed(); }));
      }
    }
    if (it.kind === 'mag') {
      bar.append(button(filling.has(it.uid) ? 'PARAR' : 'ENCHER', () => { filling.has(it.uid) ? stopFill(it.uid) : startFill(it.uid); refresh(); }, 'main'));
      if (it.rounds > 0) bar.append(button('ESVAZIAR', () => { stopFill(it.uid); inv.unloadMag(it.uid); changed(); }));
      const slot = SLOT_ORDER.find(s => inv.slots[s]?.ref === it.ref);
      if (slot) bar.append(button('NA ARMA', () => { act.beforeChange(); inv.insertMag({slot}, it.uid); selected = {slot}; changed(); }));
      bar.append(button('GIRAR', () => { inv.rotate(it.uid); changed(); }));
    }
    if (it.kind === 'optic') {
      const slot = hooks.activeSlot() || SLOT_ORDER.find(s => inv.slots[s]);
      const w = slot && inv.slots[slot];
      if (w && hooks.acceptsOptic(w.ref, it.ref)) bar.append(button('ACOPLAR NA ' + wLabel(w.ref), () => { if (inv.attachOptic({slot}, it.uid)) { selected = {slot}; hooks.say(opticLabel(it.ref) + ' NA ' + wLabel(w.ref)); } changed(); }, 'main'));
      if (it.w !== it.h) bar.append(button('GIRAR', () => { inv.rotate(it.uid); changed(); }));
    }
    if (it.kind === 'ammo' || it.kind === 'misc') if (it.w !== it.h) bar.append(button('GIRAR', () => { inv.rotate(it.uid); changed(); }));
    bar.append(button('LARGAR', () => { dropSelected(); }, 'warn'));
  }

  function dropSelected() {
    const it = selectedItem();
    if (!it) return;
    hooks.actions.beforeChange();
    if (it.uid) stopFill(it.uid);
    const slot = selected.slot;
    const item = inv.takeOut(slot ? {slot} : it.uid);
    if (item) { hooks.drop(item); if (slot) hooks.actions.slotEmptied(slot); hooks.say('LARGADO — ' + itemName(item)); }
    selected = null;
    changed();
  }

  function startFill(uid) {
    if (filling.has(uid)) return;
    const mag = inv.byUid(uid);
    if (!mag) return;
    if (inv.looseAmmo(inv.ammoInfo(mag.ref).caliber) <= 0) { hooks.say('SEM CARTUCHOS ' + CALIBERS[inv.ammoInfo(mag.ref).caliber]?.label); return; }
    const t = setInterval(() => {
      const got = inv.fillMagStep(uid, 1);
      if (!got) { stopFill(uid); hooks.say(inv.byUid(uid)?.rounds >= inv.byUid(uid)?.cap ? 'CARREGADOR CHEIO' : 'ACABARAM OS CARTUCHOS'); changed(); return; }
      const el = panel.querySelector(`.bp-it[data-uid="${uid}"]`);
      const m = inv.byUid(uid);
      if (el && m) { el.querySelector('.bp-c').textContent = `${m.rounds}/${m.cap}`; const f = el.querySelector('.bp-fill'); if (f) f.style.width = Math.round(100 * m.rounds / m.cap) + '%'; }
      hooks.actions.ammoChanged();
    }, hooks.fillMs?.() ?? 120);
    filling.set(uid, t);
  }
  function stopFill(uid) { const t = filling.get(uid); if (t) clearInterval(t); filling.delete(uid); }
  function stopAllFill() { for (const uid of [...filling.keys()]) stopFill(uid); }

  // O jogo chama render() com frequência (a cada coleta); só redesenha se algo mudou.
  let lastSig = '';
  function signature() {
    const parts = [hooks.activeSlot() || '-', selected ? (selected.slot || selected.uid) : '-', [...filling.keys()].join(',')];
    for (const s of SLOT_ORDER) { const w = inv.slots[s]; parts.push(w ? `${w.uid}:${w.mag?.uid || ''}:${w.mag?.rounds ?? w.rounds}:${w.optic?.uid || ''}` : '0'); }
    for (const it of inv.items) parts.push(`${it.uid}@${it.container}:${it.x},${it.y},${it.w}x${it.h}:${it.rounds ?? it.count ?? ''}`);
    for (const g of hooks.groundNearby()) parts.push('g' + g.id);
    return parts.join('|');
  }
  function refresh(force = false) {
    if (drag) return;
    const sig = signature();
    if (!force && sig === lastSig) return;
    lastSig = sig;
    renderGround(); renderSlots(); renderGrids(); renderBar();
  }
  function changed() { hooks.actions.ammoChanged(); refresh(); }

  // Arrastar: ponteiro unificado (toque e mouse).
  let drag = null;
  const cellSize = () => parseFloat(getComputedStyle(panel).getPropertyValue('--cell')) || 34;
  function sourceItem(src) { return src.slot ? inv.slots[src.slot] : src.ground ? src.ground.item : inv.byUid(src.uid); }
  panel.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const itEl = e.target.closest('.bp-it,.bp-slot[data-uid],.bp-g');
    if (!itEl) { if (e.target.closest('.bp-mod,.bp-col')) { /* toque no vazio */ } return; }
    const src = itEl.dataset.slot ? {slot: itEl.dataset.slot} : itEl.dataset.ground ? {ground: hooks.groundNearby().find(g => g.id === itEl.dataset.ground)} : {uid: itEl.dataset.uid};
    if (src.ground === undefined && itEl.dataset.ground) return;
    const r = itEl.getBoundingClientRect();
    const item = sourceItem(src);
    if (!item) return;
    const fromGrid = !!src.uid;
    const d = drag = {src, item, el: itEl, x0: e.clientX, y0: e.clientY, cx: e.clientX, cy: e.clientY, offX: fromGrid ? e.clientX - r.left : cellSize() * .5, offY: fromGrid ? e.clientY - r.top : cellSize() * .5, w: item.w, h: item.h, active: false, pid: e.pointerId, touch: e.pointerType === 'touch'};
    if (d.touch) {
      // Toque: segurar 0,22 s para arrastar; deslizar antes disso rola a lista.
      d.armTimer = setTimeout(() => { if (drag === d) { d.armed = true; navigator.vibrate?.(12); activate(); } }, 220);
    } else itEl.setPointerCapture?.(e.pointerId);
  });
  panel.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    drag.cx = e.clientX; drag.cy = e.clientY;
    if (!drag.active) {
      const moved = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) >= 8;
      if (drag.touch) { if (moved) { clearTimeout(drag.armTimer); drag = null; } return; }
      if (!moved) return;
      activate();
    }
    moveGhost();
    autoScroll();
    hover();
  });
  function activate() {
    if (!drag || drag.active) return;
    drag.active = true;
    panel.classList.add('dragmode');
    drag.el.classList.add('dragging');
    const g = document.createElement('div');
    g.className = `bp-it bp-ghost k-${drag.item.kind}`;
    document.body.append(g);
    drag.ghost = g;
    paintGhost();
    moveGhost();
  }
  function moveGhost() { if (drag?.ghost) { drag.ghost.style.left = drag.cx - drag.offX + 'px'; drag.ghost.style.top = drag.cy - drag.offY + 'px'; } }
  // Arrastando perto da borda de uma coluna: rola a coluna.
  function autoScroll() {
    const col = document.elementFromPoint(drag.cx, drag.cy)?.closest('.bp-col');
    if (!col) return;
    const r = col.getBoundingClientRect();
    if (drag.cy < r.top + 40) col.scrollTop -= 14;
    else if (drag.cy > r.bottom - 40) col.scrollTop += 14;
  }
  panel.addEventListener('touchmove', e => { if (drag?.armed || drag?.active) e.preventDefault(); }, {passive: false});
  function paintGhost() {
    const c = cellSize(), g = drag.ghost;
    const {rot, html} = itemInner(drag.item, drag.w, drag.h);
    g.classList.toggle('rot', rot);
    g.style.width = drag.w * c - 2 + 'px'; g.style.height = drag.h * c - 2 + 'px';
    g.style.setProperty('--w', drag.w * c - 2 + 'px'); g.style.setProperty('--h', drag.h * c - 2 + 'px');
    g.innerHTML = html;
  }
  function clearHover() {
    panel.querySelectorAll('.bp-prev').forEach(p => p.remove());
    panel.querySelectorAll('.drop-ok,.drop-bad').forEach(p => p.classList.remove('drop-ok', 'drop-bad'));
  }
  function target() {
    if (drag.cx === undefined) return null;
    const el = document.elementFromPoint(drag.cx, drag.cy);
    if (!el) return null;
    const mod = el.closest('.bp-mod');
    if (mod) {
      const r = mod.getBoundingClientRect(), c = cellSize();
      const x = Math.round((drag.cx - drag.offX - r.left) / c), y = Math.round((drag.cy - drag.offY - r.top) / c);
      // Munição solta em cima de um carregador do mesmo calibre: encher.
      const under = el.closest('.bp-it') && inv.byUid(el.closest('.bp-it').dataset.uid);
      if (under && under.uid !== drag.item.uid) {
        if (drag.item.kind === 'ammo' && under.kind === 'mag' && inv.ammoInfo(under.ref).caliber === drag.item.ref) return {type: 'fill', mag: under, el: el.closest('.bp-it')};
        if (drag.item.kind === 'mag' && under.kind === 'weapon' && under.ref === drag.item.ref) return {type: 'magweapon', weapon: under, el: el.closest('.bp-it')};
        if (drag.item.kind === 'optic' && under.kind === 'weapon' && hooks.acceptsOptic(under.ref, drag.item.ref)) return {type: 'opticweapon', weapon: under, el: el.closest('.bp-it')};
      }
      return {type: 'grid', mod, container: mod.dataset.container, x, y};
    }
    const slotEl = el.closest('.bp-slot');
    if (slotEl) return {type: 'slot', slot: slotEl.dataset.slot, el: slotEl};
    if (el.closest('.bp-ground') || el.closest('.bp-col')?.querySelector('#bpGround')) return {type: 'ground', el: $('#bpGround')};
    return null;
  }
  function slotDropOk(t) {
    const it = drag.item, w = inv.slots[t.slot];
    if (it.kind === 'weapon') return inv.slotAccepts(t.slot, it);
    if (it.kind === 'mag') return !!w && w.ref === it.ref;
    if (it.kind === 'optic') return !!w && hooks.acceptsOptic(w.ref, it.ref);
    return false;
  }
  function hover() {
    clearHover();
    const t = target();
    drag.t = t;
    if (!t) return;
    if (t.type === 'grid') {
      const ok = drag.src.uid || drag.src.slot || drag.src.ground ? inv.fits(t.container, t.x, t.y, drag.w, drag.h, drag.item.uid) : false;
      const c = cellSize(), p = document.createElement('div');
      p.className = 'bp-prev' + (ok ? '' : ' bad');
      Object.assign(p.style, {left: t.x * c + 'px', top: t.y * c + 'px', width: drag.w * c + 'px', height: drag.h * c + 'px'});
      t.mod.append(p);
    } else if (t.type === 'slot') t.el.classList.add(slotDropOk(t) ? 'drop-ok' : 'drop-bad');
    else if (t.el) t.el.classList.add(t.type === 'ground' ? (drag.src.ground ? 'drop-bad' : 'drop-ok') : 'drop-ok');
  }
  function finishDrag(e) {
    if (!drag || (e && e.pointerId !== drag.pid)) return;
    const d = drag; drag = null;
    clearTimeout(d.armTimer);
    panel.classList.remove('dragmode');
    clearHover();
    d.ghost?.remove();
    d.el.classList.remove('dragging');
    if (!d.active) {
      // Toque curto: seleciona (ou pega do chão).
      if (d.src.ground) { pickup(d.src.ground); return; }
      selected = d.src.slot ? {slot: d.src.slot} : {uid: d.src.uid};
      refresh();
      return;
    }
    const t = d.t;
    if (!t) { refresh(); return; }
    const act = hooks.actions;
    act.beforeChange();
    const item = d.item;
    if (t.type === 'grid') {
      if (d.src.ground) {
        if (inv.fits(t.container, t.x, t.y, d.w, d.h)) { Object.assign(item, {w: d.w, h: d.h}); hooks.pickup(d.src.ground, {container: t.container, x: t.x, y: t.y}); }
      } else {
        const rotated = d.w !== item.w;
        if (d.src.slot && inv.moveTo({slot: d.src.slot}, t.container, t.x, t.y, rotated)) act.slotEmptied(d.src.slot);
        else if (d.src.uid) inv.moveTo(d.src.uid, t.container, t.x, t.y, rotated);
      }
    } else if (t.type === 'fill') {
      const need = t.mag.cap - t.mag.rounds, n = Math.min(need, item.count);
      item.count -= n; t.mag.rounds += n;
      if (item.count <= 0) inv.takeOut(item.uid);
      hooks.say(n ? `CARREGADOR +${n}` : 'CARREGADOR CHEIO');
    } else if (t.type === 'magweapon') {
      inv.insertMag(t.weapon.uid, item.uid);
    } else if (t.type === 'opticweapon') {
      inv.attachOptic(t.weapon.uid, item.uid);
    } else if (t.type === 'slot') {
      if (item.kind === 'weapon') {
        if (d.src.slot && d.src.slot !== t.slot) { if (inv.swapSlots(d.src.slot, t.slot)) { act.slotChanged(t.slot); act.slotChanged(d.src.slot); } }
        else if (d.src.uid) { if (inv.equip(item.uid, t.slot)) act.slotChanged(t.slot); else hooks.say(inv.slotAccepts(t.slot, item) ? 'SEM ESPAÇO PARA TROCAR' : 'ARMA INCOMPATÍVEL COM ESTE SLOT'); }
        else if (d.src.ground) { if (!inv.slots[t.slot] && inv.slotAccepts(t.slot, item)) { hooks.pickup(d.src.ground, {slot: t.slot}); act.slotChanged(t.slot); } }
      } else if (item.kind === 'mag' && d.src.uid && slotDropOk(t)) inv.insertMag({slot: t.slot}, item.uid);
      else if (item.kind === 'optic' && d.src.uid && slotDropOk(t)) { if (inv.attachOptic({slot: t.slot}, item.uid)) hooks.say(opticLabel(item.ref) + ' NA ' + wLabel(inv.slots[t.slot].ref)); }
    } else if (t.type === 'ground' && !d.src.ground) {
      if (d.src.uid) stopFill(d.src.uid);
      const out = inv.takeOut(d.src.slot ? {slot: d.src.slot} : d.src.uid);
      if (out) { hooks.drop(out); if (d.src.slot) act.slotEmptied(d.src.slot); hooks.say('LARGADO — ' + itemName(out)); }
      selected = null;
    }
    changed();
  }
  function pickup(entry) {
    hooks.actions.beforeChange();
    if (!hooks.pickup(entry)) hooks.say('SEM ESPAÇO NA MOCHILA');
    else hooks.say('PEGOU — ' + itemName(entry.item));
    changed();
  }
  panel.addEventListener('pointerup', finishDrag);
  panel.addEventListener('pointercancel', e => { if (drag) { drag.t = null; finishDrag(e); } });
  function rotateDrag() {
    if (!drag?.active || drag.item.w === drag.item.h && drag.w === drag.h) return;
    [drag.w, drag.h] = [drag.h, drag.w];
    [drag.offX, drag.offY] = [drag.offY, drag.offX];
    paintGhost();
    if (drag.cx !== undefined) { drag.ghost.style.left = drag.cx - drag.offX + 'px'; drag.ghost.style.top = drag.cy - drag.offY + 'px'; }
    hover();
  }
  $('#bpRot').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); rotateDrag(); });
  document.addEventListener('keydown', e => {
    if (!panel.classList.contains('open')) return;
    if (e.code === 'KeyR' && drag?.active) { e.preventDefault(); e.stopImmediatePropagation(); rotateDrag(); }
    if (e.code === 'Escape') { selected = null; refresh(); }
  }, true);

  return {
    render: () => refresh(false),
    clearSelection() { selected = null; },
    stopAllFill, get filling() { return filling.size > 0; },
    itemName
  };
}
