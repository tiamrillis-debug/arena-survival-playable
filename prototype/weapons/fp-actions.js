// Ações em primeira pessoa (recargas, ferrolho, bomba da espingarda, municiar carregador).
//
// Cada ação é uma linha do tempo de quadros-chave escrita em assets/viewmodel/acoes.json:
// trilhas de posição/rotação para o conjunto (root), cada braço (armL/armR), peças da
// arma (part.<nome>: ferrolho, carregador, bomba...) e objetos de mão (prop.<nome>: bala,
// cartucho, pente). Eventos marcados no tempo (ex.: "mag_in", "round_in") avisam o jogo
// no instante certo da animação: a munição muda no evento, não no fim do clipe.
//
// Uma ação também pode ser uma sequência de ações, com uma delas repetida N vezes
// (ex.: abrir ferrolho → bala × N → fechar ferrolho). stopAfterCurrent() interrompe o laço
// depois da repetição atual e pula para o fechamento.
//
// Este arquivo não usa three.js: só números. Testes em tests/domain/fp-actions.test.mjs.

const ZERO3 = Object.freeze([0, 0, 0]);
const smooth = x => x * x * (3 - 2 * x);
const EASE = {linear: x => x, smooth, in: x => x * x, out: x => 1 - (1 - x) * (1 - x)};

// Chave: [tempo, valor] ou [tempo, valor, "linear"|"smooth"|"in"|"out"|"step"] (curva até a próxima).
export function sampleTrack(keys, t) {
  if (!Array.isArray(keys) || !keys.length) return null;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0, ease = 'smooth'] = keys[i], [t1, v1] = keys[i + 1];
    if (t > t1) continue;
    if (ease === 'step') return v0;
    const span = t1 - t0, x = span > 0 ? (t - t0) / span : 1;
    return lerpValue(v0, v1, (EASE[ease] || smooth)(Math.min(1, Math.max(0, x))));
  }
  return keys[keys.length - 1][1];
}

function lerpValue(a, b, x) {
  if (typeof a === 'number') return a + (b - a) * x;
  return a.map((v, i) => v + (b[i] - v) * x);
}

export function actionDuration(def) {
  if (Number.isFinite(def?.duration)) return def.duration;
  let end = 0;
  for (const keys of Object.values(def?.tracks || {})) if (keys.length) end = Math.max(end, keys[keys.length - 1][0]);
  for (const t of Object.values(def?.events || {})) for (const v of [].concat(t)) end = Math.max(end, v);
  return end;
}

// Expande uma sequência em passos simples: [{name, def}], resolvendo "repeat".
export function expandSequence(library, name, {repeat = 1} = {}) {
  const def = library[name];
  if (!def) throw new Error('ação desconhecida: ' + name);
  if (!def.sequence) return [{name, def, loop: false}];
  const steps = [];
  for (const part of def.sequence) {
    const child = library[part.action];
    if (!child) throw new Error('ação desconhecida: ' + part.action + ' (em ' + name + ')');
    const count = part.repeat === 'n' ? Math.max(0, repeat | 0) : Number.isFinite(part.repeat) ? part.repeat : 1;
    for (let i = 0; i < count; i++) steps.push({name: part.action, def: child, loop: part.repeat === 'n', index: i});
  }
  return steps;
}

// Toca uma ação por vez. update(dt) devolve a pose da ação (ou null quando parada).
export function createActionPlayer(library) {
  let steps = null, stepIndex = 0, stepTime = 0, stopRequested = false, listener = null, onEnd = null, blendIn = 0, current = '';
  const FADE = .12; // fusão curta na entrada e na saída para não "pular" da pose base

  function play(name, {repeat = 1, onEvent = null, onEnd: end = null} = {}) {
    const expanded = expandSequence(library, name, {repeat});
    finish(false);
    steps = expanded; stepIndex = 0; stepTime = 0; stopRequested = false; listener = onEvent; onEnd = end; current = name; blendIn = 0;
    if (!steps.length) { finish(true); return false; }
    fireEvents(steps[0], -1, 0);
    return true;
  }

  function finish(completed) {
    if (!steps) return;
    const done = onEnd, name = current;
    steps = null; listener = null; onEnd = null; current = '';
    done?.({name, completed});
  }

  function fireEvents(step, from, to) {
    if (!listener) return;
    for (const [event, times] of Object.entries(step.def.events || {})) {
      for (const t of [].concat(times)) if (t > from && t <= to) listener({event, action: step.name, index: step.index ?? 0, time: t});
    }
  }

  // Pula as repetições que faltam do laço (vai direto para o fechamento).
  function stopAfterCurrent() {
    if (!steps) return;
    stopRequested = true;
  }

  function cancel() { finish(false); }

  function update(dt) {
    if (!steps) return null;
    blendIn = Math.min(1, blendIn + dt / FADE);
    let remaining = dt;
    while (steps && remaining >= 0) {
      const step = steps[stepIndex], length = actionDuration(step.def);
      const next = Math.min(length, stepTime + remaining);
      fireEvents(step, stepTime, next);
      if (!steps) return null;
      remaining -= next - stepTime; stepTime = next;
      if (stepTime < length) break;
      // Passo terminou: próximo (pulando o resto do laço se pediram para parar).
      stepIndex++; stepTime = 0;
      if (stopRequested) while (stepIndex < steps.length && steps[stepIndex].loop) stepIndex++;
      if (stepIndex >= steps.length) { const last = step; finish(true); return {pose: poseAt(last, actionDuration(last.def)), weight: 0}; }
      fireEvents(steps[stepIndex], -1, 0);
      if (remaining <= 0) break;
    }
    if (!steps) return null;
    const step = steps[stepIndex];
    const length = actionDuration(step.def);
    // Fusão de saída no fim do último passo.
    const last = stepIndex === steps.length - 1 || (stopRequested && steps.slice(stepIndex + 1).every(s => s.loop));
    const fadeOut = last ? Math.min(1, Math.max(0, (length - stepTime) / FADE)) : 1;
    return {pose: poseAt(step, stepTime), weight: Math.min(blendIn, fadeOut), action: current, step: step.name};
  }

  function poseAt(step, t) {
    const pose = {};
    for (const [track, keys] of Object.entries(step.def.tracks || {})) pose[track] = sampleTrack(keys, t);
    return pose;
  }

  return {play, update, stopAfterCurrent, cancel, get playing() { return !!steps; }, get name() { return current; },
    has: name => !!library[name]};
}

// Mistura a pose com o peso (0 = pose base, 1 = ação inteira). Vetores somam; visibilidade arredonda.
export function weighPose(pose, weight) {
  const out = {weight};
  for (const [track, value] of Object.entries(pose || {})) {
    if (track.endsWith('.v')) out[track] = weight > .5 ? value : 0;
    else if (track.endsWith('.to') || track.startsWith('cam.')) out[track] = value; // alvo absoluto: quem aplica mistura com o peso
    else if (typeof value === 'number') out[track] = value * weight;
    else out[track] = value.map(v => v * weight);
  }
  return out;
}

export const NO_OFFSET = ZERO3;
