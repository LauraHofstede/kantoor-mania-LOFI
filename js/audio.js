const LOOKAHEAD_SECONDS = 0.2;
const STEPS_PER_BEAT = 4;
const BASS_LINE = [55, 0, 55, 0, 0, 65.4, 0, 55, 0, 0, 73.4, 0, 55, 0, 49, 0];
const LEAD_LINE = [0, 0, 440, 0, 523.3, 0, 0, 392, 0, 0, 440, 0, 0, 587.3, 0, 523.3];

/** Small synthesised house loop with separate layers that the DJ console mixes. Fails silently where audio is not allowed. */
const MASTER_VOLUME = 0.22;

export class PartyAudio {
  #context = null;
  #master = null;
  #timer = null;
  #nextTime = 0;
  #step = 0;

  levels = { kick: 1, bass: 0.6, hat: 0.5, lead: 0 };
  tempo = 124;
  isMuted = false;

  get isPlaying() { return this.#timer !== null; }

  start() {
    if (this.isPlaying) return;
    try {
      this.#context ??= new AudioContext();
      this.#context.resume();
      this.#master = this.#context.createGain();
      this.#master.gain.value = this.isMuted ? 0 : MASTER_VOLUME;
      this.#master.connect(this.#context.destination);
      this.#nextTime = this.#context.currentTime + 0.05;
      this.#step = 0;
      this.#timer = setInterval(() => this.#schedule(), 60);
    } catch {
      this.#context = null;
    }
  }

  stop() {
    clearInterval(this.#timer);
    this.#timer = null;
    this.#master?.disconnect();
    this.#master = null;
  }

  setMuted(isMuted) {
    this.isMuted = isMuted;
    if (this.#master) this.#master.gain.value = isMuted ? 0 : MASTER_VOLUME;
  }

  setLevel(layer, level) { this.levels[layer] = level; }

  setTempo(beatsPerMinute) { this.tempo = beatsPerMinute; }

  #schedule() {
    while (this.#nextTime < this.#context.currentTime + LOOKAHEAD_SECONDS) {
      const step = this.#step % 16;
      if (step % 4 === 0) this.#kick(this.#nextTime);
      if (step % 4 === 2) this.#hat(this.#nextTime);
      if (BASS_LINE[step]) this.#note('sawtooth', this.#nextTime, BASS_LINE[step], 0.18, 0.3 * this.levels.bass);
      if (LEAD_LINE[step]) this.#note('square', this.#nextTime, LEAD_LINE[step], 0.14, 0.1 * this.levels.lead);
      this.#nextTime += 60 / this.tempo / STEPS_PER_BEAT;
      this.#step++;
    }
  }

  #voice(type, time, length, peak) {
    if (peak < 0.002) return null;
    const oscillator = this.#context.createOscillator();
    const gain = this.#context.createGain();
    oscillator.type = type;
    gain.gain.setValueAtTime(peak, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + length);
    oscillator.connect(gain).connect(this.#master);
    oscillator.start(time);
    oscillator.stop(time + length);
    return oscillator;
  }

  #kick(time) {
    const oscillator = this.#voice('sine', time, 0.25, this.levels.kick);
    if (!oscillator) return;
    oscillator.frequency.setValueAtTime(150, time);
    oscillator.frequency.exponentialRampToValueAtTime(45, time + 0.12);
  }

  #hat(time) {
    this.#voice('square', time, 0.04, 0.12 * this.levels.hat)?.frequency.setValueAtTime(7200, time);
  }

  #note(type, time, frequency, length, peak) {
    this.#voice(type, time, length, peak)?.frequency.setValueAtTime(frequency, time);
  }
}
