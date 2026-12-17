const volume = (id, values) => Object.freeze({id, width: values.width, depth: values.depth, height: values.height, collider: values.collider !== false, supportSurface: values.supportSurface === true, walkable: values.walkable === true, coverValue: values.coverValue ?? 0, material: values.material || 'default'});

export const PHYSICS_VOLUMES = Object.freeze({
  foundation: volume('foundation', {width: 4, depth: 4, height: .32, supportSurface: true, walkable: true, material: 'concrete'}),
  wall: volume('wall', {width: 4, depth: .24, height: 3, coverValue: 1, material: 'wood'}),
  doorWall: volume('doorWall', {width: 4, depth: .24, height: 3, coverValue: .7, material: 'wood'}),
  windowWall: volume('windowWall', {width: 4, depth: .24, height: 3, coverValue: .45, material: 'wood'}),
  door: volume('door', {width: 1.05, depth: .14, height: 2.45, material: 'wood'}),
  window: volume('window', {width: 1.65, depth: .08, height: 1.15, coverValue: .2, material: 'glass'}),
  stairs: volume('stairs', {width: 4, depth: 3.48, height: 1.68, supportSurface: true, walkable: true, material: 'wood'}),
  roof: volume('roof', {width: 4, depth: 4, height: .2, supportSurface: true, walkable: true, coverValue: 1, material: 'roof'}),
  roofSloped: volume('roofSloped', {width: 4.7, depth: 4, height: .2, supportSurface: true, walkable: true, coverValue: 1, material: 'roof'}),
  player: volume('player', {width: .84, depth: .84, height: 1.75, collider: true, material: 'flesh'}),
  bot: volume('bot', {width: .8, depth: .8, height: 1.8, collider: true, material: 'flesh'}),
  vehicle: volume('vehicle', {width: 2.2, depth: 4.2, height: 1.6, collider: true, material: 'metal'})
});

export function getPhysicsVolume(id) { return PHYSICS_VOLUMES[id] || null; }
