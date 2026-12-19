const LIMIT = 2400;
const percentile = (values, p) => {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[index];
};
const round = (value, digits = 2) => Number(Number(value || 0).toFixed(digits));

// Lote 0 (checklist): orcamento de referencia simples (verde/amarelo/vermelho)
// para comparar exportacoes entre versoes no mesmo trajeto. Nao e promessa de
// FPS: e a regua combinada para decidir os proximos lotes.
const BUDGET = {
  frameP95Ms: [20, 33.3],       // quadro p95: verde <=20 ms, amarelo <=33,3 ms
  updateP95Ms: [6, 10],         // CPU de update (JS) p95
  renderP95Ms: [6, 10],         // submissao de render (JS) p95
  mainCallsP95: [700, 1000],    // draw calls do passe principal p95
  mainTrianglesP95: [1500000, 2500000],
  longTaskMaxMs: [100, 250],
};
const budgetStatus = (value, [green, yellow]) => value <= green ? 'verde' : value <= yellow ? 'amarelo' : 'vermelho';
// Categorias pelo nome do ancestral mais proximo (casas/móveis/blocos/vegetação
// ja nascem nomeados; bot e viewmodel ganharam nome no index). Conta malhas
// visiveis na cena SEM frustum culling: e teto (upper bound) por categoria,
// nao o que a GPU desenhou; o total real continua em renderer/passes.
const CATEGORY_RULES = [
  ['moveis', /móveis|moveis/i],
  ['casas', /construç|construcao/i],
  ['bots', /^bot$/i],
  ['viewmodel', /^viewmodel$/i],
  ['vegetacao', /vegetação|vegetacao|árvore|arvore|impostores|grama|tufos|Bush_|Fern_|Rock_|Pebble_|Plant_|Grass_/i],
  ['vias', /^(road|bridge|estrada|ponte|calcada|calçada)[_\-. ]/i],
  ['chunks', /^bloco /i],
];
function countSceneCategories(scene) {
  const totals = {};
  for (const [name] of CATEGORY_RULES) totals[name] = {calls: 0, triangles: 0, meshes: 0};
  totals.outros = {calls: 0, triangles: 0, meshes: 0};
  if (!scene) return totals;
  const stack = [[scene, 'outros']];
  while (stack.length) {
    const [object, inherited] = stack.pop();
    if (!object || object.visible === false) continue;
    let category = inherited;
    const name = object.name || '';
    if (name) for (const [cat, re] of CATEGORY_RULES) if (re.test(name)) { category = cat; break; }
    if (object.isMesh && object.geometry) {
      const geometry = object.geometry;
      const indexCount = geometry.index ? geometry.index.count : (geometry.attributes?.position?.count || 0);
      const drawCount = Number.isFinite(geometry.drawRange?.count) ? Math.min(indexCount, geometry.drawRange.count) : indexCount;
      const instances = object.isInstancedMesh ? (object.count || 0) : 1;
      const materials = Array.isArray(object.material) ? Math.max(1, geometry.groups?.length || object.material.length) : 1;
      const bucket = totals[category];
      bucket.calls += materials;
      bucket.triangles += Math.round(drawCount / 3) * instances;
      bucket.meshes += 1;
    }
    const children = object.children || [];
    for (let i = children.length - 1; i >= 0; i--) stack.push([children[i], category]);
  }
  return totals;
}

export function createPerformanceDiagnostics({renderer, getState = () => ({}), getScene = () => null} = {}) {
  const frameTimes = [], updateTimes = [], renderTimes = [], inputCallbackTimes = [], inputHandlerTimes = [], inputToFrameTimes = [], inputToRenderTimes = [], stageSamples = new Map();
  let enabled = false, previousFrame = 0, frameStart = 0, updateStart = 0, renderStart = 0;
  let currentStages = Object.create(null), contextLost = 0, contextRestored = 0;
  let inputEvents = 0, inputCoalesced = 0, framesWithoutInput = 0, inputSinceFrame = false, frameHadInput = false, lastInputEventAt = 0;
  let longTaskCount = 0, longTaskTotal = 0, longTaskMax = 0, longTaskObserver = null;
  // Fase A (CPU): extensao de GPU timer so e pedida ao ligar o painel;
  // desligado, nada aqui toca o contexto WebGL (custo ~zero).
  let gl = null, gpuExt = null, gpuChecked = false;
  const ensureGpu = () => {
    if (gpuChecked) return;
    gpuChecked = true;
    try { gl = renderer?.getContext?.() || null; gpuExt = gl?.getExtension?.('EXT_disjoint_timer_query_webgl2') || null; } catch { gl = null; gpuExt = null; }
  };
  const gpuTimes = [];
  let gpuQuery = null;
  // Fase A (CPU): calls/triangulos por passada. graphics.render() zera
  // renderer.info no inicio, entao a luneta (renderizada antes, no index)
  // sumia da conta. O index fotografa info antes/depois do passe principal:
  // luneta = foto pre-principal menos o principal do quadro anterior;
  // principal = foto pos (inclui sombra/overlay/pos, que vivem dentro de
  // graphics.render e nao da para separar daqui).
  const scopeCallSamples = [], mainCallSamples = [], scopeTriSamples = [], mainTriSamples = [];
  let lastPostInfo = null, pendingScopeInfo = {calls: 0, triangles: 0};
  let lastFrameScope = {calls: 0, triangles: 0}, lastFrameMain = {calls: 0, triangles: 0};
  const startedAt = new Date().toISOString();

  const push = (list, value) => { if (Number.isFinite(value)) { list.push(value); if (list.length > LIMIT) list.shift(); } };
  const beginFrame = now => {
    if (!enabled) return;
    if (previousFrame) push(frameTimes, now - previousFrame);
    frameHadInput = inputSinceFrame;
    if (!frameHadInput) framesWithoutInput++;
    else push(inputToFrameTimes, performance.now() - lastInputEventAt);
    inputSinceFrame = false;
    previousFrame = now; frameStart = now; currentStages = Object.create(null);
  };
  const beginUpdate = () => { if (enabled) updateStart = performance.now(); };
  const endUpdate = () => { if (enabled && updateStart) push(updateTimes, performance.now() - updateStart); };
  const beginRender = () => { if (enabled) { renderStart = performance.now(); if (frameHadInput) push(inputToRenderTimes, renderStart - lastInputEventAt); } };
  const endRender = () => { if (enabled && renderStart) push(renderTimes, performance.now() - renderStart); };
  const cancelFrame = () => { updateStart = 0; renderStart = 0; frameStart = 0; };
  const pollGpu = () => {
    if (!gpuQuery || !gl || !gpuExt) return;
    try {
      if (!gl.getQueryParameter(gpuQuery, gl.QUERY_RESULT_AVAILABLE)) return;
      const disjoint = gl.getParameter(gpuExt.GPU_DISJOINT_EXT);
      if (!disjoint) push(gpuTimes, gl.getQueryParameter(gpuQuery, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(gpuQuery);
    } catch {}
    gpuQuery = null;
  };
  const beginGpu = () => {
    if (!enabled || !gl || !gpuExt || gpuQuery) return;
    try { gpuQuery = gl.createQuery(); gl.beginQuery(gpuExt.TIME_ELAPSED_EXT, gpuQuery); } catch { gpuQuery = null; }
  };
  const endGpu = () => { if (enabled && gl && gpuExt && gpuQuery) { try { gl.endQuery(gpuExt.TIME_ELAPSED_EXT); } catch {} } };
  const eventTime = value => {
    const n = Number(value);
    if (!Number.isFinite(n)) return performance.now();
    return n > performance.timeOrigin ? n - performance.timeOrigin : n;
  };
  const noteInput = (timestamp, handlerMs, coalesced = 1) => {
    if (!enabled) return;
    const now = performance.now();
    inputEvents++; inputCoalesced += Math.max(1, Number(coalesced) || 1); inputSinceFrame = true; lastInputEventAt = eventTime(timestamp);
    push(inputCallbackTimes, Math.max(0, now - lastInputEventAt));
    push(inputHandlerTimes, Math.max(0, Number(handlerMs) || 0));
  };
  const observeLongTasks = () => {
    if (longTaskObserver || !globalThis.PerformanceObserver) return;
    try {
      if (!PerformanceObserver.supportedEntryTypes?.includes('longtask')) return;
      longTaskObserver = new PerformanceObserver(list => {
        if (!enabled) return;
        for (const entry of list.getEntries()) { longTaskCount++; longTaskTotal += entry.duration; longTaskMax = Math.max(longTaskMax, entry.duration); }
      });
      longTaskObserver.observe({type: 'longtask', buffered: true});
    } catch { longTaskObserver = null; }
  };
  const stopLongTasks = () => { longTaskObserver?.disconnect?.(); longTaskObserver = null; };
  const mark = (name, start) => {
    if (!enabled || !Number.isFinite(start) || start <= 0) return;
    const elapsed = performance.now() - start;
    currentStages[name] = round(elapsed, 3);
    if (!stageSamples.has(name)) stageSamples.set(name, []);
    push(stageSamples.get(name), elapsed);
  };
  const noteDuration = (name, ms) => {
    if (!enabled || !Number.isFinite(ms) || ms < 0) return;
    if (!stageSamples.has(name)) stageSamples.set(name, []);
    push(stageSamples.get(name), ms);
  };
  const snapshotInfo = phase => {
    if (!enabled || !renderer?.info?.render) return;
    const r = renderer.info.render;
    if (phase === 'preMain') {
      if (lastPostInfo) pendingScopeInfo = {calls: Math.max(0, r.calls - lastPostInfo.calls), triangles: Math.max(0, r.triangles - lastPostInfo.triangles)};
    } else if (phase === 'postMain') {
      lastFrameScope = pendingScopeInfo; pendingScopeInfo = {calls: 0, triangles: 0};
      lastFrameMain = {calls: r.calls, triangles: r.triangles};
      lastPostInfo = {calls: r.calls, triangles: r.triangles};
      push(scopeCallSamples, lastFrameScope.calls); push(mainCallSamples, lastFrameMain.calls);
      push(scopeTriSamples, lastFrameScope.triangles); push(mainTriSamples, lastFrameMain.triangles);
    }
  };
  const endFrame = () => { if (enabled && frameStart) frameStart = 0; };
  const toggle = value => { enabled = value == null ? !enabled : !!value; if (enabled) { ensureGpu(); observeLongTasks(); const r = renderer?.info?.render; lastPostInfo = r ? {calls: r.calls, triangles: r.triangles} : null; } else { previousFrame = 0; stopLongTasks(); } return enabled; };
  let categoryCache = null, categoryCacheAt = 0;
  const sceneCategories = () => {
    const now = performance.now();
    if (!categoryCache || now - categoryCacheAt > 1000) { categoryCache = countSceneCategories(getScene()); categoryCacheAt = now; }
    return categoryCache;
  };
  const stats = () => {
    pollGpu();
    const info = renderer?.info || {};
    const render = info.render || {};
    const memory = info.memory || {};
    const state = getState() || {};
    const stage = {};
    for (const [name, samples] of stageSamples) stage[name] = {p50: round(percentile(samples, .5), 3), p95: round(percentile(samples, .95), 3), p99: round(percentile(samples, .99), 3), samples: samples.length};
    const frameP95 = round(percentile(frameTimes, .95)), updateP95 = round(percentile(updateTimes, .95)), renderP95 = round(percentile(renderTimes, .95));
    const mainCallsP95 = round(percentile(mainCallSamples, .95), 0), mainTrianglesP95 = round(percentile(mainTriSamples, .95), 0);
    const budgetChecks = {
      frameP95Ms: {value: frameP95, greenUpTo: BUDGET.frameP95Ms[0], yellowUpTo: BUDGET.frameP95Ms[1], status: budgetStatus(frameP95, BUDGET.frameP95Ms)},
      updateP95Ms: {value: updateP95, greenUpTo: BUDGET.updateP95Ms[0], yellowUpTo: BUDGET.updateP95Ms[1], status: budgetStatus(updateP95, BUDGET.updateP95Ms)},
      renderP95Ms: {value: renderP95, greenUpTo: BUDGET.renderP95Ms[0], yellowUpTo: BUDGET.renderP95Ms[1], status: budgetStatus(renderP95, BUDGET.renderP95Ms)},
      mainCallsP95: {value: mainCallsP95, greenUpTo: BUDGET.mainCallsP95[0], yellowUpTo: BUDGET.mainCallsP95[1], status: budgetStatus(mainCallsP95, BUDGET.mainCallsP95)},
      mainTrianglesP95: {value: mainTrianglesP95, greenUpTo: BUDGET.mainTrianglesP95[0], yellowUpTo: BUDGET.mainTrianglesP95[1], status: budgetStatus(mainTrianglesP95, BUDGET.mainTrianglesP95)},
      longTaskMaxMs: {value: round(longTaskMax), greenUpTo: BUDGET.longTaskMaxMs[0], yellowUpTo: BUDGET.longTaskMaxMs[1], status: budgetStatus(longTaskMax, BUDGET.longTaskMaxMs)},
    };
    const budgetOverall = Object.values(budgetChecks).some(c => c.status === 'vermelho') ? 'vermelho' : Object.values(budgetChecks).some(c => c.status === 'amarelo') ? 'amarelo' : 'verde';
    const release = state.release || {};
    return {
      version: release.version || null, build: release.build ?? null, commit: release.commit || null,
      budget: {overall: budgetOverall, checks: budgetChecks},
      categories: enabled ? sceneCategories() : null,
      generatedAt: new Date().toISOString(), startedAt, enabled,
      frameMs: {p50: round(percentile(frameTimes, .5)), p95: frameP95, p99: round(percentile(frameTimes, .99)), max: round(frameTimes.length ? Math.max(...frameTimes.slice(-600)) : 0), samples: frameTimes.length},
      fps: frameTimes.length ? round(1000 / Math.max(.01, percentile(frameTimes, .5)), 1) : 0,
      updateMs: {p50: round(percentile(updateTimes, .5)), p95: updateP95, p99: round(percentile(updateTimes, .99)), samples: updateTimes.length},
      renderMs: {p50: round(percentile(renderTimes, .5)), p95: renderP95, p99: round(percentile(renderTimes, .99)), samples: renderTimes.length},
      gpuMs: {p50: round(percentile(gpuTimes, .5)), p95: round(percentile(gpuTimes, .95)), p99: round(percentile(gpuTimes, .99)), samples: gpuTimes.length, available: !!gpuExt},
      input: {events: inputEvents, coalesced: inputCoalesced, framesWithoutInput, callbackMs: {p50: round(percentile(inputCallbackTimes, .5), 3), p95: round(percentile(inputCallbackTimes, .95), 3)}, handlerMs: {p50: round(percentile(inputHandlerTimes, .5), 3), p95: round(percentile(inputHandlerTimes, .95), 3)}, eventToFrameMs: {p50: round(percentile(inputToFrameTimes, .5), 3), p95: round(percentile(inputToFrameTimes, .95), 3), samples: inputToFrameTimes.length}, eventToRenderMs: {p50: round(percentile(inputToRenderTimes, .5), 3), p95: round(percentile(inputToRenderTimes, .95), 3), samples: inputToRenderTimes.length}},
      longTasks: {count: longTaskCount, totalMs: round(longTaskTotal), maxMs: round(longTaskMax)},
      environment: {visibility: document.visibilityState, orientation: screen.orientation?.type || (innerWidth >= innerHeight ? 'landscape' : 'portrait'), dpr: state.dpr ?? devicePixelRatio ?? 1, preset: state.preset || state.quality || null, presetLabel: state.presetLabel || null, qualityMode: state.qualityMode || null, pixelRatio: state.pixelRatio ?? renderer?.getPixelRatio?.() ?? null, adaptiveScale: state.adaptiveScale ?? null, screen: [innerWidth, innerHeight], hardwareConcurrency: navigator.hardwareConcurrency || null, deviceMemoryGB: navigator.deviceMemory || null, userAgent: navigator.userAgent},
      stages: stage,
      renderer: {calls: lastFrameScope.calls + lastFrameMain.calls || render.calls || 0, triangles: lastFrameScope.triangles + lastFrameMain.triangles || render.triangles || 0, scopeCalls: lastFrameScope.calls, mainCalls: lastFrameMain.calls, scopeTriangles: lastFrameScope.triangles, mainTriangles: lastFrameMain.triangles, points: render.points || 0, lines: render.lines || 0, geometries: memory.geometries || 0, textures: memory.textures || 0, programs: info.programs?.length ?? null},
      passes: {scope: {callsP50: round(percentile(scopeCallSamples, .5), 0), callsP95: round(percentile(scopeCallSamples, .95), 0), callsP99: round(percentile(scopeCallSamples, .99), 0), trianglesP95: round(percentile(scopeTriSamples, .95), 0), samples: scopeCallSamples.length}, main: {callsP50: round(percentile(mainCallSamples, .5), 0), callsP95: mainCallsP95, callsP99: round(percentile(mainCallSamples, .99), 0), trianglesP95: mainTrianglesP95, trianglesP99: round(percentile(mainTriSamples, .99), 0), samples: mainCallSamples.length}},
      memory: performance.memory ? {usedMB: round(performance.memory.usedJSHeapSize / 1048576), totalMB: round(performance.memory.totalJSHeapSize / 1048576), limitMB: round(performance.memory.jsHeapSizeLimit / 1048576)} : null,
      context: {lost: contextLost, restored: contextRestored}, state,
    };
  };
  const panel = () => {
    const s = stats(), f = s.frameMs, u = s.updateMs, r = s.renderMs, mem = s.memory?.usedMB == null ? 'n/d' : `${s.memory.usedMB} MB`;
    const catText = s.categories ? Object.entries(s.categories).filter(([, v]) => v.calls > 0).sort((a, b) => b[1].calls - a[1].calls).map(([name, v]) => `${name} ${v.calls}c/${Math.round(v.triangles / 1000)}k`).join(' · ') : '';
    const stateText = `POS ${s.state.player ? `${s.state.player.x},${s.state.player.z}` : 'n/d'} · BOTS ACORDADOS ${s.state.bots?.awake ?? 'n/d'}/${s.state.bots?.alive ?? 'n/d'} · ESCALA ADAPTATIVA ${s.environment.adaptiveScale ?? 'n/d'}`;
    const stageText = Object.entries(s.stages).sort((a, b) => b[1].p95 - a[1].p95).map(([name, value]) => `${name} ${value.p95}ms`).join(' · ');
    return `VERSÃO ${s.version || 'n/d'} BUILD ${s.build ?? 'n/d'} · ORÇAMENTO ${s.budget.overall.toUpperCase()}<br>${stateText}<br>PRESET ${s.environment.presetLabel || s.environment.preset || 'n/d'}${s.environment.qualityMode ? ` (${s.environment.qualityMode})` : ''} · PIXEL RATIO ${s.environment.pixelRatio ?? 'n/d'}<br>FPS p50 ${s.fps} · FRAME p50/p95/p99 ${f.p50}/${f.p95}/${f.p99}ms<br>CPU p50/p95 ${u.p50}/${u.p95}ms · RENDER ${r.p50}/${r.p95}ms · GPU ${s.gpuMs.available ? `${s.gpuMs.p50}/${s.gpuMs.p95}ms` : 'n/d'}<br>INPUT ${s.input.events} ev · callback p95 ${s.input.callbackMs.p95}ms · handler p95 ${s.input.handlerMs.p95}ms · evento→frame/render p95 ${s.input.eventToFrameMs.p95}/${s.input.eventToRenderMs.p95}ms<br>LONG TASKS ${s.longTasks.count} · máx ${s.longTasks.maxMs}ms · frames sem input ${s.input.framesWithoutInput}<br>CALLS ${s.renderer.calls} (luneta ${s.renderer.scopeCalls} · principal ${s.renderer.mainCalls}) · TRI ${s.renderer.triangles} (luneta ${s.renderer.scopeTriangles}) · GEO ${s.renderer.geometries} · TEX ${s.renderer.textures}<br>MEMÓRIA ${mem}${catText ? `<br>CATEGORIAS (teto, sem frustum) ${catText}` : ''}${stageText ? `<br>${stageText}` : ''}<br><small>F4 exporta JSON · contexto perdido/restaurado ${s.context.lost}/${s.context.restored}</small>`;
  };
  const exportJson = async () => {
    const text = JSON.stringify(stats(), null, 2);
    const name = `arena-performance-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    // Celular: folha de compartilhamento quando disponível; PC/sem suporte: download.
    const file = typeof File !== 'undefined' ? new File([text], name, {type: 'application/json'}) : null;
    if (file && navigator.canShare?.({files: [file]})) {
      try { await navigator.share({files: [file], title: 'Arena Survival — desempenho'}); return; }
      catch (error) { if (error?.name === 'AbortError') return; }
    }
    const blob = new Blob([text], {type: 'application/json'});
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const noteContextLost = () => { contextLost++; };
  const noteContextRestored = () => { contextRestored++; previousFrame = 0; };
  return {beginFrame, beginUpdate, endUpdate, beginRender, endRender, beginGpu, endGpu, cancelFrame, mark, noteDuration, snapshotInfo, endFrame, noteInput, toggle, isEnabled: () => enabled, stats, panel, exportJson, noteContextLost, noteContextRestored};
}
