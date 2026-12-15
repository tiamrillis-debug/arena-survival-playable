#!/usr/bin/env node
// Capturas de câmeras fixas para comparar o visual antes/depois de cada etapa gráfica.
// Uso: node scripts/capture-views.mjs <url-do-index> <pasta-saida> [qualidade]
// HORAS=6.5,12,19,23 captura as vistas do mapa nessas horas (ciclo de dia e noite parado).
// Requer Playwright. Se a CDN estiver bloqueada, defina THREE_PKG com a pasta do pacote npm three@0.160.0.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const [url, outDir, quality = ''] = process.argv.slice(2);
if (!url || !outDir) { console.error('uso: capture-views.mjs <url> <saida> [low|medium|high]'); process.exit(1); }
fs.mkdirSync(outDir, {recursive: true});
export const VIEWS = {
  training: [['galpao_pista', 0, 14, 0, -.04], ['galpao_lateral', -4, 10, -.6, -.12]],
  map: [['mapa_spawn_norte', -300, -840, 0, -.03], ['mapa_spawn_sul_montanhas', -300, -840, Math.PI, .02], ['mapa_lago', 1150, -1350, -.9, -.05], ['mapa_rio', 230, -560, 2.2, -.06], ['mapa_ceu', -300, -840, 3.8, .35], ['mapa_vila', -700, -1080, -.5, -.06], ['mapa_galpao', -65, -715, 0, -.04]]
};
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const page = await browser.newPage({viewport: {width: 960, height: 440}});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
if (process.env.THREE_PKG) await page.route('https://cdn.jsdelivr.net/**', r => r.fulfill({path: path.join(process.env.THREE_PKG, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'application/javascript'}));
await page.route('**/index.html', async route => {
  const response = await route.fetch();
  const body = (await response.text()).replace('function reset(){', "window.__view=(x,z,yaw,pitch)=>{player.x=x;player.z=z;player.yaw=yaw;player.pitch=pitch;player.verticalPosition=playerFeetY(x,z);player.isGrounded=true};window.__hour=h=>{graphics.daySpeed=0;graphics.setTimeOfDay(h)};window.__quality=typeof applyQuality==='function'?applyQuality:null;function reset(){");
  await route.fulfill({response, body});
});
for (const mode of ['training', 'map']) {
  await page.goto(url); await page.waitForTimeout(5000);
  if (quality) await page.evaluate(q => window.__quality?.(q), quality);
  await page.click('#' + mode + 'Btn', {timeout: 90000}); await page.waitForTimeout(5000);
  const hours = mode === 'map' && process.env.HORAS ? process.env.HORAS.split(',').map(Number) : [null];
  const only = process.env.VISTAS ? process.env.VISTAS.split(',') : null;
  for (const [name, x, z, yaw, pitch] of VIEWS[mode]) {
    if (only && !only.includes(name)) continue;
    await page.evaluate(v => window.__view(...v), [x, z, yaw, pitch]);
    for (const hour of hours) {
      if (hour !== null) await page.evaluate(h => window.__hour(h), hour);
      await page.waitForTimeout(3500);
      const suffix = hour === null ? '' : '_' + String(hour).replace('.', 'h') + (String(hour).includes('.') ? '' : 'h');
      await page.screenshot({path: path.join(outDir, name + suffix + '.png'), timeout: 120000});
    }
  }
}
console.log(errors.length ? errors.join('\n') : 'sem erros JavaScript');
await browser.close();
