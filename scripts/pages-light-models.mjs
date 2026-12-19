#!/usr/bin/env node
// Prepara a cópia do site que vai para o GitHub Pages (o repositório fica intacto,
// com os modelos originais; só a cópia publicada é aligeirada).
// - Armas do arsenal + mãos (lista ARMAS): teto de textura 2K, texturas em WebP,
//   geometria comprimida com Meshopt (o loader do jogo já registra o decoder) e
//   decimação das 5 armas de geometria excessiva para ~20 mil triângulos.
//   Antes: 19 armas = 196 MiB servidos quase como estão (a pistola de serviço,
//   75 MiB com textura 4K, era a única alcançada pelo limiar antigo de 20 MB).
// - Demais modelos .glb acima de LIMITE_MB (4 MB): texturas reduzidas para
//   TEXTURA px (4K → 1K), como antes, só que o limiar baixou de 20 para 4 MB
//   (são ~20 arquivos a mais no deploy, medido na árvore do repositório).
// - Cópias soltas em assets/models/importados-drive que o catalog.json não usa saem do site.
// Uso: node scripts/pages-light-models.mjs <pasta-do-site>
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const site = process.argv[2];
if (!site || !fs.existsSync(site)) { console.error('uso: pages-light-models.mjs <pasta-do-site>'); process.exit(1); }
const LIMITE_MB = Number(process.env.LIMITE_MB || 4), TEXTURA = Number(process.env.TEXTURA || 1024);
const TEXTURA_ARMA = Number(process.env.TEXTURA_ARMA || 2048);
const models = path.join(site, 'assets/models');
const catalog = JSON.parse(fs.readFileSync(path.join(models, 'catalog.json'), 'utf8'));
const used = new Set(catalog.models.map(m => m.file));

// Armas resolvidas pelo arsenal (assets/viewmodel/armas.json → catalog.json) + mãos.
// `simplify` = fração de triângulos a manter nas 5 de geometria excessiva
// (SVD 81 mil, AWM 78 mil, G17 73 mil, Beretta PMX 56 mil, SPAS-12 42 mil tris;
// alvo ~20 mil, erro máximo de 0,3% para preservar silhueta e miras).
const ARMAS = [
  ['assets/models/mosin_rifle.glb'],
  ['assets/models/svd_63_-_dragunov_JOGO.glb', 0.25],
  ['assets/models/low-poly_hk_g3_JOGO.glb'],
  ['assets/models/importados-drive/bolt_action_rifle_7_62_4k_JOGO.glb'],
  ['assets/models/akm_reload_animation_JOGO.glb'],
  ['assets/models/m4_-_fps_weapon_animations_pack_v.1_JOGO.glb'],
  ['assets/viewmodel/carabina_fp.glb'],
  ['assets/models/lmg_JOGO.glb'],
  ['assets/models/low-poly_rpk-16_JOGO.glb'],
  ['assets/models/low-poly_q_honey_badger_JOGO.glb'],
  ['assets/models/awm_rifle_JOGO.glb', 0.26],
  ['assets/models/beretta_pmx_pmxs_comune_JOGO.glb', 0.35],
  ['assets/models/pistol_43_tactical__fps_animations_JOGO.glb'],
  ['assets/models/beretta_92_fs_JOGO.glb'],
  ['assets/models/g17_gen_5_handgun__olight_-_nsw_police_force_JOGO.glb', 0.27],
  ['assets/models/importados-drive/service_pistol_4k_JOGO.glb'],
  ['assets/models/romero_shotgun_JOGO.glb'],
  ['assets/models/half-life_2_rtx_shotgun_spas-12_JOGO.glb', 0.48],
  ['assets/models/animated_shotgun_JOGO.glb'],
  ['assets/viewmodel/maos_fp.glb'],
];
const armaPaths = new Set(ARMAS.map(([rel]) => path.join(site, rel)));

const drive = path.join(models, 'importados-drive');
let removed = 0;
if (fs.existsSync(drive)) for (const f of fs.readdirSync(drive)) {
  if (f.endsWith('.glb') && !used.has('importados-drive/' + f)) { fs.rmSync(path.join(drive, f)); removed++; }
}

const walk = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const mb = f => fs.statSync(f).size / 1e6;
const gt = (args) => execFileSync('npx', ['--yes', '@gltf-transform/cli@4', ...args], {stdio: 'pipe'});
// Roda um passo do gltf-transform sobre o arquivo, via temporário.
const step = (file, args) => {
  const tmp = file + '.passo.glb';
  gt([...args, file, tmp]);
  fs.renameSync(tmp, file);
};

const before = walk(site).reduce((s, f) => s + mb(f), 0);

// 1) Armas: textura ≤2K → decimação (5) → WebP → Meshopt. Se o resultado ficar
//    maior que o original (arma já leve), mantém o original.
let armasLeves = 0, armasAntes = 0, armasDepois = 0;
for (const [rel, ratio] of ARMAS) {
  const file = path.join(site, rel);
  if (!fs.existsSync(file)) { console.warn(`arma não encontrada no site: ${rel}`); continue; }
  const size = mb(file), backup = file + '.orig.glb';
  fs.copyFileSync(file, backup);
  try {
    step(file, ['resize', '--width', String(TEXTURA_ARMA), '--height', String(TEXTURA_ARMA)]);
    if (ratio) {
      step(file, ['weld']);
      step(file, ['simplify', '--ratio', String(ratio), '--error', '0.003']);
    }
    step(file, ['webp', '--quality', '90']);
    step(file, ['meshopt', '--quantization-volume', 'scene']);
  } catch (error) {
    fs.renameSync(backup, file);
    throw new Error(`falha ao aligeirar ${rel}: ${error.message}`);
  }
  if (mb(file) >= size) { fs.renameSync(backup, file); }
  else { fs.rmSync(backup); armasLeves++; }
  armasAntes += size; armasDepois += mb(file);
  console.log(`${rel}: ${size.toFixed(1)} MB → ${mb(file).toFixed(1)} MB`);
}
console.log(`armas: ${armasLeves}/${ARMAS.length} aligeiradas; ${armasAntes.toFixed(1)} MB → ${armasDepois.toFixed(1)} MB`);

// 2) Demais modelos pesados: textura → TEXTURA px (comportamento anterior,
//    limiar menor). Armas já tratadas ficam fora para não cair para 1K.
let resized = 0;
for (const file of walk(site).filter(f => f.endsWith('.glb') && !armaPaths.has(f) && mb(f) > LIMITE_MB)) {
  const size = mb(file);
  step(file, ['resize', '--width', String(TEXTURA), '--height', String(TEXTURA)]);
  resized++;
  console.log(`${path.relative(site, file)}: ${size.toFixed(1)} MB → ${mb(file).toFixed(1)} MB`);
}
const after = walk(site).reduce((s, f) => s + mb(f), 0);
console.log(`pages-light-models: ${resized} modelos reduzidos, ${removed} cópias removidas; site ${(before / 1000).toFixed(2)} GB → ${(after / 1000).toFixed(2)} GB`);
