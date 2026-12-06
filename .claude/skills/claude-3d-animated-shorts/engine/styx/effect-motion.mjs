export function ballisticPoint(origin, velocity, gravity, seconds) {
  return origin.map((axis, index) => axis + velocity[index] * seconds -
    (index === 1 ? gravity * seconds ** 2 / 2 : 0));
}

export function windPoint(opening, progress, blocked = false) {
  const [x,y,z] = opening;
  if (blocked && progress > .5) {
    const turn=(progress-.5)*2;
    return [x+turn*.95,y+turn*turn*.65,z+turn*turn*1.25];
  }
  const offset=(.5-progress)*4;
  return [x+Math.sin(offset*.69)*.26,y+Math.sin(offset*.48)*.22,z+offset];
}
