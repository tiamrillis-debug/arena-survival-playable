export function isWithinViewCone(observer, target, yaw, fieldOfViewDegrees = 110) {
  const x = Number(observer?.x);
  const z = Number(observer?.z);
  const targetX = Number(target?.x);
  const targetZ = Number(target?.z);
  const heading = Number(yaw);
  if (![x, z, targetX, targetZ, heading].every(Number.isFinite)) return false;
  const dx = targetX - x;
  const dz = targetZ - z;
  const distance = Math.hypot(dx, dz);
  if (distance < 1e-9) return false;
  const rawFov = Number(fieldOfViewDegrees);
  const fov = Math.min(360, Math.max(0, Number.isFinite(rawFov) ? rawFov : 110));
  if (fov >= 360) return true;
  const forwardX = Math.sin(heading);
  const forwardZ = Math.cos(heading);
  const directionDot = (dx * forwardX + dz * forwardZ) / distance;
  return directionDot >= Math.cos(fov * Math.PI / 360);
}

export function updateTargetMemory(previous, target, visible, deltaSeconds, durationSeconds = 3) {
  const duration = Number(durationSeconds);
  if (visible) {
    const x = Number(target?.x);
    const z = Number(target?.z);
    if (![x, z, duration].every(Number.isFinite) || duration <= 0) return null;
    return {x, z, remaining: duration};
  }
  if (!previous || ![previous.x, previous.z, previous.remaining].every(Number.isFinite)) return null;
  const dt = Number(deltaSeconds);
  const elapsed = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const remaining = Math.max(0, previous.remaining - elapsed);
  return remaining > 0 ? {x: previous.x, z: previous.z, remaining} : null;
}

export function perceptionProfile(baseRange, daylight) {
  const range = Number(baseRange);
  const rawLight = Number(daylight);
  const light = Math.min(1, Math.max(0, Number.isFinite(rawLight) ? rawLight : 1));
  const safeRange = Number.isFinite(range) ? Math.max(0, range) : 0;
  return {
    range: safeRange * (0.45 + 0.55 * light),
    fieldOfViewDegrees: 80 + 30 * light
  };
}

export function updateReactionState(wasVisible, remainingSeconds, visible, deltaSeconds, initialDelaySeconds = 0.8) {
  if (!visible) return {visible: false, remaining: 0, canAttack: false};
  if (!wasVisible) {
    const delay = Number(initialDelaySeconds);
    const remaining = Number.isFinite(delay) ? Math.max(0, delay) : 0;
    return {visible: true, remaining, canAttack: remaining <= 0};
  }
  const previous = Number(remainingSeconds);
  const dt = Number(deltaSeconds);
  const elapsed = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const remaining = Math.max(0, (Number.isFinite(previous) ? previous : 0) - elapsed);
  return {visible: true, remaining, canAttack: remaining <= 0};
}
