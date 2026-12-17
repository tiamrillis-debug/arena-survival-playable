#!/usr/bin/env node
// Prepara a cópia do site que vai para o GitHub Pages (o repositório fica intacto).
// - Modelos .glb acima de LIMITE_MB têm as texturas reduzidas para TEXTURA px (4K → 1K),
//   com @gltf-transform/cli. Um modelo 4K de ~90 MB vira ~3 MB.
// - Cópias soltas em assets/models/importados-drive que o catalog.json não usa saem do site.
// Uso: node scripts/pages-light-models.mjs <pasta-do-site>
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const site = process.argv[2];
if (!site || !fs.existsSync(site)) { console.error('uso: pages-light-models.mjs <pasta-do-site>'); process.exit(1); }
const LIMITE_MB = Number(process.env.LIMITE_MB || 20), TEXTURA = Number(process.env.TEXTURA || 1024);
const models = path.join(site, 'assets/models');
const catalog = JSON.parse(fs.readFileSync(path.join(models, 'catalog.json'), 'utf8'));
const used = new Set(catalog.models.map(m => m.file));

const drive = path.join(models, 'importados-drive');
let removed = 0;
if (fs.existsSync(drive)) for (const f of fs.readdirSync(drive)) {
  if (f.endsWith('.glb') && !used.has('importados-drive/' + f)) { fs.rmSync(path.join(drive, f)); removed++; }
}

const walk = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const mb = f => fs.statSync(f).size / 1e6;
const before = walk(site).reduce((s, f) => s + mb(f), 0);
let resized = 0;
for (const file of walk(site).filter(f => f.endsWith('.glb') && mb(f) > LIMITE_MB)) {
  const tmp = file + '.leve.glb', size = mb(file);
  execFileSync('npx', ['--yes', '@gltf-transform/cli@4', 'resize', file, tmp, '--width', String(TEXTURA), '--height', String(TEXTURA)], {stdio: 'pipe'});
  fs.renameSync(tmp, file); resized++;
  console.log(`${path.relative(site, file)}: ${size.toFixed(1)} MB → ${mb(file).toFixed(1)} MB`);
}
const after = walk(site).reduce((s, f) => s + mb(f), 0);
console.log(`pages-light-models: ${resized} modelos reduzidos, ${removed} cópias removidas; site ${(before / 1000).toFixed(2)} GB → ${(after / 1000).toFixed(2)} GB`);
