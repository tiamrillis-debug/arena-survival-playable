const GEOMETRY_EPSILON = 1e-9;

export function foundationNeighborCandidates(anchor, forward = {x: 0, z: -1}) {
  const {x, z, width, depth, rotation = 0} = anchor || {};
  if (![x, z, width, depth, rotation, forward?.x, forward?.z].every(Number.isFinite) || width <= 0 || depth <= 0) return [];
  const facingLength = Math.hypot(forward.x, forward.z) || 1;
  const facingX = forward.x / facingLength;
  const facingZ = forward.z / facingLength;
  const c = Math.cos(rotation), s = Math.sin(rotation);
  const directions = [
    {name: 'east', x: c, z: -s, distance: width},
    {name: 'west', x: -c, z: s, distance: width},
    {name: 'south', x: s, z: c, distance: depth},
    {name: 'north', x: -s, z: -c, distance: depth}
  ];
  return directions.map((direction, order) => {
    const dx = direction.x * direction.distance;
    const dz = direction.z * direction.distance;
    return {x: x + dx, z: z + dz, direction: direction.name, priority: dx * facingX + dz * facingZ, order};
  }).sort((a, b) => b.priority - a.priority || a.order - b.order);
}

export function selectFoundationNeighborCandidate(anchor, forward, isValid) {
  if (typeof isValid !== 'function') return null;
  const candidates = foundationNeighborCandidates(anchor, forward);
  for (const candidate of candidates) if (isValid(candidate)) return {...candidate, valid: true};
  return candidates.length ? {...candidates[0], valid: false} : null;
}

export function footprintsOverlap(first, second, contactTolerance = 0.02) {
  const valid = footprint => footprint && [footprint.x, footprint.z, footprint.width, footprint.depth, footprint.rotation ?? 0].every(Number.isFinite) && footprint.width > 0 && footprint.depth > 0;
  if (!valid(first) || !valid(second) || !Number.isFinite(contactTolerance) || contactTolerance < 0) return false;
  const axesFor = rotation => {
    const c = Math.cos(rotation), s = Math.sin(rotation);
    return [{x: c, z: -s}, {x: s, z: c}];
  };
  const radiusOn = (footprint, axis) => {
    const [axisX, axisZ] = axesFor(footprint.rotation || 0);
    return footprint.width / 2 * Math.abs(axis.x * axisX.x + axis.z * axisX.z)
      + footprint.depth / 2 * Math.abs(axis.x * axisZ.x + axis.z * axisZ.z);
  };
  const delta = {x: second.x - first.x, z: second.z - first.z};
  const axes = [...axesFor(first.rotation || 0), ...axesFor(second.rotation || 0)];
  return axes.every(axis => {
    const overlap = radiusOn(first, axis) + radiusOn(second, axis) - Math.abs(delta.x * axis.x + delta.z * axis.z);
    return overlap > contactTolerance + GEOMETRY_EPSILON;
  });
}

export function intersectRayWithHeightfield(ray, heightAt, maxDistance = 12, step = 0.5, binaryIterations = 10) {
  if (!ray?.origin || !ray?.direction || typeof heightAt !== 'function' || !Number.isFinite(maxDistance) || maxDistance <= 0 || !Number.isFinite(step) || step <= 0) return null;
  const {origin, direction} = ray;
  if (![origin.x, origin.y, origin.z, direction.x, direction.y, direction.z].every(Number.isFinite)) return null;
  const directionLength = Math.hypot(direction.x, direction.y, direction.z);
  if (directionLength <= GEOMETRY_EPSILON) return null;
  const dx = direction.x / directionLength, dy = direction.y / directionLength, dz = direction.z / directionLength;
  const gapAt = distance => {
    const x = origin.x + dx * distance, z = origin.z + dz * distance;
    const height = Number(heightAt(x, z));
    return Number.isFinite(height) ? origin.y + dy * distance - height : NaN;
  };
  let previousDistance = 0;
  let previousGap = gapAt(previousDistance);
  if (!Number.isFinite(previousGap) || previousGap <= 0) return null;
  for (let distance = Math.min(step, maxDistance); distance <= maxDistance + GEOMETRY_EPSILON; distance = Math.min(distance + step, maxDistance)) {
    const gap = gapAt(distance);
    if (!Number.isFinite(gap)) return null;
    if (previousGap > 0 && gap <= 0) {
      let low = previousDistance, high = distance;
      for (let iteration = 0; iteration < binaryIterations; iteration++) {
        const middle = (low + high) / 2;
        if (gapAt(middle) > 0) low = middle;
        else high = middle;
      }
      const hitDistance = (low + high) / 2;
      const x = origin.x + dx * hitDistance, z = origin.z + dz * hitDistance;
      return {x, y: Number(heightAt(x, z)), z, distance: hitDistance};
    }
    if (distance >= maxDistance) break;
    previousDistance = distance;
    previousGap = gap;
  }
  return null;
}
