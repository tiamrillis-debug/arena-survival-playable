#!/usr/bin/env node
// Gera prototype/assets/map/minimap.jpg: vista de cima de todos os blocos do
// mapa do Blender (norte para cima, cobrindo os limites do manifesto) com os
// nomes dos pontos de interesse.
// Uso: node scripts/render-map-minimap.mjs http://localhost:8765/index.html [lod1|lod0]
// Requer Playwright (renderização por software serve).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const [url, lod = 'lod0'] = process.argv.slice(2);
if (!url) { console.error('uso: render-map-minimap.mjs <url-do-index> [lod1|lod0]'); process.exit(1); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = `<!doctype html><html><body style="margin:0"><script type="importmap">{"imports":{"three":"./vendor/three/build/three.module.min.js","three/addons/":"./vendor/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three'; import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'; import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const S = 1024, m = await (await fetch('./assets/map/manifest.json')).json();
const renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setSize(S, S); renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2b4a5a);
scene.add(new THREE.HemisphereLight(0xffffff, 0x556655, 1.6)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-300, 800, -200); scene.add(sun);
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
for (const c of m.chunks) { const g = await loader.loadAsync('./assets/map/' + (${JSON.stringify(lod)} === 'lod1' && c.lod1 ? c.lod1 : c.file)); g.scene.traverse(o => { if (/^(COL|LOOT)_/i.test(o.name)) o.visible = false; }); scene.add(g.scene); }
// Urbanismo (assets/map/vias) e construções do catálogo (assets/construcoes): ruas novas, prédios por cima.
const vias = await fetch('./assets/map/vias/vias.json').then(r => r.ok ? r.json() : null).catch(() => null);
const cat = await fetch('./assets/construcoes/catalogo.json').then(r => r.ok ? r.json() : null).catch(() => null);
const sai = new Set(); for (const b of Object.values(vias?.blocos || {})) for (const n of [...(b.ocultar || []), ...(b.colisoes || [])]) sai.add(n);
for (const s of cat?.substituicoes || []) sai.add(s.alvo);
const nos = new Map(); scene.traverse(o => { if (o.name) nos.set(o.name, o); });
const antigos = (cat?.substituicoes || []).filter(s => !s.ocultar).map(s => { const n = nos.get(s.alvo); if (!n) return null; n.updateMatrixWorld(true); const p = new THREE.Vector3(), q = new THREE.Quaternion(); n.matrixWorld.decompose(p, q, new THREE.Vector3()); return {...s, x: p.x, y: p.y, z: p.z, yaw: new THREE.Euler().setFromQuaternion(q, 'YXZ').y + (s.giro || 0) * Math.PI / 180}; }).filter(Boolean);
for (const n of sai) nos.get(n)?.removeFromParent();
for (const [id, b] of Object.entries(vias?.blocos || {})) if (b.arquivo) { const g = await loader.loadAsync('./assets/map/vias/' + b.arquivo); g.scene.traverse(o => { if (/^COL_/i.test(o.name)) o.visible = false; }); scene.add(g.scene); }
const telha = new THREE.MeshLambertMaterial({color: 0xb8603e}), laje = new THREE.MeshLambertMaterial({color: 0xb9b4a8});
const modelos = new Map();
const lugares = [...antigos, ...(cat?.adicoes || []).map(a => ({...a, yaw: (a.giro || 0) * Math.PI / 180}))];
for (const l of lugares) {
  if (!modelos.has(l.modelo)) { const g = await loader.loadAsync('./assets/construcoes/modelos/' + l.modelo + '_lod2.glb').catch(() => null); if (g) g.scene.traverse(o => { if (o.isMesh) o.material = /telha/i.test(o.material?.name || '') ? telha : laje; if (/^COL_/i.test(o.name)) o.visible = false; }); modelos.set(l.modelo, g?.scene || null); }
  const m = modelos.get(l.modelo); if (!m) continue;
  const o = m.clone(true); o.position.set(l.x, l.y || 0, l.z); o.rotation.y = l.yaw; scene.add(o);
}
const [x0, z0, x1, z1] = m.bounds || [...m.limites.min, ...m.limites.max];
const cam = new THREE.OrthographicCamera(x0, x1, -z0, -z1, 1, 3000); cam.position.set(0, 1500, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
renderer.render(scene, cam);
const out = document.createElement('canvas'); out.width = out.height = S; const g = out.getContext('2d');
g.filter = 'contrast(1.08)'; g.drawImage(renderer.domElement, 0, 0); g.filter = 'none';
g.font = 'bold 17px sans-serif'; g.lineJoin = 'round';
for (const p of m.pois || []) {
  const px = (p.x - x0) / (x1 - x0) * S, py = (p.z - z0) / (z1 - z0) * S;
  g.beginPath(); g.arc(px, py, 4, 0, Math.PI * 2); g.fillStyle = '#f0ecdc'; g.fill(); g.strokeStyle = '#141414'; g.lineWidth = 1.5; g.stroke();
  const label = String(p.nome || p.name || '').toUpperCase();
  g.lineWidth = 4; g.strokeStyle = '#121612'; g.strokeText(label, px + 8, py + 6); g.fillStyle = '#f5f2e6'; g.fillText(label, px + 8, py + 6);
}
window.result = out.toDataURL('image/jpeg', .82);
</script></body></html>`;
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const tab = await browser.newPage({viewport: {width: 1024, height: 1024}});
const pageUrl = new URL('__minimapa.html', url).href;
await tab.route(pageUrl, r => r.fulfill({body: page, contentType: 'text/html'}));
const errors = []; tab.on('pageerror', e => errors.push(e.message));
await tab.goto(pageUrl);
await tab.waitForFunction(() => window.result, null, {timeout: 600000, polling: 2000}).catch(() => {});
const data = await tab.evaluate(() => window.result);
await browser.close();
if (!data) { console.error('falhou', errors.join('\n')); process.exit(1); }
const target = path.join(root, 'prototype/assets/map/minimap.jpg');
fs.writeFileSync(target, Buffer.from(data.split(',')[1], 'base64'));
console.log('minimapa salvo em', path.relative(root, target));
