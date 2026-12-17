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

export function findGridPath(start, goal, {isBlocked = () => false, cellSize = 2.5, marginCells = 8, maxNodes = 3000} = {}) {
  const sx = Number(start?.x), sz = Number(start?.z), gx = Number(goal?.x), gz = Number(goal?.z);
  const cell = Number(cellSize), margin = Number(marginCells), nodeLimit = Number(maxNodes);
  if (![sx, sz, gx, gz, cell, margin, nodeLimit].every(Number.isFinite) || cell <= 0 || margin < 0 || nodeLimit < 1 || typeof isBlocked !== 'function') return [];
  const pad = margin * cell;
  const originX = Math.min(sx, gx) - pad;
  const originZ = Math.min(sz, gz) - pad;
  const columns = Math.ceil((Math.max(sx, gx) - originX + pad) / cell) + 1;
  const rows = Math.ceil((Math.max(sz, gz) - originZ + pad) / cell) + 1;
  const total = columns * rows;
  if (!Number.isSafeInteger(total) || total <= 0 || total > 200000) return [];
  const toCell = (x, z) => ({x: Math.max(0, Math.min(columns - 1, Math.floor((x - originX) / cell))), z: Math.max(0, Math.min(rows - 1, Math.floor((z - originZ) / cell)))});
  const startCell = toCell(sx, sz), goalCell = toCell(gx, gz);
  const index = (x, z) => z * columns + x;
  const startIndex = index(startCell.x, startCell.z), goalIndex = index(goalCell.x, goalCell.z);
  if (startIndex === goalIndex) return [];
  const center = (x, z) => ({x: originX + (x + 0.5) * cell, z: originZ + (z + 0.5) * cell});
  const blocked = (x, z) => {
    if (x < 0 || z < 0 || x >= columns || z >= rows) return true;
    if (index(x, z) === startIndex) return false;
    try { const point = center(x, z); return isBlocked(point.x, point.z) === true; }
    catch { return true; }
  };
  if (blocked(goalCell.x, goalCell.z)) return [];
  const previous = new Int32Array(total).fill(-1);
  const queue = new Int32Array(Math.min(total, Math.floor(nodeLimit)));
  let head = 0, tail = 0, visitedCount = 0;
  queue[tail++] = startIndex;
  previous[startIndex] = startIndex;
  const offsets = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  let found = false;
  while (head < tail && visitedCount < nodeLimit) {
    const current = queue[head++];
    visitedCount++;
    if (current === goalIndex) { found = true; break; }
    const cx = current % columns, cz = Math.floor(current / columns);
    for (const [dx, dz] of offsets) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= columns || nz >= rows) continue;
      const next = index(nx, nz);
      if (previous[next] !== -1 || blocked(nx, nz)) continue;
      if (dx !== 0 && dz !== 0 && (blocked(cx + dx, cz) || blocked(cx, cz + dz))) continue;
      if (tail >= queue.length) break;
      previous[next] = current;
      queue[tail++] = next;
    }
  }
  if (!found) return [];
  const path = [];
  for (let current = goalIndex; current !== startIndex; current = previous[current]) {
    if (current < 0 || previous[current] < 0) return [];
    path.push(center(current % columns, Math.floor(current / columns)));
  }
  path.reverse();
  return path;
}
