const QUARTER_TURN = Math.PI / 2;
const EPSILON = 1e-6;

export function normalizeObbRotation(rotation, tolerance = 1e-4) {
  if (!Number.isFinite(rotation)) return null;
  const turns = Math.round(rotation / QUARTER_TURN);
  const normalized = turns * QUARTER_TURN;
  return Math.abs(rotation - normalized) <= tolerance ? normalized : null;
}

export function createObb({x = 0, z = 0, width, depth, rotation = 0} = {}) {
  const normalizedRotation = normalizeObbRotation(rotation);
  if (![x, z, width, depth].every(Number.isFinite) || width <= 0 || depth <= 0 || normalizedRotation === null) return null;
  const c = Math.cos(normalizedRotation), s = Math.sin(normalizedRotation);
  return {x, z, halfWidth: width / 2, halfDepth: depth / 2, rotation: normalizedRotation, axisX: {x: c, z: -s}, axisZ: {x: s, z: c}};
}

function projectRadius(obb, axis) {
  return obb.halfWidth * Math.abs(axis.x * obb.axisX.x + axis.z * obb.axisX.z) + obb.halfDepth * Math.abs(axis.x * obb.axisZ.x + axis.z * obb.axisZ.z);
}

export function obbOverlap(first, second, padding = 0) {
  const a = first?.halfWidth === undefined ? createObb(first) : first;
  const b = second?.halfWidth === undefined ? createObb(second) : second;
  if (!a || !b || !Number.isFinite(padding) || padding < 0) return false;
  const axes = [a.axisX, a.axisZ, b.axisX, b.axisZ];
  const delta = {x: b.x - a.x, z: b.z - a.z};
  return axes.every(axis => Math.abs(delta.x * axis.x + delta.z * axis.z) <= projectRadius(a, axis) + projectRadius(b, axis) + padding + EPSILON);
}

export function circleIntersectsObb(circle, box, padding = 0) {
  const obb = box?.halfWidth === undefined ? createObb(box) : box;
  if (!obb || !circle || !Number.isFinite(circle.x) || !Number.isFinite(circle.z) || !Number.isFinite(circle.radius) || circle.radius < 0) return false;
  const dx = circle.x - obb.x, dz = circle.z - obb.z;
  const localX = dx * obb.axisX.x + dz * obb.axisX.z;
  const localZ = dx * obb.axisZ.x + dz * obb.axisZ.z;
  const closestX = Math.max(-obb.halfWidth, Math.min(obb.halfWidth, localX));
  const closestZ = Math.max(-obb.halfDepth, Math.min(obb.halfDepth, localZ));
  const tx = localX - closestX, tz = localZ - closestZ;
  return tx * tx + tz * tz <= (circle.radius + padding) ** 2 + EPSILON;
}

export function resolveCircleObb(circle, box, padding = 0) {
  const obb = box?.halfWidth === undefined ? createObb(box) : box;
  if (!obb || !circle || !Number.isFinite(circle.x) || !Number.isFinite(circle.z) || !Number.isFinite(circle.radius) || circle.radius < 0 || !Number.isFinite(padding) || padding < 0) return {hit: false, x: circle?.x, z: circle?.z, depth: 0, normal: {x: 0, z: 0}};
  const dx = circle.x - obb.x, dz = circle.z - obb.z;
  const localX = dx * obb.axisX.x + dz * obb.axisX.z, localZ = dx * obb.axisZ.x + dz * obb.axisZ.z;
  const limitX = obb.halfWidth + circle.radius + padding, limitZ = obb.halfDepth + circle.radius + padding;
  if (Math.abs(localX) > limitX + EPSILON || Math.abs(localZ) > limitZ + EPSILON) return {hit: false, x: circle.x, z: circle.z, depth: 0, normal: {x: 0, z: 0}};
  let nxLocal = 0, nzLocal = 0, depth;
  const closestX = Math.max(-obb.halfWidth, Math.min(obb.halfWidth, localX));
  const closestZ = Math.max(-obb.halfDepth, Math.min(obb.halfDepth, localZ));
  const deltaX = localX - closestX, deltaZ = localZ - closestZ;
  if (deltaX * deltaX + deltaZ * deltaZ > EPSILON) {
    const length = Math.hypot(deltaX, deltaZ);
    depth = circle.radius + padding - length;
    nxLocal = deltaX / length; nzLocal = deltaZ / length;
  } else {
    const escapeX = limitX - Math.abs(localX), escapeZ = limitZ - Math.abs(localZ);
    if (escapeX <= escapeZ) { nxLocal = localX >= 0 ? 1 : -1; depth = escapeX; }
    else { nzLocal = localZ >= 0 ? 1 : -1; depth = escapeZ; }
  }
  if (depth <= EPSILON) return {hit: false, x: circle.x, z: circle.z, depth: 0, normal: {x: 0, z: 0}};
  const nx = nxLocal * obb.axisX.x + nzLocal * obb.axisZ.x, nz = nxLocal * obb.axisX.z + nzLocal * obb.axisZ.z;
  return {hit: true, x: circle.x + nx * depth, z: circle.z + nz * depth, depth, normal: {x: nx, z: nz}};
}

export function sweepPath(start, end, {maxStep = 0.35, collides = () => false} = {}) {
  if (![start?.x, start?.z, end?.x, end?.z].every(Number.isFinite) || !Number.isFinite(maxStep) || maxStep <= 0) return {hit: true, x: start?.x, z: start?.z, steps: 0};
  const distance = Math.hypot(end.x - start.x, end.z - start.z);
  const steps = Math.max(1, Math.ceil(distance / maxStep));
  let previous = {x: start.x, z: start.z};
  for (let index = 1; index <= steps; index++) {
    const t = index / steps;
    const point = {x: start.x + (end.x - start.x) * t, z: start.z + (end.z - start.z) * t};
    if (collides(point, previous)) return {hit: true, x: previous.x, z: previous.z, steps: index};
    previous = point;
  }
  return {hit: false, x: end.x, z: end.z, steps};
}
