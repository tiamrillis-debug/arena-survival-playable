#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const prototype = path.join(root, 'prototype');
const htmlPath = path.join(prototype, 'index.html');
const savePath = path.join(prototype, 'local-save.js');
const html = fs.readFileSync(htmlPath, 'utf8');
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

const modules = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)];
check(modules.length > 0, 'index.html precisa conter um módulo JavaScript embutido');
if (modules.length > 0) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-prototype-'));
  const modulePath = path.join(tempDir, 'index-module.mjs');
  fs.writeFileSync(modulePath, modules.at(-1)[1]);
  try {
    execFileSync(process.execPath, ['--check', modulePath], {stdio: 'pipe'});
  } catch (error) {
    failures.push(`sintaxe do módulo embutido inválida: ${error.stderr?.toString().trim() || error.message}`);
  } finally {
    fs.rmSync(tempDir, {recursive: true, force: true});
  }
}
try {
  execFileSync(process.execPath, ['--check', savePath], {stdio: 'pipe'});
} catch (error) {
  failures.push(`sintaxe de local-save.js inválida: ${error.stderr?.toString().trim() || error.message}`);
}

const jsonRoot = path.join(prototype, 'data');
if (fs.existsSync(jsonRoot)) {
  const walk = (directory) => fs.readdirSync(directory, {withFileTypes: true}).flatMap(entry => {
    const entryPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(entryPath) : entry.name.endsWith('.json') ? [entryPath] : [];
  });
  for (const file of walk(jsonRoot)) {
    try { JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch (error) { failures.push(`JSON inválido em ${path.relative(root, file)}: ${error.message}`); }
  }
}

check(!html.includes("addDrop(bot,'weapon')") && !html.includes("addDrop(bot,'ammo'"), 'fluxo de morte ainda cria drop automático de bot');
check(html.includes("if(gameReady&&gameMode==='map')restoreCorpses();"), 'restauração de cadáveres não está conectada ao reset do mapa');
check(html.includes('#lootPanel{display:none'), 'painel de loot não inicia oculto');
check(html.includes("if(itemId==='mosin')corpse.bot.rifle.visible=false"), 'saque do Mosin não atualiza a aparência do cadáver');
check(html.includes("moveX=moveY=0;lookPointer=null;if(typeof stickId!=='undefined')stickId=null"), 'releaseHeldControls não invalida a captura do joystick');
check(html.includes("$('fire').addEventListener('pointerdown',e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId)"), 'botão de disparo não captura o ponteiro touch');
check(html.includes("$('run').addEventListener('pointerdown',e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId)"), 'botão de corrida não captura o ponteiro touch');
check(html.includes('const botMeshes=[],environmentMeshes=[]') && html.includes('intersectObjects([...environmentMeshes,...botMeshes],false)'), 'linha de tiro não considera obstáculos do cenário');
check(html.includes('function cancelReload()') && html.includes('reloadTimer=setTimeout'), 'recarga não possui cancelamento seguro');
check(fs.readFileSync(savePath,'utf8').includes('SAVE_BACKUP_KEY'), 'save local não possui backup rotativo');
check(html.includes('function updatePerformance') && html.includes('renderer?.info?.render?.calls'), 'instrumentação de desempenho não está presente');
check(!html.includes('cdn.jsdelivr.net'), 'index.html não deve depender de CDN; use prototype/vendor/three');
check(fs.existsSync(path.join(prototype, 'vendor/three/build/three.module.min.js')), 'Three.js local ausente em prototype/vendor/three');
check(html.includes("from './render/graphics.js'") && html.includes('graphics.render()') && html.includes('graphics.setMode(mode)'), 'pipeline gráfico (render/graphics.js) não está conectado');
try { execFileSync(process.execPath, ['--check', path.join(prototype, 'render/graphics.js')], {stdio: 'pipe'}); } catch (error) { failures.push(`sintaxe de render/graphics.js inválida: ${error.stderr?.toString().trim() || error.message}`); }
check(html.includes('function openMapOverlay') && html.includes('worldMapCanvas') && html.includes("mapHud').addEventListener('click',openMapOverlay)"), 'mapa ampliado clicável não está implementado');
check(html.includes('mapState?.minimapCanvas') && html.includes('g.drawImage(image,0,0,w,h)'), 'minimapa não desenha a imagem topográfica do relevo');
check(html.includes("g.arc(point.x,point.y,radius,0,Math.PI*2)") && html.includes('const point=mapPoint(player.x+5000,5000-player.z,w,h)'), 'minimapa não marca a posição atual do personagem');
check(html.includes('g.rotate(Math.atan2(dirY,dirX))') && html.includes('createRadialGradient(0,0,0,0,0,coneLength)'), 'minimapa não mostra a direção da câmera');
check(html.includes("if((gameMode!=='map'&&gameMode!=='build')||!canvas)return") && html.includes("if(gameMode==='map'||gameMode==='build'){minimapClock-=dt"), 'minimapa não atualiza nos modos mapa e construção');
check(html.includes('joystickSprint') && html.includes('moveY<-.72') && html.includes('sprint=keys.ShiftLeft||keys.ShiftRight||runTouch||joystickSprint'), 'corrida automática do joystick não está implementada');
check(html.includes("Math.hypot(player.x-corpse.root.position.x,player.z-corpse.root.position.z)>2"), 'transferência de cadáver não revalida proximidade');
check(html.includes("if(loot.kind==='ammo')reserve=Math.min(weaponProfile.maxReserve,reserve+loot.amount);else transferLootItem") && !html.includes('transferLootItem(loot.label,loot.amount);reserve='), 'loot ambiental de munição pode duplicar inventário e reserva');
check(html.includes('id="doorTouch"') && html.includes("$('doorTouch').addEventListener('pointerdown'"), 'portas não possuem ação touch dedicada');
const architectureSource = fs.readFileSync(path.join(prototype, 'region-architecture.js'), 'utf8');
check(architectureSource.includes('native-door-${stableName}-') && html.includes('state.world.doorStates?.[door.id]') && html.includes('state.world.doorStates[door.id]=door.open'), 'estado de portas nativas não possui ID estável e persistência');
check(html.includes('glass.userData.buildWindowPane=true') && html.includes('glass.visible=!edit.broken') && html.includes('broken:edit.broken===true') && html.includes('function breakBuildWindowPane') && html.includes('edit.broken=true'), 'janela construída não possui estado de vidro quebrável persistido');
check(html.includes('function updateDoorAnimations(dt)') && html.includes('stepDoorRotation(object.rotation.y,target,dt)') && html.includes('door.targetRotation=door.open?door.openRotation:door.closedRotation') && html.includes('hinge.userData.buildDoor=true') && fs.existsSync(path.join(prototype, 'physics/door-motion.js')), 'portas não animam em torno da dobradiça');
check(html.includes('classifyHitZone(hits[0].point.y-bot.root.position.y)') && html.includes('calculateHitDamage(weaponProfile.damage,hits[0].distance,hitZone,weaponProfile.damageFalloff)') && fs.existsSync(path.join(prototype, 'physics/ballistics.js')), 'tiros não usam zona de impacto e queda de dano por distância');
check(html.includes('pane.windowPane=true') && html.includes('collider.active=false') && html.includes('buildRepository.flush(buildEdits.map'), 'quebra de vidro não libera o collider do painel nem força o save');
check(html.includes('saveState=localSave.load();syncWeaponAmmoFromSave();updateWeaponHud()'), 'importação de save não sincroniza a reserva do HUD');
check(html.includes('const WEAPON_CATALOG=') && html.includes("mosin:{id:'mosin'") && html.includes('weaponProfile.fireInterval') && html.includes('weaponProfile.damage'), 'parâmetros da arma não estão centralizados');
check(html.includes("pistol:{id:'pistol'") && html.includes("romero:{id:'romero'") && html.includes('weaponProfile.recoilCamera'), 'perfis individuais de armas ausentes');
check(html.includes('WEAPON_SLOT_ORDER') && html.includes('weaponSlotAccepts') && html.includes('drawWeaponSlot') && html.includes('stowWeapon'), 'slots e estados de transporte das armas ausentes');
check(html.includes('data-weapon-drag') && html.includes('data-weapon-slot') && html.includes("dataTransfer?.setData('text/plain'"), 'inventário de armas não possui arrastar e soltar');
check(fs.readFileSync(savePath, 'utf8').includes('weaponSlots') && fs.readFileSync(savePath, 'utf8').includes('weaponAmmo'), 'save não possui slots e munição por arma');
check(html.includes('function botCanSeePlayer') && html.includes('damagePlayer(8)') && html.includes('b.fireTimer=2.5'), 'bots não possuem combate limitado por visão e cadência');
check(html.includes('perceptionProfile(b.range,graphics?.daylight??1)') && html.includes('perception.fieldOfViewDegrees') && fs.existsSync(path.join(prototype, 'physics/perception.js')), 'percepção dos bots não varia com iluminação');
check(html.includes('updateTargetMemory(b.lastSeen') && html.includes('b.targetX=b.lastSeen.x') && fs.readFileSync(path.join(prototype, 'physics/perception.js'), 'utf8').includes('export function updateTargetMemory'), 'bots não investigam temporariamente a última posição observada');
check(html.includes('updateReactionState(b.visibleLastFrame,b.reactionTimer,visible,dt,b.reactionDelay)') && html.includes('reaction.canAttack&&b.fireTimer<=0'), 'bots atacam sem tempo de reação após adquirir o jogador');
check(html.includes('updateStuckState(b.navState') && html.includes('chooseBotTarget(b,false,{x:b.root.position.x,z:b.root.position.z})') && fs.existsSync(path.join(prototype, 'physics/navigation.js')), 'bots presos não acionam replanejamento local');
check(html.includes('findGridPath({x:b.root.position.x,z:b.root.position.z}') && html.includes('waypoint=b.path[b.pathIndex]'), 'bots não seguem rotas locais contornando bloqueios');
check(html.includes('botSeparationVector({x:b.root.position.x,z:b.root.position.z},bots.filter(other=>other!==b&&other.alive))'), 'bots não aplicam separação de vizinhos próximos');
check(html.includes('slopeMovementProfile(mapState?.terrainSlope?.(player.x+5000,5000-player.z)??0)') && html.includes('sprint=sprintRequested&&slopeProfile.canSprint') && fs.existsSync(path.join(prototype, 'physics/movement.js')), 'inclinação do terreno não modula movimento e corrida');
check(html.includes('for(let attempt=0;attempt<8;attempt++)') && html.includes('if(!blocked(tx,tz))'), 'destinos aleatórios dos bots não são validados contra colisores');
check(html.includes('if(health<=0){recordDeath();started=false;cancelReload();'), 'morte não cancela uma recarga pendente');
check(html.includes("renderer.domElement.addEventListener('pointercancel'"), 'gesto touch da câmera não trata pointercancel');

// Terreno: a malha visível e a física precisam usar a mesma grade, sem eixo espelhado.
const islandMap = fs.readFileSync(path.join(prototype, 'island-map.js'), 'utf8');
const terrainModule = fs.readFileSync(path.join(prototype, 'world/terrain.js'), 'utf8');
check(terrainModule.includes('const z = size - gz * step') && terrainModule.includes('-half + gz * step'), 'malha do terreno com eixo Z espelhado em relação à física (personagem cai perto da água)');
check(terrainModule.includes('const h00 = heights[base]') && terrainModule.includes('index.push(a, b, d, b, c, d)') && islandMap.includes('const terrainHeight = grid.terrainHeight'), 'física do terreno não interpola a mesma grade da malha renderizada');
const chunkMapSource = fs.readFileSync(path.join(prototype, 'world/map-chunks.js'), 'utf8');
check(islandMap.includes('slopeRadiansFromHeight(heightAt') && chunkMapSource.includes('slopeRadiansFromHeight(worldHeight') && !chunkMapSource.includes('terrainSlope: () => 0'), 'inclinação não é calculada a partir de altura nos mapas procedural e Blender');
const graphicsSource = fs.readFileSync(path.join(prototype, 'render/graphics.js'), 'utf8');
check(html.includes('graphics.clockLabel') && graphicsSource.includes('DAY_MINUTES') && graphicsSource.includes('applyDayNight'), 'ciclo de dia e noite não está conectado');
check(html.includes("from './world/map-chunks.js'") && html.includes("./assets/map/manifest.json"), 'carregador do mapa do Blender (world/map-chunks.js) não está conectado');
check(html.includes("from './weapons/viewmodel.js'") && html.includes('graphics.setOverlay('), 'mãos/arma do Blender (weapons/viewmodel.js) não estão conectadas');
for (const doc of ['MAPA_BLENDER_EXPORTACAO.md', 'MAOS_ARMA_BLENDER_EXPORTACAO.md']) check(fs.existsSync(path.join(root, 'docs', doc)), `docs/${doc} ausente`);
const viewmodelConfigPath = path.join(prototype, 'assets/viewmodel/viewmodel.json');
if (fs.existsSync(viewmodelConfigPath)) {
  try {
    const vm = JSON.parse(fs.readFileSync(viewmodelConfigPath, 'utf8'));
    check(typeof vm.hands === 'string' && fs.existsSync(path.join(prototype, 'assets/viewmodel', vm.hands)), `viewmodel.json aponta para um arquivo que não existe (${vm.hands})`);
  } catch (error) { failures.push(`viewmodel.json inválido: ${error.message}`); }
}
for (const file of ['world/terrain.js', 'world/vegetation.js', 'world/map-chunks.js', 'weapons/viewmodel.js', 'region-terrain.js', 'region-architecture.js', 'physics/obb.js', 'physics/volumes.js', 'physics/structure.js', 'physics/door-motion.js', 'physics/ballistics.js', 'physics/perception.js', 'physics/navigation.js', 'physics/movement.js']) {
  try { execFileSync(process.execPath, ['--check', path.join(prototype, file)], {stdio: 'pipe'}); } catch (error) { failures.push(`sintaxe de ${file} inválida: ${error.stderr?.toString().trim() || error.message}`); }
}
check(islandMap.includes('buildMinimapCanvas(512, terrainHeight'), 'minimapa não usa a mesma altura de relevo da física');
check(islandMap.includes('const mainIsland =') && islandMap.includes('const southIsland =') && islandMap.includes('pointInPolygon'), 'silhueta cartográfica do arquipélago não está definida por ilhas reais');
check(islandMap.includes('roads = []') && islandMap.includes('road.from_poi') && islandMap.includes("rgba(249,244,220"), 'rotas cartográficas dos dados do mundo não são desenhadas no minimapa');
check(islandMap.includes('function makeWaterMaterial') && islandMap.includes('ShaderMaterial'), 'água não usa material procedural em shader');
check(islandMap.includes('uTime') && islandMap.includes('uHeight') && islandMap.includes('uFlow'), 'shader de água não possui tempo, ondulação e fluxo');
check(islandMap.includes('worldGeometry: true') && islandMap.includes('mats.lake'), 'rios e lago não possuem tratamento geométrico/visual distinto');
check(html.includes('mapState?.updateWater?.(dt,graphics?.daylight)'), 'relógio da água não é atualizado no loop do jogo');
check(html.includes('const WATER_WALK_LIMIT=-0.35') && html.includes('terrainHeight(x+5000,5000-z)<WATER_WALK_LIMIT'), 'bloqueio de água rasa não usa WATER_WALK_LIMIT');
check(!html.includes('terrainHeight(x+5000,5000-z)<0)'), 'bloqueio de água ainda usa o limite antigo (< 0)');
check(html.includes('function enforceTerrainContact()') && html.includes('resolveEmbeddedPlayer();enforceTerrainContact();'), 'personagem não é recolocado na superfície do terreno após empurrões de colisão');
check(html.includes('function recoverPlayerFromWater()') && html.includes('if(!creatorFlying)recoverPlayerFromWater();'), 'personagem sem recuperação quando fica submerso ou em posição inválida');
check(!fs.existsSync(path.join(prototype, '__surface-test.html')), 'página temporária de teste de superfície ainda está no protótipo');
const readme = fs.readFileSync(path.join(prototype, 'README.md'), 'utf8');
check(!readme.includes('deixam um Mosin e uma caixa de munição'), 'README do protótipo ainda descreve drops antigos');
check(!readme.includes('criaram dois drops'), 'README do protótipo ainda registra teste de drops antigos');

if (failures.length) {
  console.error('validate-prototype: FAIL');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('validate-prototype: PASS');
console.log(`root: ${root}`);
