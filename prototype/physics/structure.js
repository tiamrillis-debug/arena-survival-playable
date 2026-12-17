const FLOOR = new Set(['floor', 'foundation']);
const WALL = new Set(['wall', 'doorWall', 'windowWall']);

function hasConnection(edit, edits, predicate) {
  return (edit.connections || []).some(id => {
    const target = edits.find(candidate => candidate.id === id);
    return target && predicate(target);
  });
}

function hasStairSupport(edit, edits) {
  const supports = (edit.connections || []).map(id => edits.find(candidate => candidate.id === id))
    .filter(target => target && FLOOR.has(target.pieceId));
  if (supports.length < 2) return false;
  return supports.some(a => supports.some(b => a.id !== b.id && Number(a.level || 0) !== Number(b.level || 0)));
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
    if (edit.pieceId === 'stairs' && !hasStairSupport(edit, list)) errors.push({id: edit.id, code: 'stairs-without-floor'});
  }
  return {valid: errors.length === 0, errors};
}


function distance(a, b) { return Math.hypot(Number(a.x || 0) - Number(b.x || 0), Number(a.z || 0) - Number(b.z || 0)); }
function levelNear(a, b) { return Math.abs(Number(a.level || 0) - Number(b.level || 0)) <= 1; }

export function connectStructureGraph(edits = []) {
  const list = Array.isArray(edits) ? edits.map(edit => ({...edit, connections: Array.isArray(edit.connections) ? [...new Set(edit.connections.map(String))] : []})) : [];
  const addNearest = (edit, predicate, maxDistance = 5) => {
    const target = list.filter(candidate => candidate.id !== edit.id && predicate(candidate) && levelNear(edit, candidate)).sort((a, b) => distance(edit, a) - distance(edit, b))[0];
    if (target && distance(edit, target) <= maxDistance) edit.connections = [...new Set([...edit.connections, target.id])];
  };
  for (const edit of list) {
    if (WALL.has(edit.pieceId)) addNearest(edit, target => FLOOR.has(target.pieceId), 5);
    else if (edit.pieceId === 'door') addNearest(edit, target => target.pieceId === 'doorWall', 2.5);
    else if (edit.pieceId === 'window') addNearest(edit, target => target.pieceId === 'windowWall', 2.5);
    else if (['roof', 'roofSloped'].includes(edit.pieceId)) addNearest(edit, target => WALL.has(target.pieceId), 5);
    else if (edit.pieceId === 'stairs') {
      const targets = list.filter(candidate => candidate.id !== edit.id && FLOOR.has(candidate.pieceId) && levelNear(edit, candidate))
        .sort((a, b) => distance(edit, a) - distance(edit, b));
      const first = targets.find(target => distance(edit, target) <= 5);
      const second = targets.find(target => first && Number(target.level || 0) !== Number(first.level || 0) && distance(edit, target) <= 5);
      for (const target of [first, second]) if (target) edit.connections = [...new Set([...edit.connections, target.id])];
    }
  }
  return list;
}
