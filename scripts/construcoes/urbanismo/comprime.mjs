import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {meshopt, quantize, dedup, prune} from '@gltf-transform/functions';
import {MeshoptEncoder, MeshoptDecoder} from 'meshoptimizer';
import fs from 'fs'; import path from 'path';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder});
const [src, dst] = process.argv.slice(2);
fs.mkdirSync(dst, {recursive: true});
let a = 0, b = 0;
for (const f of fs.readdirSync(src).filter(f => f.endsWith('.glb'))) {
  const doc = await io.read(path.join(src, f));
  await doc.transform(dedup({propertyTypes: ['Accessor', 'Mesh', 'Texture']}), meshopt({encoder: MeshoptEncoder, level: 'medium'}));
  const out = path.join(dst, f); await io.write(out, doc);
  a += fs.statSync(path.join(src, f)).size; b += fs.statSync(out).size;
}
console.log('KB', Math.round(a / 1024), '->', Math.round(b / 1024));
