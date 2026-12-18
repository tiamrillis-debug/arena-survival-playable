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
const targets = [], placed = {};
for (const id of Object.keys(catalog.modelos)) { const s = catalog.substituicoes.find(x => x.modelo === id); if (s) targets.push(s); }
for (const sub of targets) {
  const where = await page.evaluate(async alvo => {
    const A = window.__arena(), M = A.mapState;
    const chunkId = /^BLD_(-?\d+_-?\d+)_/.exec(alvo)[1], chunk = M.chunks.find(c => c.id === chunkId);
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
      ownColliders: chunk.colliders.filter(c => /_casa_s\d+_R\d+_/.test(c.name) && Math.hypot(c.x - wp.x, c.z - wp.z) < 14).length,
      newColliders: chunk.colliders.filter(c => /_casa_s\d+_R\d+_/.test(c.name)).length,
      doors: M.architecture.doors.filter(d => /_casa_s\d+_R\d+_/.test(d.id)).length, loot: chunk.loot.filter(l => /_s\d+_/.test(l.id)).length};
  }, sub.alvo);
  check(where.ok, `${sub.modelo} carregada no lugar de ${sub.alvo}` + (where.ok ? '' : ` (${JSON.stringify(where)})`));
  if (!where.ok) continue;
  placed[sub.modelo] = where;
  check(where.oldVisible === false, `${sub.modelo}: casa antiga escondida`);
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

// Escadas dos sobrados: subir do térreo até o andar de cima (coordenadas locais do Blender: x, y).
const ESCADAS = {R04: {x: -.65, y0: -4.6, y1: .7}, R05: {x: 4.3, y0: -.2, y1: 5.3}, R06: {x: 4.3, y0: -.6, y1: 4.5}};
for (const [modelo, e] of Object.entries(ESCADAS)) {
  const p = placed[modelo]; if (!p) continue;
  const r = await page.evaluate(async ({p, e}) => {
    const A = window.__arena(), P = A.player, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const W = (bx, by) => [p.x + bx * c + (-by) * s, p.z - bx * s + (-by) * c];
    const [sx, sz] = W(e.x, e.y0), [ex, ez] = W(e.x, e.y1);
    P.x = sx; P.z = sz; P.verticalPosition = A.playerFeetY(P.x, P.z); P.isGrounded = true;
    for (let i = 0; i < 30; i++) { A.maintainPlayerSupport(); await new Promise(r => setTimeout(r, 10)); }
    const base = P.verticalPosition; let L = Math.hypot(ex - sx, ez - sz); const dx = (ex - sx) / L * .06, dz = (ez - sz) / L * .06;
    for (let i = 0; i < L / .06 + 20; i++) { A.maintainPlayerSupport(); A.movePlayer(dx, dz); A.maintainPlayerSupport(); if (i % 10 === 0) await new Promise(r => setTimeout(r, 0)); }
    for (let i = 0; i < 20; i++) A.maintainPlayerSupport();
    const avanco = ((P.x - sx) * (ex - sx) + (P.z - sz) * (ez - sz)) / L;
    return {subiu: P.verticalPosition - base, chegou: Math.max(0, L - avanco), base, fim: P.verticalPosition};
  }, {p, e});
  check(r.subiu > 2.8 && r.chegou < .8, `${modelo}: escada leva ao andar de cima (subiu ${r.subiu.toFixed(2)} m, ficou a ${r.chegou.toFixed(2)} m do topo)`);
}

// Portas das casas novas: fechada bloqueia, aberta deixa entrar.
const doorRun = await page.evaluate(() => {
  const A = window.__arena(), P = A.player, doors = A.mapState.architecture.doors.filter(d => /_casa_s\d+_R\d+_/.test(d.id));
  let entered = 0, blockedClosed = 0; const log = [];
  const sample = doors.slice(0, 12);
  for (const d of sample) {
    const c = d.collider, yaw = c.yaw || 0, inside = d.openRotation < 0 ? 1 : -1, nx = Math.sin(yaw) * inside, nz = Math.cos(yaw) * inside;
    const start = () => { P.x = c.x - nx * 1.1; P.z = c.z - nz * 1.1; P.yaw = Math.atan2(-nx, -nz); P.verticalPosition = A.playerFeetY(P.x, P.z); P.isGrounded = true; };
    const walk = () => { for (let i = 0; i < 45; i++) { A.maintainPlayerSupport(); A.movePlayer(nx * .08, nz * .08); A.maintainPlayerSupport(); } return (P.x - c.x) * nx + (P.z - c.z) * nz; };
    if (d.open) { d.open = false; c.active = true; d.group.rotation.y = 0; }
    start(); if (walk() < 0) blockedClosed++;
    start(); A.toggleNearestDoor(); const dist = d.open ? walk() : -99; if (dist > .5) entered++; else log.push(d.id + ' ' + dist.toFixed(2) + ' open=' + d.open + ' w=' + c.w.toFixed(2) + ' yaw=' + yaw.toFixed(2));
    if (d.open) { d.open = false; c.active = true; d.group.rotation.y = 0; }
  }
  return {tested: sample.length, entered, blockedClosed, log};
});
if (doorRun.log.length) console.log(doorRun.log.join('\n'));
check(doorRun.tested > 0, `portas das casas novas testadas (${doorRun.tested})`);
check(doorRun.blockedClosed === doorRun.tested, `porta fechada bloqueia (${doorRun.blockedClosed}/${doorRun.tested})`);
check(doorRun.entered === doorRun.tested, `porta aberta deixa passar (${doorRun.entered}/${doorRun.tested})`);
check(!errors.length, 'sem erros JavaScript' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
if (failures.length) { console.error(`${failures.length} verificação(ões) falharam`); process.exit(1); }
console.log('test-construcoes: PASS');
