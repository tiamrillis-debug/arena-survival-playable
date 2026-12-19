#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const site = process.argv[2];
if (!site || !fs.existsSync(site)) throw new Error('uso: generate-content-manifest.mjs <site>');
const root = path.resolve(site);
const skip = new Set(['moveis.html', 'acoes.html', 'bonecos.html']);
const optionalPrefix = 'assets/models/importados-drive/';
const keepOptionalInInitial = new Set(['service_pistol_4k_JOGO.glb', 'bolt_action_rifle_7_62_4k_JOGO.glb']);
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(abs);
    else if (entry.isFile()) files.push(abs);
  }
}
walk(root);
function record(abs) {
  const rel = path.relative(root, abs).split(path.sep).join('/');
  if (rel === 'content-manifest.json' || rel.endsWith('.md') || rel.endsWith('.py') || skip.has(rel)) return null;
  const body = fs.readFileSync(abs);
  return {path: rel, bytes: body.length, sha256: crypto.createHash('sha256').update(body).digest('hex')};
}
const initial = [], optional = [];
for (const abs of files.sort()) {
  const item = record(abs); if (!item) continue;
  if (item.path.startsWith(optionalPrefix) && !keepOptionalInInitial.has(path.basename(item.path))) optional.push(item);
  else initial.push(item);
}
const sum = list => list.reduce((n, x) => n + x.bytes, 0);
const manifest = {
  schema: 1,
  version: `pages-${process.env.ARENA_BUILD_NUMBER || 'local'}-${process.env.ARENA_COMMIT_SHA || 'dev'}`,
  baseUrl: 'https://tiamrillis-debug.github.io/arena-survival-playable/',
  initialPack: {id: 'training-vila-2x2', title: 'Treinamento + Vila Esperança 2 x 2 km', files: initial, bytes: sum(initial)},
  packs: [{id: 'modelos-opcionais', title: 'Modelos opcionais da biblioteca', files: optional, bytes: sum(optional)}]
};
fs.writeFileSync(path.join(root, 'content-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`content manifest: ${initial.length} initial files (${sum(initial)} bytes), ${optional.length} optional files (${sum(optional)} bytes)`);
