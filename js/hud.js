const TOAST_MILLISECONDS = 2600;
const WARNING_MILLISECONDS = 2800;

/** Thin wrapper around the overlay elements in index.html. */
const byIdIn = (root, id) => root.querySelector(`#${id}`);

export class Hud {
  #toastTimer = null;
  #warningTimer = null;

  constructor(documentRoot) {
    const byId = (id) => documentRoot.getElementById(id);
    this.prompt = byId('prompt');
    this.promptText = byId('prompt-text');
    this.toastBox = byId('toast');
    this.warningBox = byId('warning');
    this.stats = { darts: byId('stat-darts'), pool: byId('stat-pool'), drinks: byId('stat-drinks') };
    this.actionButton = byId('action-button');
    this.startScreen = byId('start-screen');
    this.questStatus = Object.fromEntries(['pool', 'drink', 'skate', 'dj', 'dance', 'snacks', 'heater', 'darts', 'karaoke'].map((quest) => [quest, byId(`quest-status-${quest}`)]));
    this.questsDone = byId('quests-done');
    this.#showNextQuest();
    this.injury = byId('injury');
    this.tipsy = byId('tipsy');
    this.goat = byId('goat-alarm');
    this.confetti = byId('confetti-rain');
    this.flashBox = byId('flash');
    this.credits = byId('credits');
    this.chase = byId('chase-hud');
    this.chaseHearts = byId('chase-hearts');
    this.chaseSeconds = byId('chase-seconds');
    this.thought = byId('thought');
    this.blackout = byId('blackout');
  }

  showPrompt(text) {
    this.prompt.hidden = text === null;
    this.actionButton.disabled = text === null;
    if (text !== null) this.promptText.textContent = text;
  }

  toast(text) {
    this.toastBox.textContent = text;
    this.toastBox.classList.add('visible');
    clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => this.toastBox.classList.remove('visible'), TOAST_MILLISECONDS);
  }

  /** Banner across the screen. tone 'good' turns it green, 'note' makes it a smaller white notice. */
  warn(text, tone = 'bad') {
    this.warningBox.textContent = text;
    this.warningBox.dataset.tone = tone;
    this.onWarn?.(tone);
    this.warningBox.classList.add('visible');
    clearTimeout(this.#warningTimer);
    this.#warningTimer = setTimeout(() => this.warningBox.classList.remove('visible'), WARNING_MILLISECONDS);
  }

  /** Shows the broken-wrist countdown, or hides it when `secondsLeft` is null. */
  showInjury(secondsLeft) {
    this.injury.hidden = secondsLeft === null;
    if (secondsLeft !== null) this.injury.textContent = `Gebroken pols: nog ${secondsLeft} s`;
  }

  /** Shows how long there is left to chase the goat out, or hides it when `secondsLeft` is null. */
  showGoat(secondsLeft) {
    this.goat.hidden = secondsLeft === null;
    if (secondsLeft !== null) this.goat.textContent = `Geit in huis! Nog ${secondsLeft} s`;
  }

  /** Paper confetti raining over the whole screen until stopConfetti. */
  startConfetti(pieces) {
    const colors = ['#ff5a3c', '#ffd23a', '#39ff6a', '#2f9bff', '#ff3fa4', '#f3efe6'];
    this.confetti.replaceChildren(...Array.from({ length: pieces }, (_, i) => {
      const piece = document.createElement('i');
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = `${-Math.random() * 4}s`;
      piece.style.animationDuration = `${3 + Math.random() * 2.5}s`;
      return piece;
    }));
  }

  stopConfetti() {
    this.confetti.replaceChildren();
  }

  /** The white flash of a camera. */
  flash() {
    this.flashBox.classList.remove('going');
    void this.flashBox.offsetWidth; // restart the animation
    this.flashBox.classList.add('going');
  }

  showCredits({ onContinue, onRestart }) {
    this.credits.hidden = false;
    const close = (action) => () => {
      this.credits.hidden = true;
      action();
    };
    byIdIn(this.credits, 'credits-continue').onclick = close(onContinue);
    byIdIn(this.credits, 'credits-restart').onclick = close(onRestart);
    byIdIn(this.credits, 'credits-continue').focus();
  }

  /** Shows the tipsy countdown, or hides it when `secondsLeft` is null. */
  showTipsy(secondsLeft) {
    this.tipsy.hidden = secondsLeft === null;
    if (secondsLeft !== null) this.tipsy.textContent = `Aangeschoten: nog ${secondsLeft} s`;
  }

  setStat(name, value) {
    this.stats[name].textContent = value;
  }

  /** Shows hearts and seconds left while Guus is chasing you, or hides them when `heartsLeft` is null. */
  showChase(heartsLeft, heartsTotal, secondsLeft) {
    this.chase.hidden = heartsLeft === null;
    if (heartsLeft === null) return;
    this.chaseHearts.textContent = '♥'.repeat(heartsLeft) + '♡'.repeat(heartsTotal - heartsLeft);
    this.chaseSeconds.textContent = `${secondsLeft} s`;
  }

  /** Thought bubble above the player. */
  showThought(text) {
    this.thought.textContent = text;
    this.thought.hidden = false;
  }

  /** `screenX`/`screenY` are where the player's head is on screen. */
  placeThought(screenX, screenY) {
    this.thought.style.left = `${screenX}px`;
    this.thought.style.top = `${screenY}px`;
  }

  hideThought() { this.thought.hidden = true; }

  /** Fades the whole screen to black, or back in from black. */
  setBlackout(isDark) { this.blackout.classList.toggle('dark', isDark); }

  /** `quest` is 'pool', 'drink', 'skate', 'dj' or 'dance'. */
  setQuestStatus(quest, text, isDone) {
    this.questStatus[quest].textContent = text;
    this.questStatus[quest].classList.toggle('done', isDone);
    this.#showNextQuest();
  }

  /** The scoreboard lists one quest at a time: the first one, in order, that is not finished yet. */
  #showNextQuest() {
    const statuses = Object.values(this.questStatus);
    const next = statuses.find((status) => !status.classList.contains('done'));
    for (const status of statuses) status.parentElement.hidden = status !== next;
    this.questsDone.hidden = next !== undefined;
  }

  showStartScreen() {
    this.startScreen.hidden = false;
  }

  hideStartScreen() {
    this.startScreen.hidden = true;
  }
}
