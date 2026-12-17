#!/usr/bin/env node
// Teste de integração dos assets do Blender sem depender dos arquivos reais:
// 1. gera no navegador blocos de mapa .glb e mãos/arma .glb de exemplo (GLTFExporter);
// 2. abre o jogo servindo esses arquivos no lugar de assets/map e assets/viewmodel;
// 3. confere streaming, altura do chão, colisões, mãos e animação de disparo.
//
// Uso: THREE_PKG=/caminho/do/pacote/three node scripts/test-blender-assets.mjs http://localhost:8765/index.html
// (THREE_PKG = pasta do pacote npm three@0.160.0, de onde vem o GLTFExporter.)
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const url = process.argv[2] || 'http://localhost:8765/index.html';
const pkg = process.env.THREE_PKG;
if (!pkg || !fs.existsSync(path.join(pkg, 'examples/jsm/exporters/GLTFExporter.js'))) { console.error('defina THREE_PKG com a pasta do pacote three@0.160.0'); process.exit(2); }
const failures = [];
const check = (ok, message) => { console.log((ok ? 'ok   ' : 'FALHA ') + message); if (!ok) failures.push(message); };

const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
const servePkg = page => page.route('**/__pkg/**', route => route.fulfill({path: path.join(pkg, new URL(route.request().url()).pathname.split('/__pkg/')[1]), contentType: 'application/javascript'}));

// ---- 1. Gera os .glb de exemplo -------------------------------------------
const maker = await browser.newPage();
await servePkg(maker);
await maker.route('**/assets/map/manifest.json', r => r.fulfill({status: 404, body: ''}));
await maker.goto(url); await maker.waitForTimeout(1500);
const files = await maker.evaluate(async () => {
  const THREE = await import('three');
  const {GLTFExporter} = await import('/__pkg/examples/jsm/exporters/GLTFExporter.js');
  const exporter = new GLTFExporter();
  const toBase64 = buffer => { let s = ''; const bytes = new Uint8Array(buffer); for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
  const exportGlb = (object, animations = []) => new Promise((resolve, reject) => exporter.parse(object, r => resolve(toBase64(r)), reject, {binary: true, animations}));
  const height = (x, z) => 12 + 3 * Math.sin(x * .03) + 2 * Math.cos(z * .025);
  const out = {};
  const manifest = {version: 1, name: 'teste', chunkSize: 250, spawn: {x: -20, z: -20, yaw: 0}, streaming: {load: 300, lod1: 600, unload: 800}, chunks: []};
  for (const [cx, cz] of [[-1, -1], [0, -1], [-1, 0], [0, 0], [2, 2]]) {
    for (const lod of [0, 1]) {
      const scene = new THREE.Scene(), segs = lod ? 10 : 50;
      const geo = new THREE.PlaneGeometry(250, 250, segs, segs); geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx * 250 + 125, z = p.getZ(i) + cz * 250 + 125; p.setY(i, height(x, z)); }
      geo.computeVertexNormals();
      const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: lod ? 0x8a7a50 : 0x5d7a3a, roughness: 1}));
      ground.name = 'GROUND_terreno'; ground.position.set(cx * 250 + 125, 0, cz * 250 + 125); scene.add(ground);
      if (cx === -1 && cz === -1) {
        const house = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 8), new THREE.MeshStandardMaterial({color: 0xb0a890}));
        house.name = 'casa_exemplo'; house.position.set(-40, height(-40, -40) + 3, -40); scene.add(house);
        const col = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 8), new THREE.MeshBasicMaterial());
        col.name = 'COL_casa_exemplo'; col.position.copy(house.position); scene.add(col);
      }
      const file = `chunks/c_${cx}_${cz}${lod ? '_lod1' : ''}.glb`;
      out[file] = await exportGlb(scene);
    }
    manifest.chunks.push({id: `c_${cx}_${cz}`, bounds: [cx * 250, cz * 250, cx * 250 + 250, cz * 250 + 250], file: `chunks/c_${cx}_${cz}.glb`, lod1: `chunks/c_${cx}_${cz}_lod1.glb`});
  }
  out['manifest.json'] = btoa(JSON.stringify(manifest));

  // Mãos: braço com dois ossos e um osso "weapon_socket"; animações Idle, Fire e Reload.
  const bones = [new THREE.Bone(), new THREE.Bone(), new THREE.Bone()];
  bones[0].name = 'upper_arm'; bones[1].name = 'hand'; bones[2].name = 'weapon_socket';
  bones[1].position.set(0, 0, -.3); bones[2].position.set(0, .05, -.05); bones[0].add(bones[1]); bones[1].add(bones[2]);
  const armGeo = new THREE.BoxGeometry(.08, .08, .4, 1, 1, 4); armGeo.translate(0, 0, -.2);
  const skinIndex = [], skinWeight = [], ap = armGeo.attributes.position;
  for (let i = 0; i < ap.count; i++) { const t = Math.min(1, Math.max(0, -ap.getZ(i) / .4)); skinIndex.push(0, 1, 0, 0); skinWeight.push(1 - t, t, 0, 0); }
  armGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4)); armGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  const arm = new THREE.SkinnedMesh(armGeo, new THREE.MeshStandardMaterial({color: 0x3b3e3c, roughness: .9}));
  arm.name = 'maos'; arm.add(bones[0]); arm.bind(new THREE.Skeleton(bones));
  const rig = new THREE.Group(); rig.name = 'rig_maos'; rig.add(arm);
  const q = (x) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, 0)).toArray();
  const clip = (name, times, angles) => new THREE.AnimationClip(name, -1, [new THREE.QuaternionKeyframeTrack('hand.quaternion', times, angles.flatMap(q))]);
  const animations = [clip('Idle', [0, 1, 2], [0, .03, 0]), clip('Fire', [0, .06, .25], [0, -.25, 0]), clip('Reload', [0, .5, 1.2], [0, .6, 0])];
  out['viewmodel/hands.glb'] = await exportGlb(rig, animations);
  const rifle = new THREE.Mesh(new THREE.BoxGeometry(.05, .07, .7), new THREE.MeshStandardMaterial({color: 0x5a3b22}));
  rifle.name = 'arma_exemplo'; rifle.geometry.translate(0, 0, -.25);
  out['viewmodel/weapon.glb'] = await exportGlb(rifle);
  out['viewmodel/viewmodel.json'] = btoa(JSON.stringify({hands: 'hands.glb', weapon: 'weapon.glb', weaponSocket: 'weapon_socket', transform: {position: [0, .05, 0]}, clips: {idle: 'Idle', fire: 'Fire', reload: 'Reload'}}));
  return out;
});
await maker.close();
check(Object.keys(files).length === 14, `gerou ${Object.keys(files).length} arquivos de exemplo`);

// ---- 2. Abre o jogo com os arquivos de exemplo --------------------------
const page = await browser.newPage({viewport: {width: 800, height: 400}});
const errors = [], requested = new Set();
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
await page.route(/\/assets\/(map|viewmodel)\//, route => {
  const p = new URL(route.request().url()).pathname, key = p.includes('/assets/map/') ? p.split('/assets/map/')[1] : 'viewmodel/' + p.split('/assets/viewmodel/')[1];
  requested.add(key);
  if (!files[key]) return route.fulfill({status: 404, body: ''});
  route.fulfill({body: Buffer.from(files[key], 'base64'), contentType: key.endsWith('.json') ? 'application/json' : 'model/gltf-binary'});
});
await page.route(/\/index\.html(\?.*)?$/, async route => {
  const response = await route.fetch();
  const body = (await response.text()).replace('function reset(){', 'window.__arena=()=>({mapState,player,viewmodel,camera,blocked,graphics,emptyMag(){ammo=0}});function reset(){');
  await route.fulfill({response, body});
});
await page.goto(url + '?mapa=blender&viewmodel=blender'); await page.waitForTimeout(5000);
await page.click('#mapBtn', {timeout: 90000}); await page.waitForTimeout(4000);
let state = await page.evaluate(() => {
  const {mapState, player, viewmodel} = window.__arena();
  const loaded = mapState.chunks.filter(c => c.state === 'ready').map(c => c.id + ':LOD' + c.lod);
  return {blender: !!mapState.isBlenderMap, loaded, px: player.x, pz: player.z, feet: player.verticalPosition, ground: mapState.terrainHeight(player.x + 5000, 5000 - player.z), colliders: mapState.buildingColliders.filter(c => c.mapChunk).length, vm: !!viewmodel, clips: viewmodel?.clipNames || []};
});
const expected = (x, z) => 12 + 3 * Math.sin(x * .03) + 2 * Math.cos(z * .025);
check(state.blender, 'jogo usou o mapa do Blender (manifest.json)');
check(state.px === -20 && state.pz === -20, `jogador nasceu no spawn do manifesto (${state.px}, ${state.pz})`);
check(state.loaded.length >= 4 && !state.loaded.some(id => id.startsWith('c_2_2')), `blocos perto carregados e o distante não: ${state.loaded.join(' ')}`);
check(Math.abs(state.ground - expected(-20, -20)) < .15, `altura do chão lida do .glb: ${state.ground.toFixed(2)} (esperado ${expected(-20, -20).toFixed(2)})`);
check(Math.abs(state.feet - state.ground) < .3, `pés do jogador no chão (${state.feet.toFixed(2)})`);
check(state.colliders === 1, `colisão COL_ virou caixa de colisão (${state.colliders})`);
check(state.vm && state.clips.includes('fire') && state.clips.includes('reload'), `mãos do Blender carregadas com animações: ${state.clips.join(', ')}`);

// Colisão: andar contra a casa de exemplo (centro -40,-40, 10 × 8 m) não atravessa.
const blockedInside = await page.evaluate(() => window.__arena().blocked(-40, -40));
check(blockedInside === true, 'a casa de exemplo bloqueia o movimento');

// Recarga (com o carregador vazio) toca a animação Reload.
await page.evaluate(() => window.__arena().emptyMag());
await page.keyboard.press('KeyR'); await page.waitForTimeout(200);
const fireRunning = await page.evaluate(() => { const {viewmodel} = window.__arena(); return viewmodel.mixer._actions.some(a => a.getClip().name === 'Reload' && a.isRunning()); });
check(fireRunning, 'recarga toca a animação Reload das mãos');

// Streaming: teletransporta para longe e confere descarte/carregamento.
await page.evaluate(() => { const {player} = window.__arena(); player.x = 600; player.z = 600; });
await page.waitForTimeout(5000);
state = await page.evaluate(() => window.__arena().mapState.chunks.filter(c => c.state === 'ready').map(c => c.id));
check(state.includes('c_2_2') && !state.includes('c_-1_-1'), `após andar 850 m: carregou o bloco distante e descartou o de origem (${state.join(' ')})`);
check(!errors.length, 'sem erros JavaScript' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await page.close();

// ---- 3. Mãos e arma reais (prototype/assets/viewmodel) ------------------
// Só o mapa é falso aqui (404 -> mapa procedural no modo treino); o viewmodel vem do repositório.
const real = await browser.newPage({viewport: {width: 960, height: 540}});
const realErrors = [];
real.on('pageerror', e => realErrors.push(e.message));
real.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) realErrors.push(m.text()); });
await real.route('**/assets/map/manifest.json', r => r.fulfill({status: 404, body: ''}));
await real.route(/\/index\.html(\?.*)?$/, async route => {
  const response = await route.fetch();
  const body = (await response.text()).replace('function reset(){', 'window.__arena=()=>({viewmodel,graphics,setAim,emptyMag(){ammo=0}});function reset(){');
  await route.fulfill({response, body});
});
await real.goto(url + '?viewmodel=blender'); await real.waitForTimeout(6000);
await real.click('#trainingBtn', {timeout: 90000}).catch(() => real.click('#startBtn', {timeout: 30000}));
await real.waitForTimeout(3000);
const vm = await real.evaluate(() => {
  const {viewmodel} = window.__arena();
  if (!viewmodel) return null;
  let tris = 0; viewmodel.root.traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  return {hasWeapon: viewmodel.hasWeapon, basePose: viewmodel.basePose, magazine: !!viewmodel.magazine, muzzle: viewmodel.muzzle?.toArray(), tris, reddot: document.body.classList.contains('reddot')};
});
check(vm && vm.hasWeapon, 'carabina_com_maos_fp.glb carregada com a arma');
check(vm && vm.basePose.includes('Grip_R') && vm.basePose.includes('Grip_L'), `pose de empunhadura Grip_R/Grip_L ativa (${vm?.basePose})`);
check(vm && vm.magazine, 'carregador Weapon_Magazine encontrado para a recarga');
check(vm && vm.muzzle && vm.muzzle[2] < -.6, `cano na frente (z ${vm?.muzzle?.[2]?.toFixed(3)})`);
check(vm && vm.tris > 40000 && vm.tris < 70000, `triângulos das mãos + arma: ${vm?.tris}`);
check(vm && vm.reddot, 'mira com red dot (sem overlay de luneta)');
const shots = process.env.SHOT_DIR;
if (shots) await real.screenshot({path: path.join(shots, 'viewmodel_quadril.png')});
await real.evaluate(() => window.__arena().setAim(true)); await real.waitForTimeout(1500);
if (shots) await real.screenshot({path: path.join(shots, 'viewmodel_mira.png')});
await real.evaluate(() => window.__arena().setAim(false)); await real.waitForTimeout(800);
await real.evaluate(() => window.__arena().emptyMag()); await real.keyboard.press('KeyR'); await real.waitForTimeout(700);
const magOut = await real.evaluate(() => { const m = window.__arena().viewmodel.magazine; return !m.visible || m.position.y < -.05; });
check(magOut, 'recarga tira o carregador');
if (shots) await real.screenshot({path: path.join(shots, 'viewmodel_recarga.png')});
check(!realErrors.length, 'sem erros JavaScript com as mãos reais' + (realErrors.length ? ': ' + realErrors.slice(0, 3).join(' | ') : ''));
await real.close();

// ---- 4. Mapa real do Blender (prototype/assets/map), se existir ----------
if (fs.existsSync(path.join(path.dirname(new URL(import.meta.url).pathname), '../prototype/assets/map/manifest.json'))) {
  const map = await browser.newPage({viewport: {width: 800, height: 400}});
  const mapErrors = [];
  map.on('pageerror', e => mapErrors.push(e.message));
  map.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) mapErrors.push(m.text()); });
  await map.route(/\/index\.html(\?.*)?$/, async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace('function reset(){', 'window.__arena=()=>({mapState,player,blocked,movePlayer,maintainPlayerSupport,toggleNearestDoor,playerFeetY});function reset(){');
    await route.fulfill({response, body});
  });
  await map.goto(url + '?mapa=blender'); await map.waitForTimeout(6000);
  await map.click('#mapBtn', {timeout: 120000}); await map.waitForTimeout(8000);
  const m = await map.evaluate(() => {
    const {mapState, player, blocked} = window.__arena();
    const walls = mapState.buildingColliders.filter(c => c.h > 2 && Math.min(c.w, c.d) < .5 && c.y < player.verticalPosition + .5 && c.y + c.h > player.verticalPosition + 1.6);
    const lim = mapState.limits;
    return {blender: !!mapState.isBlenderMap, feet: player.verticalPosition, ground: mapState.worldHeight(player.x, player.z),
      colliders: mapState.buildingColliders.length, walls: walls.length, wallsBlocked: walls.filter(c => blocked(c.x, c.z)).length,
      edgeBlocked: blocked(lim[2] - 1, player.z), loot: mapState.lootPoints.length, title: document.getElementById('brand').textContent,
      grass: mapState.vegetation?.count || 0, grassOnBlocked: (() => { const g = mapState.vegetation?.mesh; if (!g) return -1; let bad = 0;
        for (let i = 0; i < g.count; i++) { const e = g.instanceMatrix.array, x = e[i * 16 + 12], z = e[i * 16 + 14]; if (mapState.grassAt(x, z).density === 0) bad++; } return bad; })()};
  });
  check(m.blender, `mapa do Blender carregado (${m.title})`);
  check(Math.abs(m.feet - m.ground) < .3, `jogador nasce no chão do mapa real (${m.feet.toFixed(2)} / ${m.ground.toFixed(2)})`);
  check(m.walls > 0 && m.wallsBlocked === m.walls, `paredes giradas bloqueiam (${m.wallsBlocked}/${m.walls})`);
  check(m.edgeBlocked, 'borda do mapa bloqueia');
  // Portas: fechada bloqueia; aberta deixa entrar subindo o degrau do piso.
  const doorRun = await map.evaluate(() => {
    const A = window.__arena(), P = A.player, doors = A.mapState.architecture.doors;
    let entered = 0, blockedClosed = 0;
    const sample = doors.slice(0, 30);
    for (const d of sample) {
      const c = d.collider, yaw = c.yaw || 0, inside = d.openRotation < 0 ? 1 : -1, nx = Math.sin(yaw) * inside, nz = Math.cos(yaw) * inside;
      const start = () => { P.x = c.x - nx * 1.1; P.z = c.z - nz * 1.1; P.yaw = Math.atan2(-nx, -nz); P.verticalPosition = A.playerFeetY(P.x, P.z); P.isGrounded = true; };
      const walk = () => { for (let i = 0; i < 45; i++) { A.maintainPlayerSupport(); A.movePlayer(nx * .08, nz * .08); A.maintainPlayerSupport(); } return (P.x - c.x) * nx + (P.z - c.z) * nz; };
      if (d.open) { d.open = false; c.active = true; d.group.rotation.y = 0; }
      start(); if (walk() < 0) blockedClosed++;
      start(); A.toggleNearestDoor(); if (d.open && walk() > 1.2) entered++;
      if (d.open) { d.open = false; c.active = true; d.group.rotation.y = 0; }
    }
    let roadDown = 0; A.mapState.root.traverse(o => { if (o.isMesh && /^ROAD/.test(o.name)) { const n = o.geometry.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < .5) roadDown++; } });
    let glass = 0, opaqueGlass = 0; A.mapState.root.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (/vidro|glass/i.test(m?.name || '')) { glass++; if (!m.transparent || m.opacity > .5 || m.side !== 2) opaqueGlass++; } });
    return {doors: doors.length, tested: sample.length, entered, blockedClosed, roadDown, glass, opaqueGlass};
  });
  check(doorRun.doors > 20, `portas nas casas do mapa real (${doorRun.doors})`);
  check(doorRun.blockedClosed === doorRun.tested, `porta fechada bloqueia (${doorRun.blockedClosed}/${doorRun.tested})`);
  check(doorRun.entered === doorRun.tested, `porta aberta deixa entrar na casa (${doorRun.entered}/${doorRun.tested})`);
  check(doorRun.glass > 0 && doorRun.opaqueGlass === 0, `vidro das janelas transparente dos dois lados (${doorRun.glass - doorRun.opaqueGlass}/${doorRun.glass})`);
  check(doorRun.roadDown === 0, `asfalto com a face para cima (${doorRun.roadDown} normais erradas)`);
  check(m.grass > 100, `grama de perto em volta do jogador (${m.grass} tufos)`);
  check(m.grassOnBlocked === 0, `nenhum tufo em rua, casa ou água (${m.grassOnBlocked})`);
  check(!mapErrors.length, 'sem erros JavaScript no mapa real' + (mapErrors.length ? ': ' + mapErrors.slice(0, 3).join(' | ') : ''));
  await map.close();
}
await browser.close();
if (failures.length) { console.error(`${failures.length} verificação(ões) falharam`); process.exit(1); }
console.log('test-blender-assets: PASS');
