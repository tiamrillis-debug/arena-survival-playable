const LIMIT = 2400;
const percentile = (values, p) => {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[index];
};
const round = (value, digits = 2) => Number(Number(value || 0).toFixed(digits));

export function createPerformanceDiagnostics({renderer, getState = () => ({})} = {}) {
  const frameTimes = [], updateTimes = [], renderTimes = [], stageSamples = new Map();
  let enabled = false, previousFrame = 0, frameStart = 0, updateStart = 0, renderStart = 0;
  let currentStages = Object.create(null), contextLost = 0, contextRestored = 0;
  const gl = renderer?.getContext?.(), gpuExt = gl?.getExtension?.('EXT_disjoint_timer_query_webgl2');
  const gpuTimes = [];
  let gpuQuery = null;
  const startedAt = new Date().toISOString();

  const push = (list, value) => { if (Number.isFinite(value)) { list.push(value); if (list.length > LIMIT) list.shift(); } };
  const beginFrame = now => {
    if (!enabled) return;
    if (previousFrame) push(frameTimes, now - previousFrame);
    previousFrame = now; frameStart = now; currentStages = Object.create(null);
  };
  const beginUpdate = () => { if (enabled) updateStart = performance.now(); };
  const endUpdate = () => { if (enabled && updateStart) push(updateTimes, performance.now() - updateStart); };
  const beginRender = () => { if (enabled) renderStart = performance.now(); };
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
  const mark = (name, start) => {
    if (!enabled || !Number.isFinite(start)) return;
    const elapsed = performance.now() - start;
    currentStages[name] = round(elapsed, 3);
    if (!stageSamples.has(name)) stageSamples.set(name, []);
    push(stageSamples.get(name), elapsed);
  };
  const endFrame = () => { if (enabled && frameStart) frameStart = 0; };
  const toggle = value => { enabled = value == null ? !enabled : !!value; if (!enabled) previousFrame = 0; return enabled; };
  const stats = () => {
    pollGpu();
    const info = renderer?.info || {};
    const render = info.render || {};
    const memory = info.memory || {};
    const state = getState() || {};
    const stage = {};
    for (const [name, samples] of stageSamples) stage[name] = {p50: round(percentile(samples, .5), 3), p95: round(percentile(samples, .95), 3), samples: samples.length};
    return {
      generatedAt: new Date().toISOString(), startedAt, enabled,
      frameMs: {p50: round(percentile(frameTimes, .5)), p95: round(percentile(frameTimes, .95)), p99: round(percentile(frameTimes, .99)), samples: frameTimes.length},
      fps: frameTimes.length ? round(1000 / Math.max(.01, percentile(frameTimes, .5)), 1) : 0,
      updateMs: {p50: round(percentile(updateTimes, .5)), p95: round(percentile(updateTimes, .95)), samples: updateTimes.length},
      renderMs: {p50: round(percentile(renderTimes, .5)), p95: round(percentile(renderTimes, .95)), samples: renderTimes.length},
      gpuMs: {p50: round(percentile(gpuTimes, .5)), p95: round(percentile(gpuTimes, .95)), samples: gpuTimes.length, available: !!gpuExt},
      stages: stage,
      renderer: {calls: render.calls || 0, triangles: render.triangles || 0, points: render.points || 0, lines: render.lines || 0, geometries: memory.geometries || 0, textures: memory.textures || 0, programs: info.programs?.length ?? null},
      memory: performance.memory ? {usedMB: round(performance.memory.usedJSHeapSize / 1048576), totalMB: round(performance.memory.totalJSHeapSize / 1048576), limitMB: round(performance.memory.jsHeapSizeLimit / 1048576)} : null,
      context: {lost: contextLost, restored: contextRestored}, state,
    };
  };
  const panel = () => {
    const s = stats(), f = s.frameMs, u = s.updateMs, r = s.renderMs, mem = s.memory?.usedMB == null ? 'n/d' : `${s.memory.usedMB} MB`;
    const stageText = Object.entries(s.stages).map(([name, value]) => `${name} ${value.p95}ms`).join(' · ');
    return `FPS p50 ${s.fps} · FRAME p50/p95/p99 ${f.p50}/${f.p95}/${f.p99}ms<br>CPU p50/p95 ${u.p50}/${u.p95}ms · RENDER ${r.p50}/${r.p95}ms · GPU ${s.gpuMs.available ? `${s.gpuMs.p50}/${s.gpuMs.p95}ms` : 'n/d'}<br>CALLS ${s.renderer.calls} · TRI ${s.renderer.triangles} · GEO ${s.renderer.geometries} · TEX ${s.renderer.textures}<br>MEMÓRIA ${mem}${stageText ? `<br>${stageText}` : ''}<br><small>F4 exporta JSON · contexto perdido/restaurado ${s.context.lost}/${s.context.restored}</small>`;
  };
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(stats(), null, 2)], {type: 'application/json'});
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `arena-performance-${new Date().toISOString().replace(/[:.]/g, '-')}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const noteContextLost = () => { contextLost++; };
  const noteContextRestored = () => { contextRestored++; previousFrame = 0; };
  return {beginFrame, beginUpdate, endUpdate, beginRender, endRender, beginGpu, endGpu, cancelFrame, mark, endFrame, toggle, isEnabled: () => enabled, stats, panel, exportJson, noteContextLost, noteContextRestored};
}
