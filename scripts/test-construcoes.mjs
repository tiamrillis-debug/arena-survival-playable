#!/usr/bin/env node
// Teste das construções novas no mapa da Vila Esperança (assets/construcoes).
// Abre o jogo com ?mapa=blender, vai até casas substituídas e confere:
// casa antiga escondida, modelo novo no lugar, colisões, portas que abrem e
// deixam entrar, pontos de loot e ausência de erros. Salva prints em /tmp.
//
// Uso: node scripts/test-construcoes.mjs http://localhost:8765/index.html [pasta-dos-prints]
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const url = process.argv[2] || 'http://localhost:8765/index.html';
const shots = process.argv[3] || '/tmp/construcoes';
fs.mkdirSync(shots, {recursive: true});
const failures = [];
const check = (ok, message) => { console.log((ok ? 'ok   ' : 'FALHA ') + message); if (!ok) failures.push(message); };

const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const page = await browser.newPage({viewport: {width: 1280, height: 640}});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
await page.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; });
await page.route(/\/index\.html(\?.*)?$/, async route => {
  const response = await route.fetch();
  const body = (await response.text()).replace('function reset(){', 'window.__arena=()=>({mapState,player,blocked,movePlayer,maintainPlayerSupport,toggleNearestDoor,playerFeetY,camera,graphics});function reset(){');
  await route.fulfill({response, body});
});
const catalog = JSON.parse(fs.readFileSync(new URL('../prototype/assets/construcoes/catalogo.json', import.meta.url)));
await page.goto(url + '?mapa=blender&graficos=alto'); await page.waitForTimeout(6000);
await page.click('#mapBtn', {timeout: 120000}); await page.waitForTimeout(6000);

// Vai até a primeira casa substituída de cada modelo.
// SO=I01,I02 testa só esses modelos (lote novo); sem SO testa o catálogo todo.
const SO = process.env.SO ? process.env.SO.split(',') : null;
const targets = [], placed = {};
for (const id of Object.keys(catalog.modelos)) {
  if (SO && !SO.includes(id)) continue;
  // PREFIXO=P2_ testa a construção posta por aquela fase (ex.: a Vila nova do urbanismo).
  const s = process.env.PREFIXO ? null : catalog.substituicoes.find(x => x.modelo === id && !x.ocultar);
  if (s) { targets.push(s); continue; }
  let i = process.env.PREFIXO ? (catalog.adicoes || []).findIndex(x => x.modelo === id && String(x.id).startsWith(process.env.PREFIXO)) : -1;
  if (i < 0) i = (catalog.adicoes || []).findIndex(x => x.modelo === id);
  if (i >= 0) { const a = catalog.adicoes[i]; targets.push({...a, alvo: `ADD_${a.id || i}`, chunk: `${Math.floor(a.x / 250)}_${Math.floor(a.z / 250)}`}); }
}
for (const sub of targets) {
  const raio = catalog.modelos[sub.modelo]?.classe === 'XG' ? 80 : 14;
  const where = await page.evaluate(async ({alvo, chunkHint, raio}) => {
    const A = window.__arena(), M = A.mapState;
    const chunkId = chunkHint || /^BLD_(-?\d+_-?\d+)_/.exec(alvo)[1], chunk = M.chunks.find(c => c.id === chunkId);
    const cx = (chunk.bounds[0] + chunk.bounds[2]) / 2, cz = (chunk.bounds[1] + chunk.bounds[3]) / 2;
    A.player.x = cx; A.player.z = cz; A.player.verticalPosition = A.playerFeetY(A.player.x, A.player.z);
    for (let i = 0; i < 80; i++) { await new Promise(r => setTimeout(r, 250)); if (chunk.state === 'ready' && chunk.lod === 0) break; }
    let found = null; chunk.group.traverse(o => { if (o.name.endsWith(`(${alvo})`)) found = o; });
    const old = chunk.group.getObjectByName(alvo);
    if (!found) return {ok: false, state: chunk.state, lod: chunk.lod};
    found.updateMatrixWorld(true);
    const wp = found.getWorldPosition(new found.position.constructor()), wq = found.getWorldQuaternion(new found.quaternion.constructor());
    const fwd = new found.position.constructor(0, 0, 1).applyQuaternion(wq);
    return {ok: true, x: wp.x, y: wp.y, z: wp.z, yaw: Math.atan2(fwd.x, fwd.z), oldVisible: old?.visible,
      ownColliders: chunk.colliders.filter(c => /_casa_[sa]\d+_[A-Z]\d\d_/.test(c.name) && Math.hypot(c.x - wp.x, c.z - wp.z) < raio).length,
      newColliders: chunk.colliders.filter(c => /_casa_[sa]\d+_[A-Z]\d\d_/.test(c.name)).length,
      doors: M.architecture.doors.filter(d => /_casa_[sa]\d+_[A-Z]\d\d_/.test(d.id)).length, loot: chunk.loot.filter(l => /_[sa]\d+_/.test(l.id)).length};
  }, {alvo: sub.alvo, chunkHint: sub.chunk || null, raio});
  check(where.ok, `${sub.modelo} carregada no lugar de ${sub.alvo}` + (where.ok ? '' : ` (${JSON.stringify(where)})`));
  if (!where.ok) continue;
  placed[sub.modelo] = where;
  if (!sub.chunk) check(where.oldVisible === false, `${sub.modelo}: casa antiga escondida`);
  else check(Math.abs(where.y - sub.y) < .01, `${sub.modelo}: construção nova em lugar vazio na altura do chão (${where.y.toFixed(2)})`);
  check(where.ownColliders > 20, `${sub.modelo}: colisões em volta do próprio modelo (${where.ownColliders})`);
  check(where.newColliders > 20, `${sub.modelo}: colisões do modelo novo no bloco (${where.newColliders})`);
  check(where.doors >= 3, `${sub.modelo}: portas detectadas nas casas novas do bloco (${where.doors})`);
  check(where.loot >= 3, `${sub.modelo}: pontos de loot nas casas novas do bloco (${where.loot})`);
  // Fotos: frente em três quartos (de fora) e sala por dentro.
  const photo = async (name, lx, lz, height, lookX, lookZ) => {
    await page.evaluate(({p, lx, lz, height, lookX, lookZ}) => {
      const A = window.__arena(), c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      const wx = p.x + lx * c + lz * s, wz = p.z - lx * s + lz * c;
      const tx = p.x + lookX * c + lookZ * s, tz = p.z - lookX * s + lookZ * c;
      A.player.x = wx; A.player.z = wz; A.player.verticalPosition = A.playerFeetY(A.player.x, A.player.z) + height;
      A.player.yaw = Math.atan2(-(tx - wx), -(tz - wz)); A.player.pitch = -.05;
    }, {p: where, lx, lz, height, lookX, lookZ});
    await page.waitForTimeout(2500);
    await page.screenshot({path: `${shots}/${name}.png`});
  };
  await photo(`${sub.modelo}_frente`, -9, 16, 0, 0, 0);
  await photo(`${sub.modelo}_rua`, 7, 22, 0, 0, 2);
  await photo(`${sub.modelo}_sala`, 2.5, 0.5, 0, -3, 4);
}

// Leva o jogador até o ponto e espera o bloco do mapa ficar pronto no LOD0.
const irAte = (x, z) => page.evaluate(async ({x, z}) => {
  const A = window.__arena(), M = A.mapState, id = `${Math.floor(x / 250)}_${Math.floor(z / 250)}`, chunk = M.chunks.find(c => c.id === id);
  A.player.x = x; A.player.z = z;
  for (let i = 0; i < 160; i++) { await new Promise(r => setTimeout(r, 250)); if (chunk.state === 'ready' && chunk.lod === 0) break; }
  return chunk.state + chunk.lod;
}, {x, z});

// Escadas dos sobrados: subir do térreo até o andar de cima (coordenadas locais do Blender: x, y).
const ESCADAS = {R04: {x: -.65, y0: -4.6, y1: .7}, R05: {x: 4.3, y0: -.2, y1: 5.3}, R06: {x: 4.3, y0: -.6, y1: 4.5},
  R08: {x: 2.45, y0: -2.1, y1: 2.8, sobe: 2.6}, R09: {x: 3.9, y0: .4, y1: 5.2}, R10: {x: -2.4, y0: .4, y1: 5.9, piso: 2.6},
  R13: {x: 0, y0: -9.4, y1: -5.0, sobe: .7}, R14: {x: -1.5, y0: .95, y1: 5.3, piso: .4},
  F01: {x: -9.1, y0: -1.5, y1: 2.6, piso: .2, sobe: 3.0}, F03: {x: 5.6, y0: -1.2, y1: 3.4, piso: .2, sobe: 3.2}};
for (const [modelo, e] of Object.entries(ESCADAS)) {
  const p = placed[modelo]; if (!p) continue;
  await irAte(p.x, p.z);
  const r = await page.evaluate(async ({p, e}) => {
    const A = window.__arena(), P = A.player, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const W = (bx, by) => [p.x + bx * c + (-by) * s, p.z - bx * s + (-by) * c];
    const [sx, sz] = W(e.x, e.y0), [ex, ez] = W(e.x, e.y1);
    P.x = sx; P.z = sz; P.verticalPosition = e.piso ? p.y + e.piso : A.playerFeetY(P.x, P.z); P.isGrounded = true;
    for (let i = 0; i < 30; i++) A.maintainPlayerSupport();
    const base = P.verticalPosition; let L = Math.hypot(ex - sx, ez - sz); const dx = (ex - sx) / L * .06, dz = (ez - sz) / L * .06;
    for (let i = 0; i < L / .06 + 20; i++) { A.maintainPlayerSupport(); A.movePlayer(dx, dz); A.maintainPlayerSupport(); }
    for (let i = 0; i < 20; i++) A.maintainPlayerSupport();
    const avanco = ((P.x - sx) * (ex - sx) + (P.z - sz) * (ez - sz)) / L;
    return {subiu: P.verticalPosition - base, chegou: Math.max(0, L - avanco), base, fim: P.verticalPosition};
  }, {p, e});
  check(r.subiu > (e.sobe || 2.8) && r.chegou < .8, `${modelo}: escada leva ao andar de cima (subiu ${r.subiu.toFixed(2)} m, ficou a ${r.chegou.toFixed(2)} m do topo)`);
}

// Porão da sede de fazenda (R10): entra pela porta dos fundos, no nível do chão.
if (placed.R10) {
  await irAte(placed.R10.x, placed.R10.z);
  const r = await page.evaluate(async p => {
    const A = window.__arena(), P = A.player, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const W = (bx, by) => [p.x + bx * c + (-by) * s, p.z - bx * s + (-by) * c];
    const [sx, sz] = W(-3.0, 9.6), [ex, ez] = W(-3.0, 4.5);
    P.x = sx; P.z = sz; P.verticalPosition = A.playerFeetY(P.x, P.z); P.isGrounded = true;
    for (let i = 0; i < 10; i++) A.maintainPlayerSupport();
    const [dx0, dz0] = W(-3.0, 8.4);
    const L = Math.hypot(ex - sx, ez - sz), dx = (ex - sx) / L * .06, dz = (ez - sz) / L * .06;
    for (let i = 0; i < 12; i++) { A.maintainPlayerSupport(); A.movePlayer(dx, dz); }
    const door = A.mapState.architecture.doors.filter(d => Math.hypot(d.collider.x - dx0, d.collider.z - dz0) < 1.2)[0];
    if (door && !door.open) A.toggleNearestDoor();
    for (let i = 0; i < L / .06 + 5; i++) { A.maintainPlayerSupport(); A.movePlayer(dx, dz); A.maintainPlayerSupport(); }
    const avanco = ((P.x - sx) * (ex - sx) + (P.z - sz) * (ez - sz)) / L;
    return {porta: !!door, falta: L - avanco, pe: P.verticalPosition - p.y};
  }, placed.R10);
  check(r.porta && r.falta < .8 && r.pe < .6, `R10: porão acessível pela porta dos fundos (porta ${r.porta}, faltou ${r.falta.toFixed(2)} m, pé a ${r.pe.toFixed(2)} m)`);
}

// Entradas pela porta da frente, saindo do chão do lado de fora (degraus até o piso).
const ENTRADAS = {R12: {x: -2.4, y0: -8.0, y1: -3.5}, R14: {x: -1.0, y0: -9.0, y1: -3.0}, C01: {x: -2.0, y0: -9.0, y1: -3.0}, C06: {x: -2.2, y0: -3.5, y1: 2.0},
  B05: {x: 1.0, y0: -10.0, y1: -4.5}, C02: {x: -5.5, y0: -11.0, y1: -1.0}, C04: {x: .4, y0: -10.0, y1: -3.0},
  I03: {x: 0.0, y0: -10.0, y1: -6.0}, I04: {x: 0.0, y0: -10.0, y1: -5.5},
  I05: {x: 0.0, y0: -14.5, y1: -6.0}, I01: {x: 0.0, y0: -18.0, y1: 7.6}, I02: {x: 0.0, y0: -31.0, y1: -12.0},
  M04: {x: -3.5, y0: -9.5, y1: -3.0}, 'M05 comando': {modelo: 'M05', x: 22.0, y0: -40.0, y1: -33.0},
  I06: {x: 0.0, y0: -17.0, y1: -8.0}, F07: {x: 0.0, y0: -18.0, y1: -9.0}};
for (const [modelo, e] of Object.entries(ENTRADAS)) {
  const p = placed[e.modelo || modelo]; if (!p) continue;
  await irAte(p.x, p.z);
  const r = await page.evaluate(async ({p, e}) => {
    const A = window.__arena(), P = A.player, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const W = (bx, by) => [p.x + bx * c + (-by) * s, p.z - bx * s + (-by) * c];
    const [sx, sz] = W(e.x, e.y0), [ex, ez] = W(e.x, e.y1);
    P.x = sx; P.z = sz; P.verticalPosition = A.playerFeetY(P.x, P.z); P.isGrounded = true;
    for (let i = 0; i < 10; i++) A.maintainPlayerSupport();
    const L = Math.hypot(ex - sx, ez - sz), dx = (ex - sx) / L * .06, dz = (ez - sz) / L * .06;
    let aberta = false;
    for (let i = 0; i < L / .06 + 25; i++) {
      A.maintainPlayerSupport(); A.movePlayer(dx, dz); A.maintainPlayerSupport();
      const d = A.mapState.architecture.doors.find(d => !d.open && Math.hypot(d.collider.x - P.x, d.collider.z - P.z) < 1.3);
      if (d) { A.toggleNearestDoor(); aberta = true; }
    }
    const avanco = ((P.x - sx) * (ex - sx) + (P.z - sz) * (ez - sz)) / L;
    return {falta: L - avanco, piso: P.verticalPosition - p.y, aberta};
  }, {p, e});
  check(r.falta < .6 && r.piso > .3, `${modelo}: entra pela frente subindo os degraus (faltou ${r.falta.toFixed(2)} m, piso a ${r.piso.toFixed(2)} m)`);
}

// Prédios: sobe a escada em U lance por lance até o último andar (ou o telhado).
const PREDIOS = {B01: {xa: -6.2, xb: -4.95, ya: -3.5, lances: 3}, B02: {xa: 7.2, xb: 5.95, ya: -4.5, lances: 4},
  B03: {xa: -.65, xb: .65, ya: -2.6, lances: 5}, B04: {xa: -9.2, xb: -7.95, ya: -4.5, lances: 1},
  B05: {xa: -8.2, xb: -6.95, ya: -5.5, lances: 4}, B06: {xa: -5.2, xb: -3.95, ya: -4.5, lances: 2},
  C04: {xa: 5.2, xb: 3.95, ya: 1.2, lances: 1}, I04: {xa: -8.2, xb: -6.95, ya: -5.5, lances: 1},
  I07: {xa: 9.2, xb: 7.95, ya: -6.5, lances: 1}, 'I07 torre': {modelo: 'I07', xa: -8.2, xb: -6.95, ya: 11.4, lances: 4},
  I05: {xa: -.65, xb: .65, ya: 3.44, lances: 2, piso: 2.7}, I01: {xa: -.65, xb: .65, ya: 8.4, lances: 1},
  'I02 torre': {modelo: 'I02', xa: -7.3, xb: -8.55, ya: -18.6, lances: 8},
  M01: {xa: -.55, xb: .55, ya: -1.6, lances: 2, L: 2.5, piso: 0, topo: 6.0}, M02: {xa: -.95, xb: .95, ya: -1.75, lances: 3, L: 3.12},
  'M05 comando': {modelo: 'M05', xa: 31.2, xb: 29.95, ya: -34.6, lances: 1, piso: .8},
  'F02 torre': {modelo: 'F02', xa: 9.5, xb: 10.7, ya: -1.6, lances: 6, L: 2.86, piso: .2, topo: 16.3},
  F06: {xa: -.6, xb: .6, ya: -1.85, lances: 5, L: 3.38, piso: .2, topo: 16.0},
  I06: {xa: -29.2, xb: -27.95, ya: 5.4, lances: 4}, 'F05 escritorio': {modelo: 'F05', xa: -37.2, xb: -35.95, ya: -22.6, lances: 3},
  'F05 tanques': {modelo: 'F05', xa: 23.3, xb: 24.5, ya: -18.0, lances: 4, L: 2.6, piso: .2, topo: 9.4},
  F07: {xa: -14.2, xb: -12.95, ya: -12.6, lances: 1, piso: .9}};
for (const [modelo, e] of Object.entries(PREDIOS)) {
  const p = placed[e.modelo || modelo]; if (!p) continue;
  await irAte(p.x, p.z);
  const r = await page.evaluate(async ({p, e}) => {
    const A = window.__arena(), P = A.player, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const W = (bx, by) => [p.x + bx * c + (-by) * s, p.z - bx * s + (-by) * c];
    const yb = e.ya + (e.L || 16 * .26), ante = e.ya - .7, depois = yb + .7;
    const anda = (bx, by) => {
      const [tx, tz] = W(bx, by);
      for (let i = 0; i < 400; i++) {
        const dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz);
        if (d < .05) break;
        const st = Math.min(.06, d);
        A.maintainPlayerSupport(); A.movePlayer(dx / d * st, dz / d * st); A.maintainPlayerSupport();
      }
      const [tx2, tz2] = W(bx, by);
      return Math.hypot(tx2 - P.x, tz2 - P.z);
    };
    [P.x, P.z] = W(e.xa, ante); P.verticalPosition = p.y + (e.piso ?? .4); P.isGrounded = true;
    for (let i = 0; i < 20; i++) A.maintainPlayerSupport();
    const base = P.verticalPosition, log = [];
    let erro = 0;
    for (let k = 0; k < e.lances; k++) {
      const par = k % 2 === 0, x = par ? e.xa : e.xb;
      erro = Math.max(erro, anda(x, par ? ante : depois));
      erro = Math.max(erro, anda(x, par ? depois : ante));
      for (let i = 0; i < 20; i++) A.maintainPlayerSupport();
      log.push((P.verticalPosition - base).toFixed(2));
      if (k < e.lances - 1) erro = Math.max(erro, anda(par ? e.xb : e.xa, par ? depois : ante));
    }
    return {subiu: P.verticalPosition - base, base: base - p.y, erro, log: log.join(' ')};
  }, {p, e});
  const alvo = e.topo !== undefined ? e.topo - r.base : e.lances * 3.0;
  check(Math.abs(r.subiu - alvo) < .3 && r.erro < .6, `${modelo}: escada do prédio sobe ${e.lances} andar(es) (subiu ${r.subiu.toFixed(2)} m de ${alvo.toFixed(1)}; por lance ${r.log}; desvio ${r.erro.toFixed(2)} m)`);
}

// Portas das casas novas: fechada bloqueia, aberta deixa entrar.
const doorRun = await page.evaluate(() => {
  const A = window.__arena(), P = A.player, doors = A.mapState.architecture.doors.filter(d => /_casa_[sa]\d+_[A-Z]\d\d_/.test(d.id));
  let entered = 0, blockedClosed = 0; const log = [];
  // Só portas do térreo: a de andar de cima não se alcança do chão de fora.
  const terreo = doors.filter(d => { const c = d.collider, yaw = c.yaw || 0, k = d.openRotation < 0 ? 1 : -1; const fy = A.playerFeetY(c.x - Math.sin(yaw) * k * .75, c.z - Math.cos(yaw) * k * .75); return Math.abs(c.y - fy) < 1.2; });
  const sample = terreo.slice(0, 12);
  for (const d of sample) {
    const c = d.collider, yaw = c.yaw || 0, inside = d.openRotation < 0 ? 1 : -1, nx = Math.sin(yaw) * inside, nz = Math.cos(yaw) * inside;
    const start = () => { P.x = c.x - nx * .75; P.z = c.z - nz * .75; P.yaw = Math.atan2(-nx, -nz); const fy = A.playerFeetY(P.x, P.z); P.verticalPosition = c.y > fy && c.y - fy < 1.2 ? c.y : fy; P.isGrounded = true; };
    const walk = () => { for (let i = 0; i < 45; i++) { A.maintainPlayerSupport(); A.movePlayer(nx * .08, nz * .08); A.maintainPlayerSupport(); } return (P.x - c.x) * nx + (P.z - c.z) * nz; };
    if (d.open) { d.open = false; c.active = true; d.group.rotation.y = 0; }
    start(); if (walk() < 0) blockedClosed++;
    start(); A.toggleNearestDoor(); const dist = d.open ? walk() : -99; if (dist > .5) entered++; else log.push(d.id + ' ' + dist.toFixed(2) + ' open=' + d.open + ' w=' + c.w.toFixed(2) + ' yaw=' + yaw.toFixed(2));
    if (d.open) { d.open = false; c.active = true; d.group.rotation.y = 0; }
  }
  const estreitas = doors.filter(d => d.collider.w < .9).map(d => d.id + ' ' + d.collider.w.toFixed(2));
  return {tested: sample.length, entered, blockedClosed, log, estreitas, total: doors.length};
});
if (doorRun.log.length) console.log(doorRun.log.join('\n'));
check(!doorRun.estreitas.length, `nenhuma porta das casas novas mais estreita que 0,9 m (${doorRun.total} portas` + (doorRun.estreitas.length ? ': ' + doorRun.estreitas.slice(0, 5).join(', ') : '') + ')');
check(doorRun.tested > 0, `portas das casas novas testadas (${doorRun.tested})`);
check(doorRun.blockedClosed === doorRun.tested, `porta fechada bloqueia (${doorRun.blockedClosed}/${doorRun.tested})`);
check(doorRun.entered === doorRun.tested, `porta aberta deixa passar (${doorRun.entered}/${doorRun.tested})`);
check(!errors.length, 'sem erros JavaScript' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
if (failures.length) { console.error(`${failures.length} verificação(ões) falharam`); process.exit(1); }
console.log('test-construcoes: PASS');
