// Opdracht 9: karaoke on the TV. Words of the house song light up one by one on the beat; sing each one while it is lit.

// One entry per word: the text and the note (semitones above A3) it is sung on.
const SONG = [
  [['Guus', 0], ['die', 2], ['danst', 4], ['weer', 7], ['voor', 4], ['de', 2], ['tv', 0]],
  [['Laura', 0], ['schenkt', 2], ['een', 4], ['sour', 7], ['voor', 9], ['twee', 7]],
  [['Menno', 4], ['wint', 4], ['alweer', 7], ['met', 9], ['pool', 12]],
  [['en', 9], ['Sukkeltje', 7], ['vindt', 4], ['alles', 2], ['cool', 0]],
  [['Kantoor', 12], ['Mania', 9], ['hier', 7], ['is', 7], ['het', 9], ['feest', 12]],
  [['wie', 9], ['het', 7], ['laatst', 4], ['gaat', 2], ['danst', 4], ['het', 2], ['meest', 0]],
];
const BEAT = { secondsPerWord: 0.62, lineGapWords: 1.5, countInSeconds: 3, earlySeconds: 0.14 };
const PASS_SHARE = 0.7;
const SOUND = { baseHertz: 220, sungVolume: 0.22, guideVolume: 0.05, noteSeconds: 0.45, wrongHertz: 92 };
const END_DELAY_MS = 2200;

/** Every word with the moment it lights up, counted in seconds from the start of the song. */
function schedule() {
  const words = [];
  let time = BEAT.countInSeconds;
  SONG.forEach((line, lineIndex) => {
    for (const [text, note] of line) {
      words.push({ text, note, lineIndex, from: time, until: time + BEAT.secondsPerWord, state: 'waiting' });
      time += BEAT.secondsPerWord;
    }
    time += BEAT.secondsPerWord * BEAT.lineGapWords;
  });
  return words;
}

export class KaraokeQuest {
  constructor(root, { onWin, onFail, onClose }) {
    this.root = root;
    this.onWin = onWin;
    this.onFail = onFail;
    this.onClose = onClose;
    this.lineBox = root.querySelector('#karaoke-line');
    this.nextBox = root.querySelector('#karaoke-next');
    this.status = root.querySelector('#karaoke-status');
    this.singButton = root.querySelector('#karaoke-sing');
    this.isOpen = false;
    this.audio = null;
    this.isMuted = false;

    this.singButton.addEventListener('click', () => this.#sing());
    addEventListener('keydown', (event) => { if (this.isOpen && event.code === 'KeyE') this.#sing(); });
    root.querySelector('#karaoke-close').addEventListener('click', () => this.#close(this.onClose));
    root.querySelector('#karaoke-skip-good').addEventListener('click', () => this.#close(this.onWin));
    root.querySelector('#karaoke-skip-bad').addEventListener('click', () => this.#close(this.onFail));
  }

  open() {
    this.isOpen = true;
    this.isOver = false;
    this.words = schedule();
    this.hits = 0;
    this.shownLine = -1;
    this.startedAt = performance.now();
    this.root.hidden = false;
    this.#startAudio();
    this.singButton.focus();
    requestAnimationFrame(() => this.#frame());
  }

  // ---------- singing ----------

  /** Sings the word that is lit right now. Singing when nothing is lit only makes a false note. */
  #sing() {
    if (!this.isOpen || this.isOver) return;
    const now = this.#songTime();
    const word = this.words.find((entry) => entry.state === 'waiting' && now >= entry.from - BEAT.earlySeconds && now < entry.until);
    if (!word) {
      this.#playTone(SOUND.wrongHertz, SOUND.sungVolume, 'sawtooth');
      return;
    }
    word.state = 'hit';
    this.hits++;
    this.#playTone(SOUND.baseHertz * 2 ** (word.note / 12), SOUND.sungVolume, 'triangle');
    this.#showLine(word.lineIndex, now);
  }

  #frame() {
    if (!this.isOpen || this.isOver) return;
    const now = this.#songTime();
    for (const word of this.words) {
      if (word.state === 'waiting' && now >= word.until) word.state = 'missed';
      if (!word.wasCued && now >= word.from) {
        word.wasCued = true;
        this.#playTone(SOUND.baseHertz * 2 ** (word.note / 12) / 2, SOUND.guideVolume, 'sine'); // soft guide note
      }
    }
    const current = this.words.find((word) => now < word.until) ?? null;
    if (current === null) {
      this.#finish();
      return;
    }
    this.#showLine(current.lineIndex, now);
    const countIn = Math.ceil(BEAT.countInSeconds - now);
    this.status.textContent = countIn > 0 ? `Daar gaan we… ${countIn}` : `${this.hits} van ${this.words.length} woorden gezongen`;
    requestAnimationFrame(() => this.#frame());
  }

  #finish() {
    this.isOver = true;
    const hasPassed = this.hits >= Math.ceil(this.words.length * PASS_SHARE);
    this.status.textContent = hasPassed
      ? `${this.hits} van ${this.words.length}: wat een stem!`
      : `${this.hits} van ${this.words.length}: dat was vals. Je hebt er ${Math.ceil(this.words.length * PASS_SHARE)} nodig.`;
    this.root.dataset.result = hasPassed ? 'won' : 'lost';
    setTimeout(() => { if (this.isOpen) this.#close(hasPassed ? this.onWin : this.onFail); }, END_DELAY_MS);
  }

  #close(callback) {
    this.isOpen = false;
    this.root.hidden = true;
    delete this.root.dataset.result;
    callback();
  }

  #songTime() {
    return (performance.now() - this.startedAt) / 1000;
  }

  // ---------- the screen ----------

  /** Draws the line being sung, marking each word as lit, sung or missed, with the next line small below it. */
  #showLine(lineIndex, now) {
    if (lineIndex !== this.shownLine) {
      this.shownLine = lineIndex;
      const words = this.words.filter((word) => word.lineIndex === lineIndex);
      this.lineBox.replaceChildren(...words.map((word) => {
        const span = document.createElement('span');
        span.textContent = word.text;
        word.element = span;
        return span;
      }));
      this.nextBox.textContent = SONG[lineIndex + 1]?.map(([text]) => text).join(' ') ?? '';
    }
    for (const word of this.words) {
      if (word.lineIndex !== lineIndex) continue;
      const isLit = word.state === 'waiting' && now >= word.from && now < word.until;
      word.element.dataset.state = isLit ? 'lit' : word.state;
    }
  }

  // ---------- sound ----------

  #startAudio() {
    try {
      this.audio ??= new AudioContext();
      this.audio.resume();
    } catch {
      this.audio = null; // no sound available: the song still works on sight
    }
  }

  #playTone(hertz, volume, shape) {
    if (!this.audio || this.isMuted) return;
    const start = this.audio.currentTime;
    const oscillator = this.audio.createOscillator();
    const gain = this.audio.createGain();
    oscillator.type = shape;
    oscillator.frequency.value = hertz;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + SOUND.noteSeconds);
    oscillator.connect(gain).connect(this.audio.destination);
    oscillator.start(start);
    oscillator.stop(start + SOUND.noteSeconds);
  }
}
