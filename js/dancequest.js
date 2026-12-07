// Opdracht 5: dance along with Guus by hitting the arrow that is shown, each one a different arm move.

const GOAL = { hits: 12, misses: 3 };
const TIME = { startMs: 1700, fasterPerHitMs: 60, fastestMs: 950 };
const ARROWS = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };

export class DanceChallenge {
  constructor(root, { onPose, onWin, onFail }) {
    this.root = root;
    this.onPose = onPose;
    this.onWin = onWin;
    this.onFail = onFail;
    this.arrow = root.querySelector('#dance-arrow');
    this.timerFill = root.querySelector('#dance-timer-fill');
    this.score = root.querySelector('#dance-score');
    this.isActive = false;
    for (const code of Object.keys(ARROWS)) {
      root.querySelector(`[data-code="${code}"]`).addEventListener('click', () => this.press(code));
    }
    root.querySelector('#dance-skip-good').addEventListener('click', () => this.skipToEnding(true));
    root.querySelector('#dance-skip-bad').addEventListener('click', () => this.skipToEnding(false));
  }

  start() {
    this.isActive = true;
    this.hits = 0;
    this.misses = 0;
    this.root.hidden = false;
    this.#nextArrow();
  }

  cancel() {
    this.isActive = false;
    this.root.hidden = true;
  }

  /** Dev shortcut: end the dance right away with the good or the bad ending. */
  skipToEnding(isGoodEnding) {
    if (this.isActive) this.#finish(isGoodEnding ? this.onWin : this.onFail);
  }

  /**
   * Call every frame with the game's frame time: runs the countdown for the current arrow.
   * Counting frame time instead of the wall clock keeps a stuttering device from losing arrows it never showed.
   */
  update(deltaSeconds) {
    if (!this.isActive) return;
    this.leftMs -= deltaSeconds * 1000;
    this.timerFill.style.width = `${Math.max(0, this.leftMs / this.limitMs) * 100}%`;
    if (this.leftMs <= 0) this.#miss();
  }

  press(code) {
    if (!this.isActive || !(code in ARROWS)) return;
    this.onPose(code);
    if (code !== this.wanted) {
      this.#miss();
      return;
    }
    this.hits++;
    this.#flash('good');
    if (this.hits >= GOAL.hits) this.#finish(this.onWin);
    else this.#nextArrow();
  }

  #miss() {
    this.misses++;
    this.#flash('bad');
    if (this.misses >= GOAL.misses) this.#finish(this.onFail);
    else this.#nextArrow();
  }

  #nextArrow() {
    const codes = Object.keys(ARROWS).filter((code) => code !== this.wanted);
    this.wanted = codes[Math.floor(Math.random() * codes.length)];
    this.limitMs = Math.max(TIME.fastestMs, TIME.startMs - this.hits * TIME.fasterPerHitMs);
    this.leftMs = this.limitMs;
    this.arrow.textContent = ARROWS[this.wanted];
    this.arrow.dataset.code = this.wanted;
    this.score.textContent = `Raak ${this.hits} van ${GOAL.hits} · missers ${this.misses} van ${GOAL.misses}`;
  }

  #finish(callback) {
    this.cancel();
    callback();
  }

  #flash(tone) {
    this.root.dataset.tone = tone;
    setTimeout(() => { delete this.root.dataset.tone; }, 200);
  }
}
