// Walking-key mix-up while tipsy: W, A, S and D each walk a different way until the player is sober again.

const MIXED_UP = { KeyA: 'KeyW', KeyD: 'KeyA', KeyW: 'KeyS', KeyS: 'KeyD' };

let isMixedUp = false;

export function mixUpWalkKeys() {
  isMixedUp = true;
}

export function restoreWalkKeys() {
  isMixedUp = false;
}

/** The same confusion for a joystick: [right, forward] comes back turned a quarter while the keys are mixed up. */
export function resolveStick(right, forward) {
  return isMixedUp ? [-forward, right] : [right, forward];
}

/** The walking key the game should act on for a held key. */
export function resolveWalkKey(code) {
  return isMixedUp ? (MIXED_UP[code] ?? code) : code;
}
