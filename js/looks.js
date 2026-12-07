// Everything a player can choose for their own figure, and how a set of choices becomes a `look` for buildPerson.

const color = (name, hex) => ({ name, value: hex });

export const OPTIONS = {
  body: [{ name: 'Man', value: 'man' }, { name: 'Vrouw', value: 'woman' }],
  skin: [color('Licht', 0xf7d7bd), color('Perzik', 0xf0c4a0), color('Getint', 0xd9a273), color('Bruin', 0xa9703f), color('Donker', 0x6e4526)],
  hairStyle: [
    { name: 'Kort', value: 'short' }, { name: 'Lang', value: 'long' }, { name: 'Staart', value: 'ponytail' },
    { name: 'Knotje', value: 'bun' }, { name: 'Krullen', value: 'curls' }, { name: 'Kaal', value: 'bald' },
  ],
  hairColor: [
    color('Zwart', 0x1d1a1a), color('Donkerbruin', 0x4a2f22), color('Bruin', 0x7a5132), color('Blond', 0xd9b45f),
    color('Rood', 0xb5482a), color('Grijs', 0x9a9690), color('Roze', 0xf07fb0), color('Blauw', 0x3f7fd0),
  ],
  outfit: [
    { name: 'Shirt en broek', value: 'trousers' }, { name: 'Shirt en korte broek', value: 'shorts' }, { name: 'Jurkje', value: 'dress' },
  ],
  topColor: [
    color('Blauw', 0x3f6fb5), color('Rood', 0xd2413a), color('Geel', 0xf0c23a), color('Groen', 0x3f8a55),
    color('Roze', 0xf08fb5), color('Paars', 0x7a4fb0), color('Wit', 0xf4f2ee), color('Zwart', 0x1f2126),
  ],
  bottomColor: [
    color('Donkerblauw', 0x2c3a55), color('Spijkerblauw', 0x4f77a8), color('Zwart', 0x23252b),
    color('Beige', 0xc9b48c), color('Groen', 0x4d6b45), color('Bordeaux', 0x7a2a3a),
  ],
  shoes: [color('Wit', 0xf4f2ee), color('Zwart', 0x2a2622), color('Rood', 0xd2413a), color('Geel', 0xf0c23a)],
};

/** Labels of the option groups, in the order the creator shows them. */
export const GROUPS = [
  { key: 'body', label: 'Lichaam' },
  { key: 'skin', label: 'Huidskleur', isColor: true },
  { key: 'hairStyle', label: 'Haar' },
  { key: 'hairColor', label: 'Haarkleur', isColor: true },
  { key: 'outfit', label: 'Kleding' },
  { key: 'topColor', label: 'Kleur shirt', labelFor: { dress: 'Kleur jurkje' }, isColor: true },
  { key: 'bottomColor', label: 'Kleur broek', hiddenFor: ['dress'], isColor: true },
  { key: 'shoes', label: 'Schoenen', isColor: true },
];

export const EXTRAS = [{ key: 'hasGlasses', label: 'Bril' }, { key: 'hasBeard', label: 'Baard' }];

export const DEFAULT_CHOICES = {
  body: 'man', skin: 0xf0c4a0, hairStyle: 'short', hairColor: 0x4a2f22, outfit: 'trousers',
  topColor: 0x3f6fb5, bottomColor: 0x2c3a55, shoes: 0xf4f2ee, hasGlasses: false, hasBeard: false,
};

/** Keeps only choices that still exist, so an old or damaged saved figure can never break the game. */
export function validChoices(saved) {
  const choices = { ...DEFAULT_CHOICES };
  if (!saved || typeof saved !== 'object') return choices;
  for (const [key, options] of Object.entries(OPTIONS)) {
    if (options.some((option) => option.value === saved[key])) choices[key] = saved[key];
  }
  for (const { key } of EXTRAS) choices[key] = saved[key] === true;
  return choices;
}

export function randomChoices() {
  const choices = {};
  for (const [key, options] of Object.entries(OPTIONS)) {
    choices[key] = options[Math.floor(Math.random() * options.length)].value;
  }
  choices.hasGlasses = Math.random() < 0.3;
  choices.hasBeard = choices.body === 'man' && Math.random() < 0.3;
  return choices;
}

export function lookFrom(choices) {
  return {
    top: choices.topColor,
    legs: choices.bottomColor,
    hair: choices.hairColor,
    skin: choices.skin,
    shoes: choices.shoes,
    hairStyle: choices.hairStyle,
    bottom: choices.outfit,
    isFeminine: choices.body === 'woman',
    hasGlasses: choices.hasGlasses,
    beard: choices.hasBeard ? choices.hairColor : null,
  };
}
