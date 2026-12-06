function frameSelection(shots, ids) {
  const byId = new Map(shots.map(shot => [shot.id, shot]));
  return [...new Set(ids)].map(id => {
    const shot = byId.get(id);
    if (!shot) throw new Error('Unknown shot ' + id);
    return [shot.start, shot.end];
  });
}

function dimensions(width, height, preview) {
  if (!preview) return [width, height];
  const scale = Math.min(1, 768 / Math.max(width, height));
  return [width, height].map(size => Math.max(2, 2 * Math.round(size * scale / 2)));
}

module.exports = { frameSelection, dimensions };
