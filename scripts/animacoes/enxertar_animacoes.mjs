// Enxerta as animações exportadas do Blender no soldado.glb original (materiais e compressão intactos).
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {resample, prune} from '@gltf-transform/functions';
import {MeshoptDecoder, MeshoptEncoder} from 'meshoptimizer';
const [,, origPath, animPath, outPath] = process.argv;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});
const doc = await io.read(origPath), src = await io.read(animPath);
const nodes = new Map(doc.getRoot().listNodes().map(n => [n.getName(), n]));
const root = nodes.get('GLTF_created_0_rootJoint');
const k = root.getScale()[0]; // o original tem escala no rootJoint; a translação do quadril do Blender vem sem ela
const buffer = doc.getRoot().listBuffers()[0];
let channels = 0;
for (const a of src.getRoot().listAnimations()) {
  const anim = doc.createAnimation(a.getName());
  for (const ch of a.listChannels()) {
    const target = nodes.get(ch.getTargetNode()?.getName()), path = ch.getTargetPath();
    if (!target || target === root || path === 'scale' || !/^ValveBiped\.Bip01_/.test(target.getName())) continue;
    if (path === 'translation' && !/Pelvis/.test(target.getName())) continue;
    const s = ch.getSampler();
    const input = doc.createAccessor().setType('SCALAR').setArray(s.getInput().getArray().slice()).setBuffer(buffer);
    let out = s.getOutput().getArray().slice();
    if (path === 'translation') out = out.map(v => v / k);
    const output = doc.createAccessor().setType(s.getOutput().getType()).setArray(out).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation(s.getInterpolation());
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(target).setTargetPath(path).setSampler(sampler));
    channels++;
  }
}
await doc.transform(resample({tolerance: 1e-4}), prune({keepLeaves: true, keepAttributes: true}));
await io.write(outPath, doc);
console.log('canais', channels, 'animações', doc.getRoot().listAnimations().length);
