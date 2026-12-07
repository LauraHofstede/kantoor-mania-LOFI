// Sound effects, all synthesised: there are no audio files. Every method is safe to call when sound is unavailable or muted.

const VOLUME = 0.5;

export class Sfx {
  #context = null;
  #master = null;
  isMuted = false;

  /** Browsers only allow sound after a click or key press, so call this from one. */
  unlock() {
    if (this.#context) return;
    try {
      this.#context = new AudioContext();
      this.#master = this.#context.createGain();
      this.#master.gain.value = VOLUME;
      this.#master.connect(this.#context.destination);
    } catch {
      this.#context = null;
    }
  }

  setMuted(isMuted) {
    this.isMuted = isMuted;
    if (this.#master) this.#master.gain.value = isMuted ? 0 : VOLUME;
  }

  step() { this.#noise({ seconds: 0.05, volume: 0.1, lowpass: 500 }); }

  click() { this.#tone({ hertz: 900, toHertz: 500, seconds: 0.05, volume: 0.25, shape: 'triangle' }); }

  /** Two pool balls, or a ball dropping into a pocket. */
  clack() { this.#noise({ seconds: 0.04, volume: 0.5, lowpass: 2600 }); }

  thud() { this.#tone({ hertz: 150, toHertz: 50, seconds: 0.22, volume: 0.7 }); }

  success() {
    [523, 659, 784, 1047].forEach((hertz, i) => this.#tone({ hertz, seconds: 0.22, volume: 0.3, shape: 'triangle', delay: i * 0.1 }));
  }

  fail() {
    [330, 262, 196].forEach((hertz, i) => this.#tone({ hertz, seconds: 0.28, volume: 0.28, shape: 'sawtooth', delay: i * 0.16 }));
  }

  notice() { this.#tone({ hertz: 660, toHertz: 880, seconds: 0.18, volume: 0.25, shape: 'triangle' }); }

  /** A goat: a nasal note that wobbles in pitch. */
  bleat() {
    for (let i = 0; i < 6; i++) {
      this.#tone({ hertz: i % 2 ? 420 : 470, seconds: 0.09, volume: 0.22, shape: 'sawtooth', delay: i * 0.08 });
    }
  }

  /** A cat: a low, fast flutter. */
  purr() {
    for (let i = 0; i < 28; i++) this.#tone({ hertz: 55 + (i % 2) * 8, seconds: 0.04, volume: 0.5, delay: i * 0.055 });
  }

  shutter() {
    this.#noise({ seconds: 0.06, volume: 0.6, lowpass: 5000 });
    this.#noise({ seconds: 0.08, volume: 0.5, lowpass: 3000, delay: 0.12 });
  }

  /** The title tune: one cheerful phrase. */
  titleTune() {
    const notes = [392, 494, 587, 784, 587, 659, 784, 988, 784];
    notes.forEach((hertz, i) => this.#tone({ hertz, seconds: 0.26, volume: 0.22, shape: 'square', delay: i * 0.17 }));
    [196, 196, 262, 196].forEach((hertz, i) => this.#tone({ hertz, seconds: 0.36, volume: 0.25, shape: 'triangle', delay: i * 0.38 }));
  }

  /** The closing chord of the end scene. */
  fanfare() {
    [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42], [784, 0.7], [1047, 0.84], [1319, 0.98]].forEach(([hertz, delay]) => {
      this.#tone({ hertz, seconds: 0.5, volume: 0.25, shape: 'square', delay });
    });
  }

  #tone({ hertz, toHertz = hertz, seconds, volume, shape = 'sine', delay = 0 }) {
    if (!this.#context || this.isMuted) return;
    const start = this.#context.currentTime + delay;
    const oscillator = this.#context.createOscillator();
    const gain = this.#context.createGain();
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(hertz, start);
    oscillator.frequency.exponentialRampToValueAtTime(toHertz, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain).connect(this.#master);
    oscillator.start(start);
    oscillator.stop(start + seconds);
  }

  #noise({ seconds, volume, lowpass, delay = 0 }) {
    if (!this.#context || this.isMuted) return;
    const context = this.#context;
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * seconds), context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.#master);
    source.start(context.currentTime + delay);
  }
}
