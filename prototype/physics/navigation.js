export function updateStuckState(state, position, deltaSeconds, {progressDistance = 0.22, timeoutSeconds = 1.5} = {}) {
  const x = Number(position?.x);
  const z = Number(position?.z);
  if (![x, z].every(Number.isFinite)) return {x: Number(state?.x) || 0, z: Number(state?.z) || 0, elapsed: 0, replan: false};
  const previousX = Number(state?.x);
  const previousZ = Number(state?.z);
  if (![previousX, previousZ].every(Number.isFinite)) return {x, z, elapsed: 0, replan: false};
  const distance = Math.hypot(x - previousX, z - previousZ);
  const threshold = Number(progressDistance);
  if (Number.isFinite(threshold) && threshold >= 0 && distance >= threshold) return {x, z, elapsed: 0, replan: false};
  const dt = Number(deltaSeconds);
  const elapsed = Math.max(0, Number(state?.elapsed) || 0) + (Number.isFinite(dt) && dt > 0 ? dt : 0);
  const timeout = Number(timeoutSeconds);
  return {x: previousX, z: previousZ, elapsed, replan: Number.isFinite(timeout) && timeout > 0 && elapsed >= timeout};
}
