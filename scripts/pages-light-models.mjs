#!/usr/bin/env node
// Prepara a cópia do site que vai para o GitHub Pages (o repositório fica intacto,
// com os modelos originais; só a cópia publicada é aligeirada).
//
// Lote 1 do checklist de otimização (build/assets, sem gameplay):
// - Armas do arsenal + mãos (derivadas de assets/viewmodel/armas.json +
//   assets/models/catalog.json): teto de textura 2K, WebP, Meshopt e decimação
//   das 5 de geometria excessiva (tabela por modelId abaixo). Mãos fora do
//   Meshopt (quantização quebra as medidas locais que o arsenal assume).
// - Biblioteca de modelos (catálogo): pipeline por classe — textura ≤1K, WebP,
//   Meshopt e decimação com erro máximo de 0,3% só acima do teto de triângulos
//   da categoria (vegetação 60 mil; demais 40 mil) e nunca em modelo com skin.
//   Antes: 447 MiB servidos, 5 árvores importadas = 278 MiB (pinheiro A
//   94 MiB/1,07 M tris num clique). Loader da biblioteca já registra o decoder.
// - Soldado animado: prune das animações que o jogo não usa (allowlist =
//   BOT_CLIP do index, incluindo fallbacks Quaternius; fora Sprint/Jump/
//   Pistol_Idle/PickUp/Interact/Roll/Hit_Head e os zumbi_*), textura ≤1K
//   (já era 1K), WebP e Meshopt. Antes servido MAIOR que o original
//   (5,7 MB → 7,8 MB) porque o passo antigo só fazia resize e desfazia a
//   compressão. Soldado sem animação (fallback) é o mesmo arquivo da
//   biblioteca: a cópia duplicada sai do site e o index aponta para ela.
// - Casas, blocos, vias e MÓVEIS: Meshopt (loaders já registram o decoder;
//   móveis eram 87 GLBs crus). Arquivo <32 KB ou já comprimido fica como está.
// - Vegetação/terreno PNG → WebP q90 nas mesmas dimensões (referências nos
//   .gltf/.js/.html da cópia são reescritas; originais intactos no repo).
// - Duplicações servidas fora: Mosin cru do boot (usa o tratado da biblioteca),
//   soldado duplicado e carabina da biblioteca (usa a do viewmodel tratada).
// - Guarda em tudo: se o resultado não encolher, mantém o original. Falha em
//   qualquer passo restaura o arquivo e aborta o deploy (nada meio-processado).
// - Teto de segurança: modelo do catálogo servido acima de 12 MB após o
//   pipeline aborta o deploy (modelo novo pesado não passa em silêncio).
// Uso: node scripts/pages-light-models.mjs <pasta-do-site>
import fs from 'node:fs';
import path from 'node:path';
import {execFile, execFileSync} from 'node:child_process';
import {promisify} from 'node:util';

const site = process.argv[2];
if (!site || !fs.existsSync(site)) { console.error('uso: pages-light-models.mjs <pasta-do-site>'); process.exit(1); }
const TEXTURA = Number(process.env.TEXTURA || 1024);
const TEXTURA_ARMA = Number(process.env.TEXTURA_ARMA || 2048);
const models = path.join(site, 'assets/models');
const catalog = JSON.parse(fs.readFileSync(path.join(models, 'catalog.json'), 'utf8'));
const used = new Set(catalog.models.map(m => m.file));
const catalogById = new Map(catalog.models.map(m => [m.id, m]));

const walk = dir => fs.existsSync(dir) ? fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]) : [];
const mb = f => fs.statSync(f).size / 1e6;
const rel = f => path.relative(site, f).split(path.sep).join('/');
const gtAsync = promisify(execFile);
const gt = args => gtAsync('npx', ['--yes', '@gltf-transform/cli@4', ...args], {maxBuffer: 64 * 1024 * 1024});

// Informações do GLB sem carregar a geometria: triângulos, skin, animações.
function glbInfo(file) {
  try {
    const fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(20);
    fs.readSync(fd, head, 0, 20, 0);
    const jsonLen = head.readUInt32LE(12);
    const jsonBuf = Buffer.alloc(jsonLen);
    fs.readSync(fd, jsonBuf, 0, jsonLen, 20);
    fs.closeSync(fd);
    const json = JSON.parse(jsonBuf.toString('utf8'));
    let triangles = 0;
    for (const mesh of json.meshes || []) for (const prim of mesh.primitives || []) {
      const accessor = prim.indices != null ? json.accessors[prim.indices] : json.accessors[prim.attributes?.POSITION];
      if (accessor) triangles += Math.floor(accessor.count / 3);
    }
    const images = (json.images || []).map(image => {
      const view = json.bufferViews?.[image.bufferView];
      return {mime: image.mimeType || '', bytes: view?.byteLength || 0};
    });
    return {triangles, skins: (json.skins || []).length, animations: (json.animations || []).map(a => a.name), images};
  } catch { return {triangles: 0, skins: 0, animations: [], images: []}; }
}

// Remove animações fora da allowlist editando só o JSON do GLB; o passo
// `prune` do gltf-transform depois descarta os accessors órfãos.
function pruneAnimations(file, keep) {
  const buf = fs.readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const before = (json.animations || []).length;
  json.animations = (json.animations || []).filter(a => keep.includes(a.name));
  let jsonBuf = Buffer.from(JSON.stringify(json), 'utf8');
  const pad = (4 - (jsonBuf.length % 4)) % 4;
  jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(pad, 0x20)]);
  const rest = buf.subarray(20 + jsonLen);
  const head = Buffer.alloc(20);
  head.write('glTF', 0); head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + jsonBuf.length + rest.length, 8);
  head.writeUInt32LE(jsonBuf.length, 12); head.write('JSON', 16);
  fs.writeFileSync(file, Buffer.concat([head, jsonBuf, rest]));
  return {before, after: json.animations.length};
}

// Um passo do gltf-transform sobre o arquivo, via temporário.
async function step(file, args) {
  const tmp = file + '.passo.glb';
  await gt([...args, file, tmp]);
  fs.renameSync(tmp, file);
}

// Pipeline completo de um GLB com guarda "não encolheu, mantém original".
async function lighten(file, {texture = TEXTURA, simplifyRatio = 0, webp = true, meshopt = true, keepAnimations = null} = {}) {
  const size = mb(file), backup = file + '.orig.glb';
  fs.copyFileSync(file, backup);
  try {
    if (keepAnimations) {
      const r = pruneAnimations(file, keepAnimations);
      console.log(`${rel(file)}: animações ${r.before} → ${r.after} (allowlist)`);
      await step(file, ['prune']);
    }
    const info = glbInfo(file);
    const imageBytes = info.images.reduce((sum, i) => sum + i.bytes, 0);
    const imagesTiny = imageBytes < size * 1e6 * 0.05;
    if (!imagesTiny && info.images.some(i => i.mime !== 'image/webp')) await step(file, ['resize', '--width', String(texture), '--height', String(texture)]);
    if (simplifyRatio > 0 && simplifyRatio < 1) {
      await step(file, ['weld']);
      await step(file, ['simplify', '--ratio', String(simplifyRatio), '--error', '0.003']);
    }
    if (webp && !imagesTiny && info.images.some(i => i.mime !== 'image/webp')) await step(file, ['webp', '--quality', '90']);
    if (meshopt) await step(file, ['meshopt', '--quantization-volume', 'scene']);
  } catch (error) {
    fs.renameSync(backup, file);
    throw new Error(`falha ao aligeirar ${rel(file)}: ${error.message}`);
  }
  if (mb(file) >= size) { fs.renameSync(backup, file); return {size, depois: size, leve: false}; }
  fs.rmSync(backup);
  return {size, depois: mb(file), leve: true};
}

// Roda tarefas com concorrência limitada (deploy não pode arrastar).
async function pool(items, worker, concurrency = 4) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({length: Math.min(concurrency, items.length)}, async () => {
    while (next < items.length) { const i = next++; results[i] = await worker(items[i]); }
  }));
  return results;
}
const summarize = (rotulo, results) => {
  const leves = results.filter(r => r.leve).length;
  const antes = results.reduce((s, r) => s + r.size, 0);
  const depois = results.reduce((s, r) => s + r.depois, 0);
  console.log(`${rotulo}: ${leves}/${results.length} aligeirados; ${antes.toFixed(1)} MB → ${depois.toFixed(1)} MB`);
  return {antes, depois};
};

const before = walk(site).reduce((s, f) => s + mb(f), 0);
const treated = new Set(); // caminhos absolutos já tratados (não repetir)

// Cópias soltas em assets/models/importados-drive que o catalog.json não usa saem do site.
const drive = path.join(models, 'importados-drive');
let removed = 0;
if (fs.existsSync(drive)) for (const f of fs.readdirSync(drive)) {
  if (f.endsWith('.glb') && !used.has('importados-drive/' + f)) { fs.rmSync(path.join(drive, f)); removed++; }
}

// 1) Armas derivadas do armas.json (modelId → arquivo do catálogo) + mãos.
//    Decimação das 5 de geometria excessiva: fração a manter (~20 mil tris,
//    erro máximo de 0,3% para preservar silhueta e miras).
const SIMPLIFY_ARMA = {'svd_63_-_dragunov': 0.25, awm_rifle: 0.26, 'g17_gen_5_handgun__olight_-_nsw_police_force': 0.27, beretta_pmx_pmxs_comune: 0.35, 'half-life_2_rtx_shotgun_spas-12': 0.48};
const armas = [];
try {
  const arsenal = JSON.parse(fs.readFileSync(path.join(site, 'assets/viewmodel/armas.json'), 'utf8'));
  for (const weapon of Object.values(arsenal.weapons || {})) {
    if (weapon.file) armas.push({rel: 'assets/viewmodel/' + weapon.file, ratio: 0, meshopt: true});
    else if (weapon.modelId && catalogById.has(weapon.modelId)) {
      armas.push({rel: 'assets/models/' + catalogById.get(weapon.modelId).file, ratio: SIMPLIFY_ARMA[weapon.modelId] || 0, meshopt: true});
    } else console.warn(`arma sem arquivo no catálogo: ${weapon.modelId || '?'}`);
  }
  if (arsenal.hands) armas.push({rel: 'assets/viewmodel/' + arsenal.hands, ratio: 0, meshopt: false}); // mãos: sem Meshopt
} catch (error) { console.warn('armas.json ilegível, armas puladas:', error.message); }
{
  const items = armas.filter(a => fs.existsSync(path.join(site, a.rel)));
  for (const a of armas) if (!fs.existsSync(path.join(site, a.rel))) console.warn(`arma não encontrada no site: ${a.rel}`);
  const results = await pool(items, async a => {
    const file = path.join(site, a.rel);
    treated.add(file);
    const r = await lighten(file, {texture: TEXTURA_ARMA, simplifyRatio: a.ratio, meshopt: a.meshopt});
    console.log(`${a.rel}: ${r.size.toFixed(1)} MB → ${r.depois.toFixed(1)} MB`);
    return r;
  });
  summarize('armas', results);
}

// 2) Soldado animado: prune de animações não usadas + pipeline (textura já 1K).
const SOLDADO_ANIMACOES = [
  'fuzil_parado', 'Idle_Loop', 'fuzil_mirando', 'Pistol_Aim_Neutral', 'fuzil_atirar', 'Pistol_Shoot',
  'fuzil_recarregar', 'Pistol_Reload', 'fuzil_andar', 'Walk_Loop', 'fuzil_correr', 'Jog_Fwd_Loop',
  'fuzil_agachado_andar', 'Crouch_Fwd_Loop', 'fuzil_agachado_parado', 'Crouch_Idle_Loop',
  'fuzil_morte', 'Death01', 'fuzil_morte_correndo', 'fuzil_impacto', 'Hit_Chest',
];
{
  const file = path.join(site, 'assets/soldado_animado.glb');
  if (fs.existsSync(file)) {
    treated.add(file);
    const r = await lighten(file, {texture: TEXTURA, keepAnimations: SOLDADO_ANIMACOES});
    console.log(`soldado animado: ${r.size.toFixed(1)} MB → ${r.depois.toFixed(1)} MB`);
  }
}

// 3) Biblioteca de modelos: pipeline por classe a partir do catálogo.
//    Teto de triângulos por categoria; decimação só sem skin e com erro ≤0,3%
//    (o simplify para antes se o erro estourar — árvore grande fica acima do
//    teto, mas leve). Mãos da biblioteca fora do Meshopt, como as do arsenal.
const TETO_TRIS = {vegetacao: 60000};
const TETO_TRIS_PADRAO = 40000;
const SEM_MESHOPT_BIBLIOTECA = new Set(['carabina_com_maos_fp.glb']);
{
  const items = [];
  for (const entry of catalog.models) {
    const file = path.join(models, entry.file);
    if (treated.has(file) || !fs.existsSync(file)) continue;
    if (entry.file === 'carabina_fp.glb') continue; // duplicação: sai no passo 6
    const info = glbInfo(file);
    const teto = TETO_TRIS[entry.category] || TETO_TRIS_PADRAO;
    if (mb(file) < 0.25 && info.triangles <= teto) continue; // já leve
    items.push({entry, file, info, teto});
  }
  const results = await pool(items, async ({entry, file, info, teto}) => {
    treated.add(file);
    const simplifyRatio = info.triangles > teto && info.skins === 0 ? teto / info.triangles : 0;
    const r = await lighten(file, {texture: TEXTURA, simplifyRatio, meshopt: !SEM_MESHOPT_BIBLIOTECA.has(entry.file)});
    console.log(`${rel(file)} [${entry.category}, ${info.triangles} tris${simplifyRatio ? `, simplifica p/ ~${teto}` : ''}]: ${r.size.toFixed(1)} MB → ${r.depois.toFixed(1)} MB`);
    return r;
  });
  summarize('biblioteca de modelos', results);
}

// 4) Casas, blocos do mapa, vias e móveis: Meshopt na geometria.
const jaMeshopt = file => fs.readFileSync(file).includes('EXT_meshopt_compression');
async function comprimir(file, minBytes = 32768) {
  const size = mb(file);
  if (size * 1e6 < minBytes || jaMeshopt(file)) return {size, depois: size, leve: false};
  const backup = file + '.orig.glb';
  fs.copyFileSync(file, backup);
  try {
    const tmp = file + '.passo.glb';
    await gt(['meshopt', '--quantization-volume', 'scene', file, tmp]);
    fs.renameSync(tmp, file);
  } catch (error) {
    fs.renameSync(backup, file);
    throw new Error(`falha ao comprimir ${rel(file)}: ${error.message}`);
  }
  if (mb(file) >= size) { fs.renameSync(backup, file); return {size, depois: size, leve: false}; }
  fs.rmSync(backup);
  return {size, depois: mb(file), leve: true};
}
for (const [dirRel, rotulo] of [
  ['assets/construcoes/modelos', 'construções'],
  ['assets/map/chunks', 'blocos do mapa'],
  ['assets/map/vias', 'vias'],
  ['assets/moveis', 'móveis'],
]) {
  const dir = path.join(site, dirRel);
  if (!fs.existsSync(dir)) { console.warn(`pasta não encontrada no site: ${dirRel}`); continue; }
  const files = walk(dir).filter(f => f.endsWith('.glb'));
  for (const f of files) treated.add(f);
  const minBytes = dirRel === 'assets/moveis' ? 8192 : 32768;
  summarize(rotulo, await pool(files, f => comprimir(f, minBytes)));
}

// 5) Viewmodel legado (carabina com mãos): textura/WebP sem Meshopt.
{
  const file = path.join(site, 'assets/viewmodel/carabina_com_maos_fp.glb');
  if (fs.existsSync(file) && !treated.has(file)) {
    treated.add(file);
    const r = await lighten(file, {texture: TEXTURA, meshopt: false});
    console.log(`${rel(file)}: ${r.size.toFixed(1)} MB → ${r.depois.toFixed(1)} MB`);
  }
}

// 6) Duplicações servidas: uma cópia só, a tratada. Reescrita só na cópia do
//    site e só com âncora exata; sem âncora, mantém as duas (nada quebra).
{
  const indexPath = path.join(site, 'index.html');
  let index = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
  const dedup = [
    // Mosin cru do boot (0,99 MB) → Mosin tratado da biblioteca (mesmo modelo).
    ['./assets/mosin_rifle.glb', './assets/models/mosin_rifle.glb', 'assets/mosin_rifle.glb'],
    // Soldado fallback duplicado → cópia da biblioteca.
    ['./assets/soldado.glb', './assets/models/soldado.glb', 'assets/soldado.glb'],
  ];
  for (const [from, to, duplicate] of dedup) {
    const dupPath = path.join(site, duplicate);
    if (index.includes(from) && fs.existsSync(path.join(site, to.replace('./', ''))) && fs.existsSync(dupPath)) {
      index = index.split(from).join(to);
      fs.rmSync(dupPath);
      console.log(`duplicação fora: ${duplicate} (index usa ${to})`);
    } else console.warn(`duplicação mantida (âncora não encontrada): ${duplicate}`);
  }
  if (index) fs.writeFileSync(indexPath, index);
  // Carabina da biblioteca (crua) → carabina tratada do viewmodel.
  const carabinaCatalogo = path.join(models, 'carabina_fp.glb');
  const carabinaViewmodel = path.join(site, 'assets/viewmodel/carabina_fp.glb');
  const entry = catalog.models.find(m => m.file === 'carabina_fp.glb');
  if (entry && fs.existsSync(carabinaCatalogo) && fs.existsSync(carabinaViewmodel)) {
    entry.file = '../viewmodel/carabina_fp.glb';
    fs.writeFileSync(path.join(models, 'catalog.json'), JSON.stringify(catalog, null, 1) + '\n');
    fs.rmSync(carabinaCatalogo);
    console.log('duplicação fora: assets/models/carabina_fp.glb (catálogo usa ../viewmodel/carabina_fp.glb)');
  }
}

// 7) PNG de vegetação/terreno → WebP q90 (mesmas dimensões), com referências
//    reescritas na cópia. PNG sem referência nenhuma sai do site (lixo servido).
{
  const textFiles = walk(site).filter(f => /\.(gltf|js|html|json)$/.test(f) && path.basename(f) !== 'content-manifest.json');
  const texts = new Map(textFiles.map(f => [f, fs.readFileSync(f, 'utf8')]));
  const pngs = walk(path.join(site, 'assets')).filter(f => f.endsWith('.png') && mb(f) > 0.05);
  let convertidos = 0, semReferencia = 0, antesPng = 0, depoisPng = 0;
  for (const png of pngs) {
    const name = path.basename(png);
    const referenced = [...texts.values()].some(t => t.includes(name));
    if (!referenced) {
      console.log(`PNG sem referência fora do site: ${rel(png)} (${mb(png).toFixed(2)} MB)`);
      antesPng += mb(png); fs.rmSync(png); semReferencia++;
      continue;
    }
    const webp = png.replace(/\.png$/, '.webp');
    try {
      execFileSync('npx', ['--yes', 'sharp-cli@6', '-i', png, '-o', webp, '-f', 'webp', '--quality', '90'], {stdio: 'pipe'});
    } catch (error) {
      console.warn(`PNG mantido (falha no WebP): ${rel(png)}: ${error.message}`);
      if (fs.existsSync(webp)) fs.rmSync(webp);
      continue;
    }
    if (!fs.existsSync(webp) || mb(webp) >= mb(png)) {
      console.warn(`PNG mantido (WebP não encolheu): ${rel(png)}`);
      if (fs.existsSync(webp)) fs.rmSync(webp);
      continue;
    }
    const webpName = path.basename(webp);
    for (const [file, text] of texts) {
      if (text.includes(name)) {
        const updated = text.split(name).join(webpName);
        texts.set(file, updated);
        fs.writeFileSync(file, updated);
      }
    }
    antesPng += mb(png); depoisPng += mb(webp);
    console.log(`${rel(png)} → ${webpName}: ${mb(png).toFixed(2)} MB → ${mb(webp).toFixed(2)} MB`);
    fs.rmSync(png);
    convertidos++;
  }
  console.log(`PNG→WebP: ${convertidos} convertidos, ${semReferencia} sem referência removidos; ${antesPng.toFixed(1)} MB → ${depoisPng.toFixed(1)} MB`);
}

// 8) Demais GLBs pesados fora das listas conhecidas: textura/WebP com guarda
//    (sem Meshopt — loader desconhecido pode não ter decoder) e aviso.
{
  const rest = walk(site).filter(f => f.endsWith('.glb') && !treated.has(f) && mb(f) > 4);
  const results = await pool(rest, async file => {
    console.warn(`GLB pesado fora das listas conhecidas: ${rel(file)} (${mb(file).toFixed(1)} MB) — textura/WebP apenas`);
    return lighten(file, {texture: TEXTURA, meshopt: false});
  });
  if (rest.length) summarize('demais GLBs pesados', results);
}

// 9) Lixo servido: documentação .md da raiz do site fora (atribuição fica).
{
  let lixo = 0, lixoMb = 0;
  for (const f of walk(site).filter(f => f.endsWith('.md') && path.basename(f) !== 'ATTRIBUTION.md')) {
    lixoMb += mb(f); fs.rmSync(f); lixo++;
  }
  if (lixo) console.log(`documentação .md fora do site: ${lixo} arquivos, ${lixoMb.toFixed(2)} MB`);
}

// Teto de segurança da biblioteca após o pipeline.
{
  const pesados = catalog.models
    .map(m => path.join(models, m.file))
    .filter(f => fs.existsSync(f) && mb(f) > 12)
    .map(f => `${rel(f)} (${mb(f).toFixed(1)} MB)`);
  if (pesados.length) throw new Error(`modelo(s) da biblioteca acima do teto de 12 MB após o pipeline: ${pesados.join(', ')}`);
}

const after = walk(site).reduce((s, f) => s + mb(f), 0);
console.log(`pages-light-models: ${removed} cópias removidas; site ${(before / 1000).toFixed(2)} GB → ${(after / 1000).toFixed(2)} GB`);
