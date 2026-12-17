const FLOOR = new Set(['floor', 'foundation']);
const WALL = new Set(['wall', 'doorWall', 'windowWall']);

function hasConnection(edit, edits, predicate) {
  return (edit.connections || []).some(id => {
    const target = edits.find(candidate => candidate.id === id);
    return target && predicate(target);
  });
}

export function validateStructure(edits = []) {
  const list = Array.isArray(edits) ? edits.filter(edit => edit && typeof edit.id === 'string') : [];
  const errors = [];
  const validIds = new Set(list.map(edit => edit.id));
  for (const edit of list) {
    if ((edit.connections || []).some(id => !validIds.has(id))) errors.push({id: edit.id, code: 'missing-connection'});
    if (WALL.has(edit.pieceId) && !hasConnection(edit, list, target => FLOOR.has(target.pieceId))) errors.push({id: edit.id, code: 'wall-without-foundation'});
    if (edit.pieceId === 'door' && !hasConnection(edit, list, target => target.pieceId === 'doorWall')) errors.push({id: edit.id, code: 'door-without-door-wall'});
    if (edit.pieceId === 'window' && !hasConnection(edit, list, target => target.pieceId === 'windowWall')) errors.push({id: edit.id, code: 'window-without-window-wall'});
    if (['roof', 'roofSloped'].includes(edit.pieceId) && !hasConnection(edit, list, target => WALL.has(target.pieceId))) errors.push({id: edit.id, code: 'roof-without-wall'});
    if (edit.pieceId === 'stairs' && !hasConnection(edit, list, target => FLOOR.has(target.pieceId))) errors.push({id: edit.id, code: 'stairs-without-floor'});
  }
  return {valid: errors.length === 0, errors};
}
