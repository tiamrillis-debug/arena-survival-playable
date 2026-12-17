const ZONE_MULTIPLIERS = Object.freeze({head: 2, torso: 1, limb: .65});

export function classifyHitZone(heightAboveGround) {
  const height = Number(heightAboveGround);
  if (!Number.isFinite(height)) return 'torso';
  if (height >= 1.45) return 'head';
  if (height < .72) return 'limb';
  return 'torso';
}

export function calculateHitDamage(baseDamage, distance, zone = 'torso', falloff = {}) {
  const base = Number(baseDamage);
  if (!Number.isFinite(base) || base <= 0) return 0;
  const range = Math.max(0, Number.isFinite(Number(distance)) ? Number(distance) : 0);
  const start = Math.max(0, Number.isFinite(Number(falloff.start)) ? Number(falloff.start) : 20);
  const end = Math.max(start + .001, Number.isFinite(Number(falloff.end)) ? Number(falloff.end) : 100);
  const minimum = Math.min(1, Math.max(0, Number.isFinite(Number(falloff.minMultiplier)) ? Number(falloff.minMultiplier) : .5));
  const progress = Math.min(1, Math.max(0, (range - start) / (end - start)));
  const rangeMultiplier = 1 - progress * (1 - minimum);
  const zoneMultiplier = ZONE_MULTIPLIERS[zone] ?? ZONE_MULTIPLIERS.torso;
  return base * rangeMultiplier * zoneMultiplier;
}
