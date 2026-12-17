import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sampleTrack, actionDuration, expandSequence, createActionPlayer, weighPose} from '../../prototype/weapons/fp-actions.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);

// 1. Quadros-chave: antes, entre (linear e suave), depois e degrau.
const keys = [[0, 0, 'linear'], [1, 10], [2, 20, 'step'], [3, 0]];
near(sampleTrack(keys, -1), 0, 'antes');
near(sampleTrack(keys, .5), 5, 'linear');
near(sampleTrack([[0, 0], [1, 10]], .5), 5, 'suave no meio');
assert.ok(sampleTrack([[0, 0], [1, 10]], .25) < 2.5, 'suave começa devagar');
near(sampleTrack(keys, 2.5), 20, 'degrau');
near(sampleTrack(keys, 9), 0, 'depois');
assert.deepEqual(sampleTrack([[0, [0, 0, 0], 'linear'], [1, [2, 4, 6]]], .5), [1, 2, 3]);

// 2. Sequência com laço e eventos na hora certa.
const lib = {
  abrir: {events: {bolt_open: .2}, tracks: {'root.p': [[0, [0, 0, 0]], [.4, [0, 1, 0]]]}},
  bala: {duration: .5, events: {round_in: .3}},
  fechar: {events: {bolt_close: .1}, tracks: {x: [[0, 0], [.3, 1]]}},
  recarga: {sequence: [{action: 'abrir'}, {action: 'bala', repeat: 'n'}, {action: 'fechar'}]}
};
near(actionDuration(lib.abrir), .4, 'duração pelas trilhas');
assert.equal(expandSequence(lib, 'recarga', {repeat: 3}).length, 5);
assert.equal(expandSequence(lib, 'recarga', {repeat: 0}).length, 2);

const events = []; let ended = null;
const player = createActionPlayer(lib);
player.play('recarga', {repeat: 3, onEvent: e => events.push(e.event), onEnd: e => (ended = e)});
for (let i = 0; i < 300 && player.playing; i++) player.update(1 / 60);
assert.deepEqual(events, ['bolt_open', 'round_in', 'round_in', 'round_in', 'bolt_close']);
assert.deepEqual(ended, {name: 'recarga', completed: true});

// 3. Atirar no meio do laço: termina a bala atual, pula as outras e fecha.
events.length = 0;
player.play('recarga', {repeat: 5, onEvent: e => { events.push(e.event); if (e.event === 'round_in') player.stopAfterCurrent(); }});
for (let i = 0; i < 400 && player.playing; i++) player.update(1 / 60);
assert.deepEqual(events, ['bolt_open', 'round_in', 'bolt_close']);

// 4. Cancelar não dispara mais eventos; um passo grande não perde eventos.
events.length = 0; ended = null;
player.play('recarga', {repeat: 2, onEvent: e => events.push(e.event), onEnd: e => (ended = e)});
player.update(.1); player.cancel(); player.update(1);
assert.deepEqual(events, []);
assert.equal(ended.completed, false);
events.length = 0;
player.play('recarga', {repeat: 2, onEvent: e => events.push(e.event)});
player.update(10);
assert.deepEqual(events, ['bolt_open', 'round_in', 'round_in', 'bolt_close']);
assert.equal(player.playing, false);

// 5. Peso: vetores escalam, visibilidade só com peso > 0,5.
assert.deepEqual(weighPose({'root.p': [2, 4, 0], 'prop.round.v': 1, 'cam.armL.to': [1, 1, 1]}, .5), {weight: .5, 'root.p': [1, 2, 0], 'prop.round.v': 0, 'cam.armL.to': [1, 1, 1]});

// 6. O acoes.json do jogo carrega e as sequências apontam para ações que existem; cada arma com ações aponta para nomes válidos.
const acoes = JSON.parse(readFileSync(new URL('../../prototype/assets/viewmodel/acoes.json', import.meta.url))).acoes;
for (const name of Object.keys(acoes)) assert.ok(expandSequence(acoes, name, {repeat: 2}).length > 0, name);
const armas = JSON.parse(readFileSync(new URL('../../prototype/assets/viewmodel/armas.json', import.meta.url))).weapons;
for (const [id, cfg] of Object.entries(armas)) for (const [logical, name] of Object.entries(cfg.actions || {})) assert.ok(acoes[name], `${id}.${logical} -> ${name}`);
// Munição muda em evento: toda recarga tem um evento que põe munição.
const AMMO_EVENTS = ['round_in', 'clip_in', 'mag_in', 'shell_in'];
for (const [id, cfg] of Object.entries(armas)) for (const [logical, name] of Object.entries(cfg.actions || {})) {
  if (!logical.startsWith('reload')) continue;
  const fired = expandSequence(acoes, name, {repeat: 1}).flatMap(s => Object.keys(s.def.events || {}));
  assert.ok(fired.some(e => AMMO_EVENTS.includes(e)), `${id}.${logical} sem evento de munição`);
}
console.log('fp-actions ok ·', Object.keys(acoes).length, 'ações');
