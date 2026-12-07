// Shared constants. World units are metres: x runs west to east, z runs north to south, y is up.

export const WALL = { height: 2.6, thickness: 0.15, loweredScale: 0.1 };

// West wall of the living room and hall. The house runs from here to x = 12.
export const WEST = -1;

export const HOUSE_CENTER = { x: 5.5, z: 5.7 };

export const COLORS = {
  grass: 0x4f7d3c,
  carpet: 0xa8927a,
  carpetHall: 0x9c8a78,
  wall: 0xece5d6,
  door: 0xf1ead9,
  frontDoor: 0xd9822f,
  glass: 0x9fd0e8,
  plywood: 0xdcc9a3,
  plywoodDark: 0xc4ae84,
  steel: 0x8d9299,
  sofa: 0x5b6470,
  sofaDark: 0x4a525c,
  cream: 0xe9dfc6,
  barTop: 0x4a342c,
  stoolRed: 0xd9301f,
  chrome: 0xc9ccd1,
  white: 0xf4f2ee,
  black: 0x1b1c1f,
  darkGrey: 0x3a3d43,
  oak: 0xb9976b,
  pine: 0xa56e3c,
  stairs: 0xb07a45,
  kitchenWood: 0xa78467,
  kitchenTop: 0x2c2c2f,
  poolWood: 0x3b2218,
  poolCloth: 0x1c8fe0,
  plant: 0x3f7d3a,
  pot: 0xd8cdb4,
};

// Mini ramp along the north wall. The profile is shared by the mesh builder and the skating animation.
export const RAMP = {
  x0: WEST + 0.15, x1: 7.3, z0: 0.15, z1: 1.9,
  deck: 0.7, transition: 1.4, radius: 1.5, base: 0.06,
};

export function rampHeight(x) {
  const left = RAMP.x0 + RAMP.deck;
  const right = RAMP.x1 - RAMP.deck;
  const fromEdge = Math.max(0, Math.min(x - left, right - x));
  const intoCurve = Math.max(0, RAMP.transition - fromEdge);
  return RAMP.base + RAMP.radius - Math.sqrt(RAMP.radius ** 2 - intoCurve ** 2);
}

// Guus' junk room behind the ramp: hidden in a dark haze and closed to the player.
export const FORBIDDEN = {
  zones: [
    { x0: 7.6, z0: 0, x1: 12, z1: 4.9 },
    { x0: 6.5, z0: 3.2, x1: 7.6, z1: 4.9 },
  ],
  barrier: { x0: 7.55, z0: 0, x1: 7.63, z1: 3.2 },
  alertDistance: 0.5,
  message: 'HO STOP! VERBODEN TERREIN VAN GUUS',
};

export const PLAYER = { knockback: 0.6, radius: 0.2, speed: 3.2, start: { x: 2.55, z: 15.6 } };
