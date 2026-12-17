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

export function botSeparationVector(position, neighbors, minimumDistance = 1.3) {
  const x = Number(position?.x);
  const z = Number(position?.z);
  const minimum = Number(minimumDistance);
  if (![x, z, minimum].every(Number.isFinite) || minimum <= 0 || !Array.isArray(neighbors)) return {x: 0, z: 0};
  let pushX = 0;
  let pushZ = 0;
  for (const neighbor of neighbors) {
    if (!neighbor || neighbor.alive === false) continue;
    const dx = x - Number(neighbor.x);
    const dz = z - Number(neighbor.z);
    const distance = Math.hypot(dx, dz);
    if (!Number.isFinite(distance) || distance < 1e-9 || distance >= minimum) continue;
    const weight = (minimum - distance) / minimum;
    pushX += dx / distance * weight;
    pushZ += dz / distance * weight;
  }
  const magnitude = Math.hypot(pushX, pushZ);
  if (magnitude > 1) return {x: pushX / magnitude, z: pushZ / magnitude};
  return {x: pushX, z: pushZ};
}
