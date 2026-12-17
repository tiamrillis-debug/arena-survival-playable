export function stepDoorRotation(current, target, deltaSeconds, radiansPerSecond = 3.2) {
  const from = Number(current);
  const to = Number(target);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return Number.isFinite(from) ? from : 0;
  const dt = Number(deltaSeconds);
  const speed = Number(radiansPerSecond);
  if (!Number.isFinite(dt) || !Number.isFinite(speed) || dt <= 0 || speed <= 0) return from;
  const delta = to - from;
  const maxStep = dt * speed;
  if (Math.abs(delta) <= maxStep) return to;
  return from + Math.sign(delta) * maxStep;
}
