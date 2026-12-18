#!/usr/bin/env node
// Teste dos móveis (plano de mobília, lotes M0 a M2) no mapa da Vila Esperança.
// Para as construções mobiliadas (R01 a R15, B01 a B06, C01 a C06; SO=R03,B01 testa só essas): móveis montados e visíveis por dentro, escondidos
// de longe, poucas malhas por casa, colisões e pontos de vasculhar dos móveis, entrada
// pela porta da frente sem enroscar, vasculhar segurando E. Salva prints em /tmp/moveis.
//
// Uso: node scripts/test-moveis.mjs http://localhost:8765/index.html [pasta-dos-prints]
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const url = process.argv[2] || 'http://localhost:8765/index.html';
const shots = process.argv[3] || '/tmp/moveis';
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
  const body = (await response.text()).replace('function reset(){', 'window.__arena=()=>({mapState,player,movePlayer,toggleNearestDoor,maintainPlayerSupport,playerFeetY,camera,renderer,localSave,nearestSearch});function reset(){');
  await route.fulfill({response, body});
});
const catalog = JSON.parse(fs.readFileSync(new URL('../prototype/assets/construcoes/catalogo.json', import.meta.url)));
await page.goto(url + '?mapa=blender&graficos=alto'); await page.waitForTimeout(6000);
await page.click('#mapBtn', {timeout: 120000}); await page.waitForTimeout(6000);
await page.evaluate(() => window.__arena().localSave.update(s => { s.world.vasculhados = {}; }));

// Frente da casa (coordenadas do Blender: porta x, de y0 fora até y1 dentro; x1 se a entrada for na diagonal) e fotos [x, y, alvo x, alvo y].
const CASAS = {
  R01: {porta: {x: -2.4, y0: -7.5, y1: -4.1}, fotos: {sala: [-1.0, -1.2, -3.4, -3.6], cozinha: [1.0, -.9, 3.6, -3.2], quarto: [-1.2, 1.4, -2.6, 4.2], banheiro: [.2, 1.2, -.2, 4.2]}},
  R02: {porta: {x: -1.0, y0: -10.0, y1: -4.6}, fotos: {sala: [-.2, -1.2, -4.4, -4.6], cozinha: [2.0, -.9, 4.5, -3.6], quarto: [1.2, 1.4, 4.2, 4.6], varanda: [3.6, -10.5, -3.0, -7.0]}},
  R03: {porta: {x: -1.0, y0: -7.3, y1: -3.0}, fotos: {cozinha: [-2.5, -3.5, 2.9, -.6], quarto: [-.6, 1.2, -2.2, 3.2]}},
  R04: {porta: {x: -4.6, y0: -6.5, y1: -3.4}, fotos: {sala: [-1.8, -4.2, -5.3, -1.5], cozinha: [-1.0, 1.4, -5.0, 3.4]}},
  R05: {porta: {x: .6, y0: -7.5, y1: -3.5}, fotos: {garagem: [-1.6, -5.2, -4.4, -2.0], cozinha: [2.5, 1.2, -3.5, 5.4]}},
  R06: {porta: {x: -2.0, y0: -6.5, y1: -3.0}, fotos: {loja: [3.5, -4.0, -4.0, 0], deposito: [1.5, 1.6, -3.5, 4.2]}},
  R07: {porta: {x: -10.6, y0: -5.8, y1: -2.5}, fotos: {quarto: [-7.0, -3.8, -11.0, -1.0], cozinha: [-8.0, .9, -11.5, 2.0]}},
  R08: {porta: {x: -1.2, y0: -6.4, y1: -3.3}, fotos: {sala: [2.5, -4.2, -3.0, -1.4], cozinha: [-.5, 1.4, 3.5, 3.0]}},
  R09: {porta: {x: -2.6, y0: -7.0, y1: -1.5}, fotos: {frente: [3.5, -4.8, -3.5, -2.5], fundos: [2.5, 1.2, -3.0, 3.6]}},
  R10: {porta: {x: -3.0, y0: -15.0, y1: -6.0}, fotos: {jantar: [-2.0, -7.0, -6.5, -3.0], cozinha: [4.0, 1.0, 7.5, 6.5]}},
  R11: {porta: {x: -1.5, y0: -5.2, y1: -2.7}, fotos: {sala: [1.8, -.3, -1.0, -2.5], quarto: [-.4, 1.0, -1.5, 3.3]}},
  R12: {porta: {x: -2.4, y0: -6.5, y1: -2.0}, fotos: {sala: [2.5, -4.2, -3.5, -2.5], quarto: [-1.0, .9, -2.0, 3.5]}},
  R13: {porta: {x: -1.2, y0: -6.0, y1: -2.0, z: 1.5}, fotos: {cozinha: [-1.8, -3.2, 2.5, -1.5], quarto: [-1.6, 1.2, 2.6, 2.4]}},
  R14: {porta: {x: -1.0, y0: -9.0, y1: -3.0}, fotos: {jantar: [-5.6, -.6, -8.0, -3.5], estar: [-3.5, -5.0, 3.0, -2.0]}},
  R15: {porta: {x: -.5, y0: -5.3, y1: -1.0}, fotos: {cabana: [0, -2.4, -1.5, 1.8], fogao: [-1.5, -1.0, 1.6, 2.2]}},
  // M2: prédios e comércio
  B01: {porta: {x: -5.65, y0: -7.0, y1: -4.2}, fotos: {sala: [.5, 1.4, -2.5, 4.2], cozinha: [2.4, -.5, 6.0, -4.2]}},
  B02: {porta: {x: -2.0, y0: -8.0, y1: -4.5}, fotos: {sala: [3.0, -.5, -2.0, -3.4], cozinha: [-3.4, -3.0, -7.5, -.5]}},
  B03: {porta: {x: 0, y0: -6.5, y1: -3.0}, fotos: {sala: [5.0, -1.0, 11.0, -4.5], quarto: [8.5, 1.2, 5.0, 5.0]}},
  B04: {porta: {x: 1.5, y0: -8.0, y1: -3.0}, fotos: {eletro: [1.5, -4.5, 3.5, -1.0], roupas: [-2.0, -4.0, -5.5, 2.0]}},
  B05: {porta: {x: 1.0, y0: -9.0, y1: -4.0}, fotos: {recepcao: [-1.0, -1.0, 4.6, -3.0], restaurante: [0, 3.0, 7.0, 5.0]}},
  B06: {porta: {x: 5.3, y0: -5.3, x1: 3.4, y1: -3.4}, fotos: {bar: [-1.5, -2.5, 3.5, 1.5], cozinha: [2.4, 3.0, -1.0, 5.5]}},
  C01: {porta: {x: 3.4, y0: 8.0, y1: 4.0}, fotos: {loja: [-2.0, -4.5, 2.0, 1.0], deposito: [0, 3.0, -.5, 5.5]}},
  C02: {porta: {x: -5.5, y0: -7.0, y1: -2.6}, fotos: {loja: [-5.5, -3.0, 0, 4.0], deposito: [6.0, 8.0, 12.0, 11.0]}},
  C03: {porta: {x: -7.2, y0: -1.0, y1: 2.2}, fotos: {loja: [-7.2, 1.8, -4.0, 4.5], borracharia: [1.5, 2.0, 1.0, 8.0]}},
  C04: {porta: {x: .4, y0: -9.0, y1: -3.0}, fotos: {farmacia: [-4.0, -6.0, 1.0, -1.0], escritorio: [0, 1.0, 0, 6.0]}},
  C05: {porta: {x: 5.8, y0: -9.0, y1: -5.5}, fotos: {galpao: [5.0, 1.5, -7.0, .5], escritorio: [5.0, -3.8, 7.5, -5.0]}},
  C06: {porta: {x: -2.2, y0: -4.0, y1: 1.0}, fotos: {salao: [.5, 1.5, -2.0, 4.5], cozinha: [3.4, .5, 6.5, 2.6]}}
};
const PISO = {R10: 2.6, R13: 1.5};   // piso do térreo acima da origem (os outros: 0,4)
const SO = process.env.SO ? process.env.SO.split(',') : Object.keys(CASAS);

for (const [modelo, casa] of Object.entries(CASAS).filter(([m]) => SO.includes(m))) {
  // a casa no mapa: troca de uma casa antiga ou construção nova (adicao)
  let sub = catalog.substituicoes.find(x => x.modelo === modelo && !x.ocultar), chunkHint = null;
  if (!sub) {
    const i = (catalog.adicoes || []).findIndex(x => x.modelo === modelo);
    if (i < 0) { console.log(`--   ${modelo}: não está no mapa (pulado)`); continue; }
    const a = catalog.adicoes[i];
    sub = {...a, alvo: `ADD_${a.id || i}`}; chunkHint = `${Math.floor(a.x / 250)}_${Math.floor(a.z / 250)}`;
  }
  const where = await page.evaluate(async ({alvo, chunkHint}) => {
    const A = window.__arena(), M = A.mapState;
    const chunkId = chunkHint || /^BLD_(-?\d+_-?\d+)_/.exec(alvo)[1], chunk = M.chunks.find(c => c.id === chunkId);
    const cx = (chunk.bounds[0] + chunk.bounds[2]) / 2, cz = (chunk.bounds[1] + chunk.bounds[3]) / 2;
    A.player.x = cx; A.player.z = cz; A.player.verticalPosition = A.playerFeetY(A.player.x, A.player.z);
    for (let i = 0; i < 80; i++) { await new Promise(r => setTimeout(r, 250)); if (chunk.state === 'ready' && chunk.lod === 0) break; }
    let found = null; chunk.group.traverse(o => { if (o.name.endsWith(`(${alvo})`)) found = o; });
    if (!found) return {ok: false};
    const wp = found.getWorldPosition(found.position.clone());
    // vai para dentro da casa e espera os móveis montarem
    A.player.x = wp.x; A.player.z = wp.z; A.camera.position.set(wp.x, wp.y + 1.6, wp.z);
    const houses = () => M.construcoes.moveis.houses.filter(h => Math.hypot(h.x - wp.x, h.z - wp.z) < .1);
    for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 250)); M.updateView(A.camera.position); if (houses()[0]?.state === 'ready') break; }
    const h = houses()[0];
    // o que fica na tela com o jogador no térreo (prédio: só o andar dele e o de baixo)
    M.construcoes.moveis.update(A.camera.position, true);
    let meshes = 0, tris = 0, todos = 0;
    h?.holder.traverse(o => { if (o.isMesh) todos += o.geometry.index.count / 3; });
    if (h?.holder.visible) h.holder.traverseVisible(o => { if (o.isMesh) { meshes++; tris += o.geometry.index.count / 3; } });
    const near = chunk.colliders.filter(c => c.movel && Math.hypot(c.x - wp.x, c.z - wp.z) < 22).length;
    const busca = chunk.loot.filter(l => l.kind === 'busca' && Math.hypot(l.x - wp.x, l.z - wp.z) < 22);
    const visibleNear = !!h?.holder.visible;
    // longe: some
    A.camera.position.set(wp.x + 70, wp.y + 1.6, wp.z); M.construcoes.moveis.update(A.camera.position, true);
    const visibleFar = !!h?.holder.visible;
    A.camera.position.set(wp.x, wp.y + 1.6, wp.z); M.construcoes.moveis.update(A.camera.position, true);
    return {ok: true, x: wp.x, y: wp.y, z: wp.z, yaw: found.rotation.y, state: h?.state, meshes, tris, todos, near, busca: busca.length,
      tabelas: [...new Set(busca.map(b => b.tabela))], visibleNear, visibleFar, chunkId};
  }, {alvo: sub.alvo, chunkHint});
  check(where.ok && where.state === 'ready', `${modelo}: móveis montados na casa ${sub.alvo} (${where.state})`);
  if (!where.ok) continue;
  check(where.visibleNear && !where.visibleFar, `${modelo}: móveis aparecem por dentro e somem a 70 m (perto ${where.visibleNear}, longe ${where.visibleFar})`);
  check(where.meshes > 0 && where.meshes <= 12, `${modelo}: móveis do térreo em ${where.meshes} malhas (uma por material), ${where.tris} triângulos na tela (${where.todos} na construção toda)`);
  check(where.near >= 3, `${modelo}: colisões dos móveis no bloco (${where.near})`);
  check(where.busca >= 1, `${modelo}: pontos de vasculhar (${where.busca}: ${where.tabelas.join(', ')})`);

  // Entra pela porta da frente andando até dentro da sala.
  const r = await page.evaluate(async ({p, e}) => {
    const A = window.__arena(), P = A.player, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const W = (bx, by) => [p.x + bx * c + (-by) * s, p.z - bx * s + (-by) * c];
    const [sx, sz] = W(e.x, e.y0), [ex, ez] = W(e.x1 ?? e.x, e.y1);   // x1: entrada na diagonal (esquina chanfrada)
    P.x = sx; P.z = sz; P.verticalPosition = e.z ? p.y + e.z : A.playerFeetY(P.x, P.z); P.isGrounded = true;   // e.z: começa num deque
    for (let i = 0; i < 10; i++) A.maintainPlayerSupport();
    const L = Math.hypot(ex - sx, ez - sz), dx = (ex - sx) / L * .06, dz = (ez - sz) / L * .06;
    for (let i = 0; i < L / .06 + 25; i++) {
      A.maintainPlayerSupport(); A.movePlayer(dx, dz); A.maintainPlayerSupport();
      const d = A.mapState.architecture.doors.find(d => !d.open && Math.hypot(d.collider.x - P.x, d.collider.z - P.z) < 1.3);
      if (d) A.toggleNearestDoor();
    }
    const avanco = ((P.x - sx) * (ex - sx) + (P.z - sz) * (ez - sz)) / L;
    return {falta: L - avanco};
  }, {p: where, e: casa.porta});
  check(r.falta < .6, `${modelo}: entra pela porta da frente até a sala sem enroscar nos móveis (faltou ${r.falta.toFixed(2)} m)`);

  // Fotos dos cômodos (posição e alvo no Blender: x, y).
  for (const [nome, [x, y, lx, ly]] of Object.entries(casa.fotos)) {
    await page.evaluate(({p, x, y, lx, ly}) => {
      const A = window.__arena(), c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      const W = (bx, by) => [p.x + bx * c + (-by) * s, p.z - bx * s + (-by) * c];
      const [wx, wz] = W(x, y), [tx, tz] = W(lx, ly);
      A.player.x = wx; A.player.z = wz; A.player.verticalPosition = p.y + .4;
      A.player.yaw = Math.atan2(-(tx - wx), -(tz - wz)); A.player.pitch = -.22;
    }, {p: where, x, y, lx, ly});
    await page.waitForTimeout(2200);
    await page.screenshot({path: `${shots}/${modelo}_${nome}.png`});
  }

  // Vasculhar um móvel do térreo (a geladeira, se houver): de frente, segurando E.
  const alvoInfo = await page.evaluate(({p}) => {
    const A = window.__arena(), M = A.mapState;
    // só os móveis desta casa (os mais perto do centro, no térreo)
    const minha = M.construcoes.moveis.houses.find(h => Math.hypot(h.x - p.x, h.z - p.z) < .1);
    const tag = minha?.tag;
    const perto = M.lootPoints.filter(l => l.kind === 'busca' && (!tag || String(l.id).includes('_' + tag + '_')) &&
      Math.hypot(l.x - p.x, l.z - p.z) < 14 && l.y < p.y + p.piso + 1.8 && !(window.__arena().localSave.get().world.vasculhados || {})[l.id])
      .sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z));
    const b = perto.find(l => l.tabela === 'geladeira') || perto[0];
    if (!b) return null;
    // fica 0,9 m na frente do ponto, do lado de dentro do cômodo (o ponto já está na frente da porta)
    let best = null;
    for (let a = 0; a < 16; a++) {
      const x = b.x + Math.cos(a / 16 * Math.PI * 2) * .9, z = b.z + Math.sin(a / 16 * Math.PI * 2) * .9;
      const hit = M.buildingColliders.some(c => c.y < b.y + 1 && c.y + c.h > b.y - .2 && Math.abs((x - c.x) * (c.cos ?? 1) - (z - c.z) * (c.sin ?? 0)) < c.w / 2 + .3 && Math.abs((x - c.x) * (c.sin ?? 0) + (z - c.z) * (c.cos ?? 1)) < c.d / 2 + .3);
      if (!hit) { best = {x, z}; break; }
    }
    if (!best) return null;
    A.player.x = best.x; A.player.z = best.z; A.player.verticalPosition = p.y + p.piso;
    A.player.yaw = Math.atan2(-(b.x - best.x), -(b.z - best.z)); A.player.pitch = -.15;
    return {id: b.id, nome: b.nome};
  }, {p: {...where, piso: PISO[modelo] ?? .4}});
  const alvo = alvoInfo?.id;
  check(!!alvo, `${modelo}: móvel com ponto de vasculhar alcançável (${alvoInfo?.nome})`);
  if (alvo) {
    await page.waitForTimeout(600);
    const prompt = await page.evaluate(() => document.getElementById('searchPrompt').classList.contains('open') ? document.getElementById('searchLabel').textContent : '');
    check(prompt.toUpperCase().includes(String(alvoInfo.nome).toUpperCase()), `${modelo}: aviso para vasculhar aparece (${prompt})`);
    await page.keyboard.down('KeyE'); await page.waitForTimeout(700); await page.keyboard.up('KeyE');
    await page.waitForTimeout(300);
    const cedo = await page.evaluate(() => document.getElementById('lootPanel').classList.contains('open'));
    check(!cedo, `${modelo}: soltar o E antes do tempo cancela`);
    await page.keyboard.down('KeyE');
    const trilha = [];
    for (let i = 0; i < 8; i++) { await page.waitForTimeout(300); trilha.push(await page.evaluate(() => { const s = document.getElementById('searchPrompt'); return (s.classList.contains('holding') ? 'H' : '-') + (s.classList.contains('open') ? 'o' : 'x') + document.getElementById('searchBar').style.transform.replace(/[^0-9.]/g, '').slice(0, 4); })); }
    await page.keyboard.up('KeyE');
    console.log('   segurando:', trilha.join(' '));
    await page.waitForTimeout(300);
    const res = await page.evaluate(id => ({aberto: document.getElementById('lootPanel').classList.contains('open'),
      titulo: document.querySelector('#lootPanel h2').textContent, meta: document.getElementById('lootMeta').textContent,
      salvo: !!window.__arena().localSave.get().world.vasculhados[id]}), alvo);
    check(res.aberto && res.titulo === 'VASCULHAR' && res.salvo, `${modelo}: segurar E abre o móvel e salva (${res.meta})`);
    await page.screenshot({path: `${shots}/${modelo}_vasculhar.png`});
    await page.evaluate(() => { if (document.getElementById('lootPanel').classList.contains('open')) document.getElementById('lootClose').click(); });
  }
}

// Desempenho: o que os móveis põem na tela agora (cada malha visível é uma chamada de desenho;
// móvel não projeta sombra). Medido direto na cena, sem depender do mapa carregando ao fundo.
const perf = await page.evaluate(async () => {
  const A = window.__arena(), M = A.mapState;
  M.construcoes.moveis.update(A.camera.position, true);
  let calls = 0, tris = 0, sombra = 0;
  for (const h of M.construcoes.moveis.houses) {
    if (!h.holder.visible) continue;
    h.holder.traverseVisible(o => { if (o.isMesh) { calls++; tris += o.geometry.index.count / 3; if (o.castShadow) sombra++; } });
  }
  return {calls, tris, sombra, casas: M.construcoes.moveis.houses.filter(h => h.holder.visible).length, info: {calls: A.renderer.info.render.calls, tris: A.renderer.info.render.triangles}};
});
console.log('desempenho', JSON.stringify(perf));
check(perf.calls <= 40 && perf.sombra === 0, `móveis na tela: ${perf.calls} chamadas de desenho em ${perf.casas} casa(s), sem sombra projetada (meta até 40)`);
check(perf.tris <= 60000, `móveis na tela: ${perf.tris} triângulos (meta até 60 mil)`);

check(!errors.length, 'sem erros no console' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(failures.length ? `\n${failures.length} FALHA(S)` : '\nTUDO OK');
process.exit(failures.length ? 1 : 0);
