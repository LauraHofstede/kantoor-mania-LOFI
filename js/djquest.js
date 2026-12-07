// Opdracht 4: mix the music on the DJ console and work the party lamps.

const FADERS = [
  { id: 'bass', label: 'Bas', min: 0, max: 100, start: 0, targetMin: 60, targetMax: 85, unit: '%', goal: 'Schuif de bas in het groene vak' },
  { id: 'cross', label: 'Crossfader A / B', min: -100, max: 100, start: -100, targetMin: -15, targetMax: 15, unit: '', goal: 'Zet de crossfader in het midden' },
  { id: 'hat', label: 'Hi-hats', min: 0, max: 100, start: 0, targetMin: 40, targetMax: 70, unit: '%', goal: 'Schuif de hi-hats in het groene vak' },
  { id: 'lead', label: 'Melodie', min: 0, max: 100, start: 0, targetMin: 50, targetMax: 80, unit: '%', goal: 'Mix de melodie erin' },
  { id: 'tempo', label: 'Tempo', min: 90, max: 150, start: 100, targetMin: 124, targetMax: 130, unit: ' BPM', goal: 'Zet het tempo tussen 124 en 130 BPM' },
  { id: 'dim', label: 'Lichtsterkte', min: 0, max: 100, start: 20, targetMin: 80, targetMax: 100, unit: '%', goal: 'Schuif de lichtsterkte helemaal open' },
];
const LAMPS = [
  { name: 'Roze', color: '#ff3fa4' },
  { name: 'Blauw', color: '#2f9bff' },
  { name: 'Paars', color: '#9d4bff' },
  { name: 'Groen', color: '#3dff8b' },
];
const PLAY_GOAL = 'Start het nummer op deck A';
const LAMP_GOAL = 'Zet alle vier de lampen aan';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export class DjQuest {
  /**
   * `audio` is the PartyAudio being mixed. `onLamp(index, isOn)` and `onBrightness(0..1)` drive the room lights.
   */
  constructor(root, { audio, onLamp, onBrightness, onComplete, onClose }) {
    this.root = root;
    this.audio = audio;
    this.onLamp = onLamp;
    this.onBrightness = onBrightness;
    this.onComplete = onComplete;
    this.onClose = onClose;
    this.values = Object.fromEntries(FADERS.map((fader) => [fader.id, fader.start]));
    this.lampsOn = LAMPS.map(() => false);
    this.isPlaying = false;
    this.isComplete = false;
    this.goalItems = new Map();
    this.#build();
  }

  get isOpen() { return !this.root.hidden; }

  open() {
    this.root.hidden = false;
    this.#apply();
  }

  close() {
    this.root.hidden = true;
    this.onClose();
  }

  #build() {
    const body = this.root.querySelector('#dj-body');
    this.status = this.root.querySelector('#dj-status');
    this.root.querySelector('#dj-close').addEventListener('click', () => this.close());
    this.root.querySelector('#dj-skip').addEventListener('click', () => this.skipToEnding());

    const goals = el('ul', 'dj-goals');
    const addGoal = (id, text) => {
      const item = el('li', '', text);
      this.goalItems.set(id, item);
      goals.append(item);
    };
    addGoal('play', PLAY_GOAL);
    FADERS.filter((fader) => fader.id !== 'dim').forEach((fader) => addGoal(fader.id, fader.goal));
    addGoal('lamps', LAMP_GOAL);
    addGoal('dim', FADERS.find((fader) => fader.id === 'dim').goal);

    const decks = el('div', 'dj-decks');
    this.platters = [el('div', 'dj-platter'), el('div', 'dj-platter')];
    this.playButton = el('button', 'dj-play', 'Play');
    this.playButton.type = 'button';
    this.playButton.addEventListener('click', () => {
      this.isPlaying = !this.isPlaying;
      this.#apply();
    });
    decks.append(this.platters[0], this.playButton, this.platters[1]);

    const faders = el('div', 'dj-faders');
    this.readouts = new Map();
    for (const fader of FADERS) faders.append(this.#fader(fader));

    const lamps = el('div', 'dj-lamps');
    this.lampButtons = LAMPS.map((lamp, index) => {
      const node = el('button', 'dj-lamp', lamp.name);
      node.type = 'button';
      node.style.setProperty('--lamp', lamp.color);
      node.setAttribute('aria-pressed', 'false');
      node.addEventListener('click', () => {
        this.lampsOn[index] = !this.lampsOn[index];
        this.#apply();
      });
      lamps.append(node);
      return node;
    });

    const left = el('div', 'dj-left');
    left.append(decks, lamps);
    body.append(goals, left, faders);
  }

  #fader(fader) {
    const wrap = el('label', 'dj-fader');
    const title = el('span', 'dj-fader-label', fader.label);
    const readout = el('output', 'dj-fader-value');
    const track = el('span', 'dj-fader-track');
    const band = el('span', 'dj-fader-band');
    const span = fader.max - fader.min;
    band.style.left = `${((fader.targetMin - fader.min) / span) * 100}%`;
    band.style.width = `${((fader.targetMax - fader.targetMin) / span) * 100}%`;
    const input = el('input');
    input.type = 'range';
    input.id = `dj-${fader.id}`;
    input.min = fader.min;
    input.max = fader.max;
    input.value = fader.start;
    input.addEventListener('input', () => {
      this.values[fader.id] = Number(input.value);
      this.#apply();
    });
    track.append(band, input);
    wrap.append(title, readout, track);
    this.readouts.set(fader.id, readout);
    return wrap;
  }

  /** Dev shortcut: put every control on its target, which plays the normal ending. */
  skipToEnding() {
    for (const fader of FADERS) {
      this.values[fader.id] = Math.round((fader.targetMin + fader.targetMax) / 2);
      this.root.querySelector(`#dj-${fader.id}`).value = this.values[fader.id];
    }
    this.lampsOn.fill(true);
    this.isPlaying = true;
    this.#apply();
  }

  #isOnTarget(fader) {
    const value = this.values[fader.id];
    return value >= fader.targetMin && value <= fader.targetMax;
  }

  /** Pushes the console state to the audio, the lamps and the checklist. */
  #apply() {
    const { bass, hat, lead, cross, tempo, dim } = this.values;
    // Equal-power crossfade: deck A carries kick and bass, deck B carries hi-hats and melody
    const mix = ((cross + 100) / 200) * (Math.PI / 2);
    const deckA = Math.cos(mix);
    const deckB = Math.sin(mix);
    this.audio.setLevel('kick', deckA);
    this.audio.setLevel('bass', (bass / 100) * deckA);
    this.audio.setLevel('hat', (hat / 100) * deckB);
    this.audio.setLevel('lead', (lead / 100) * deckB);
    this.audio.setTempo(tempo);
    if (this.isPlaying) this.audio.start();
    else this.audio.stop();

    this.lampsOn.forEach((isOn, index) => {
      this.onLamp(index, isOn);
      this.lampButtons[index].setAttribute('aria-pressed', String(isOn));
    });
    this.onBrightness(dim / 100);

    this.playButton.textContent = this.isPlaying ? 'Pauze' : 'Play';
    this.platters.forEach((platter) => platter.classList.toggle('spinning', this.isPlaying));
    this.root.style.setProperty('--beat', `${60 / tempo}s`);
    for (const fader of FADERS) this.readouts.get(fader.id).textContent = `${this.values[fader.id]}${fader.unit}`;

    const done = new Map(FADERS.map((fader) => [fader.id, this.#isOnTarget(fader)]));
    done.set('play', this.isPlaying);
    done.set('lamps', this.lampsOn.every(Boolean));
    let remaining = 0;
    for (const [id, item] of this.goalItems) {
      item.classList.toggle('done', done.get(id));
      if (!done.get(id)) remaining++;
    }
    if (this.isComplete) return;
    if (remaining > 0) {
      this.status.textContent = `Nog ${remaining} ${remaining === 1 ? 'ding' : 'dingen'} te doen`;
      return;
    }
    this.isComplete = true;
    this.status.textContent = 'Wat een set! Opdracht 4 voltooid. De feestlampen blijven aan.';
    this.onComplete();
  }
}
