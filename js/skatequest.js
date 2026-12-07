// Opdracht 3: pump the mini ramp by pressing up while climbing a wall and down while dropping back in.

const TIMING = { offsetFromPeak: 0.5, tolerance: 0.34, leadIn: 1.0 };
const GOAL = { hits: 14, misses: 5 };
const PRACTICE_SECONDS = 10;
const KEYS = { ArrowUp: '↑', ArrowDown: '↓' };

export class SkateChallenge {
  constructor(root, { onWin, onFail, onHit }) {
    this.root = root;
    this.onWin = onWin;
    this.onFail = onFail;
    this.onHit = onHit;
    this.arrow = root.querySelector('#skate-arrow');
    this.marker = root.querySelector('#skate-marker');
    this.zone = root.querySelector('#skate-zone');
    this.score = root.querySelector('#skate-score');
    this.isActive = false;
    this.phase = 0;
    // The track shows the lead-in plus the late half of the window; the zone marks the full window
    this.trackSpan = TIMING.leadIn + TIMING.tolerance;
    this.zone.style.left = `${((TIMING.leadIn - TIMING.tolerance) / this.trackSpan) * 100}%`;
    root.querySelector('#skate-skip-good').addEventListener('click', () => this.skipToEnding(true));
    root.querySelector('#skate-skip-bad').addEventListener('click', () => this.skipToEnding(false));
    for (const code of Object.keys(KEYS)) {
      root.querySelector(`[data-code="${code}"]`).addEventListener('click', () => this.press(code));
    }
  }

  start() {
    this.isActive = true;
    this.eventIndex = 0;
    this.hits = 0;
    this.misses = 0;
    this.phase = 0;
    this.startedAt = performance.now();
    this.root.hidden = false;
    this.#show();
  }

  /** Dev shortcut: end the run right away with the good or the bad ending. */
  skipToEnding(isGoodEnding) {
    if (this.isActive) this.#finish(isGoodEnding ? this.onWin : this.onFail);
  }

  cancel() {
    this.isActive = false;
    this.root.hidden = true;
  }

  /** `phase` is the swing angle of the skater: each wall is reached at a quarter turn plus a half turn per swing. */
  update(phase) {
    if (!this.isActive) return;
    this.phase = phase;
    if (this.#practiceSecondsLeft > 0) this.#show();
    const event = this.#currentEvent();
    if (phase > event.phase + TIMING.tolerance) {
      this.#miss();
      return;
    }
    const travelled = phase - (event.phase - TIMING.leadIn);
    this.marker.style.left = `${Math.max(0, Math.min(1, travelled / this.trackSpan)) * 100}%`;
  }

  press(code) {
    if (!this.isActive || !(code in KEYS)) return;
    const event = this.#currentEvent();
    const isOnTime = Math.abs(this.phase - event.phase) <= TIMING.tolerance;
    if (!isOnTime || code !== event.code) {
      this.#miss(isOnTime);
      return;
    }
    this.hits++;
    this.eventIndex++;
    this.onHit();
    this.#flash('good');
    if (this.hits >= GOAL.hits) this.#finish(this.onWin);
    else this.#show();
  }

  /** Up comes just before the top of a wall, down just after it. */
  #currentEvent() {
    const swing = Math.floor(this.eventIndex / 2);
    const isClimb = this.eventIndex % 2 === 0;
    const peak = Math.PI / 2 + swing * Math.PI;
    return {
      phase: peak + (isClimb ? -TIMING.offsetFromPeak : TIMING.offsetFromPeak),
      code: isClimb ? 'ArrowUp' : 'ArrowDown',
    };
  }

  /** Mistakes in the practice seconds at the start are shown but not counted. */
  get #practiceSecondsLeft() {
    return Math.max(0, Math.ceil(PRACTICE_SECONDS - (performance.now() - this.startedAt) / 1000));
  }

  #miss(skipEvent = true) {
    if (this.#practiceSecondsLeft === 0) this.misses++;
    if (skipEvent) this.eventIndex++;
    this.#flash('bad');
    if (this.misses >= GOAL.misses) this.#finish(this.onFail);
    else this.#show();
  }

  #finish(callback) {
    this.cancel();
    callback();
  }

  #flash(tone) {
    this.root.dataset.tone = tone;
    setTimeout(() => { delete this.root.dataset.tone; }, 200);
  }

  #show() {
    this.arrow.textContent = KEYS[this.#currentEvent().code];
    const practice = this.#practiceSecondsLeft;
    const missText = practice > 0 ? `oefenen, fouten tellen nog ${practice} s niet` : `missers ${this.misses} van ${GOAL.misses}`;
    this.score.textContent = `Raak ${this.hits} van ${GOAL.hits} · ${missText}`;
  }
}
