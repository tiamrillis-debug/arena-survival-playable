export function slopeRadiansFromHeight(heightAt, x, z, step = 1) {
  const centerX = Number(x);
  const centerZ = Number(z);
  const sampleStep = Number(step);
  if (typeof heightAt !== 'function' || ![centerX, centerZ, sampleStep].every(Number.isFinite) || sampleStep <= 0) return 0;
  const heights = [heightAt(centerX + sampleStep, centerZ), heightAt(centerX - sampleStep, centerZ), heightAt(centerX, centerZ + sampleStep), heightAt(centerX, centerZ - sampleStep)].map(Number);
  if (!heights.every(Number.isFinite)) return 0;
  const dx = (heights[0] - heights[1]) / (2 * sampleStep);
  const dz = (heights[2] - heights[3]) / (2 * sampleStep);
  return Math.atan(Math.hypot(dx, dz));
}

export function slopeMovementProfile(slopeRadians, maxSprintSlopeRadians = 0.7) {
  const rawSlope = Number(slopeRadians);
  const slope = Math.min(Math.PI / 2, Math.max(0, Number.isFinite(rawSlope) ? rawSlope : 0));
  const rawLimit = Number(maxSprintSlopeRadians);
  const sprintLimit = Math.min(Math.PI / 2, Math.max(0, Number.isFinite(rawLimit) ? rawLimit : 0.7));
  return {
    speedMultiplier: 1 - 0.35 * Math.sin(slope),
    canSprint: slope < sprintLimit
  };
}
