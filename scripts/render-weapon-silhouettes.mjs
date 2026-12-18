#!/usr/bin/env node
// Gera prototype/assets/hud/armas/<id>.png: a silhueta (branca, fundo transparente)
// de cada arma do catálogo, vista de lado com o cano para a direita, a partir do
// próprio modelo 3D do jogo. Usada nos slots de arma do HUD mobile.
// Uso: node scripts/render-weapon-silhouettes.mjs http://localhost:8765/index.html [id ...]
// Requer Playwright (renderização por software serve).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const [url, ...only] = process.argv.slice(2);
if (!url) { console.error('uso: render-weapon-silhouettes.mjs <url-do-index> [id ...]'); process.exit(1); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'prototype/index.html'), 'utf8');
const weapons = [...html.matchAll(/(\w+):\{id:'(\w+)',label:'[^']+',type:'[^']*',slotType:'\w+',modelId:'([^']+)'/g)]
  .map(m => ({id: m[2], modelId: m[3]})).filter(w => !only.length || only.includes(w.id));
const W = 360, H = 120, PAD = 6;
const page = `<!doctype html><html><body style="margin:0"><script type="importmap">{"imports":{"three":"./vendor/three/build/three.module.min.js","three/addons/":"./vendor/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three'; import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {normalizeWeapon} from './weapons/fp-arsenal.js';
const config = await (await fetch('./assets/viewmodel/armas.json')).json();
const catalog = await (await fetch('./assets/models/catalog.json')).json();
const files = Object.fromEntries(catalog.models.map(m => [m.id, m.file]));
const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true});
renderer.setPixelRatio(1); renderer.setSize(${W * 2}, ${H * 2}); renderer.setClearColor(0x000000, 0);
const white = new THREE.MeshBasicMaterial({color: 0xffffff, side: THREE.DoubleSide});
const loader = new GLTFLoader();
window.render = async (id, modelId) => {
  const cfg = {...(config.defaults || {}), ...(config.weapons?.[id] || {}), id};
  const file = cfg.file ? './assets/viewmodel/' + cfg.file : files[modelId] ? './assets/models/' + files[modelId] : null;
  if (!file) throw new Error('sem arquivo para ' + id);
  const gltf = await loader.loadAsync(file);
  const object = cfg.native ? gltf.scene : normalizeWeapon(gltf.scene, cfg, gltf.animations || []).object;
  const scene = new THREE.Scene(); scene.add(object);
  object.traverse(o => { if (o.isMesh) { o.material = white; o.frustumCulled = false; } });
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  object.traverse(o => { if (o.isMesh) { let v = true; for (let p = o; p; p = p.parent) if (p.visible === false) v = false; if (v) box.expandByObject(o, true); } });
  // Quadro da arma: +Y para cima, cano para -Z. Câmera em +X: -Z fica à direita da tela.
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const aspect = ${W} / ${H}, pad = ${PAD / H};
  let halfW = s.z / 2, halfH = s.y / 2;
  if (halfW / halfH > aspect) halfH = halfW / aspect; else halfW = halfH * aspect;
  halfW *= 1 + pad * 2; halfH *= 1 + pad * 2;
  const cam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, .001, 100);
  cam.position.set(c.x + 10, c.y, c.z); cam.up.set(0, 1, 0); cam.lookAt(c);
  renderer.render(scene, cam);
  const out = document.createElement('canvas'); out.width = ${W}; out.height = ${H};
  out.getContext('2d').drawImage(renderer.domElement, 0, 0, ${W}, ${H});
  return out.toDataURL('image/png');
};
window.ready = true;
</script></body></html>`;
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const tab = await browser.newPage({viewport: {width: W * 2, height: H * 2}});
const pageUrl = new URL('__silhuetas.html', url).href;
await tab.route(pageUrl, r => r.fulfill({body: page, contentType: 'text/html'}));
const errors = []; tab.on('pageerror', e => errors.push(e.message));
await tab.goto(pageUrl);
await tab.waitForFunction(() => window.ready, null, {timeout: 120000}).catch(() => {});
const outDir = path.join(root, 'prototype/assets/hud/armas');
fs.mkdirSync(outDir, {recursive: true});
let failed = 0;
for (const {id, modelId} of weapons) {
  try {
    const data = await tab.evaluate(([i, m]) => window.render(i, m), [id, modelId]);
    fs.writeFileSync(path.join(outDir, id + '.png'), Buffer.from(data.split(',')[1], 'base64'));
    console.log('ok', id);
  } catch (error) { failed++; console.error('falhou', id, error.message.split('\n')[0]); }
}
await browser.close();
if (errors.length) console.error(errors.join('\n'));
process.exit(failed ? 1 : 0);
