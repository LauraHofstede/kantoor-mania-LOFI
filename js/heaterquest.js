// Opdracht 7: the thermostat puzzle. Turn the heating down step by step, from the hottest setting to off, within ten seconds.

const SECONDS = 10;
const SETTINGS = ['30°', '27°', '24°', '21°', '18°', '15°', '12°', 'UIT'];
const WRONG_FLASH_MS = 350;

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export class HeaterPuzzle {
  /** `onWin` and `onFail` end the puzzle; `onClose` is called when the player walks away from it. */
  constructor(root, { onWin, onFail, onClose }) {
    this.root = root;
    this.onWin = onWin;
    this.onFail = onFail;
    this.onClose = onClose;
    this.grid = root.querySelector('#heater-grid');
    this.display = root.querySelector('#heater-display');
    this.timerFill = root.querySelector('#heater-timer-fill');
    this.seconds = root.querySelector('#heater-seconds');
    this.isActive = false;
    root.querySelector('#heater-close').addEventListener('click', () => this.#end(this.onClose));
    root.querySelector('#heater-skip-good').addEventListener('click', () => this.#end(this.onWin));
    root.querySelector('#heater-skip-bad').addEventListener('click', () => this.#end(this.onFail));
  }

  /** Opens with freshly shuffled buttons and starts the clock. */
  open() {
    this.isActive = true;
    this.step = 0;
    this.deadline = performance.now() + SECONDS * 1000;
    this.grid.replaceChildren(...shuffled(SETTINGS).map((setting) => this.#settingButton(setting)));
    this.#showStep();
    this.root.hidden = false;
    this.grid.querySelector('button').focus();
    requestAnimationFrame(() => this.#tick());
  }

  #settingButton(setting) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'heater-setting';
    button.textContent = setting;
    button.addEventListener('click', () => this.#press(button, setting));
    return button;
  }

  #press(button, setting) {
    if (!this.isActive) return;
    if (setting !== SETTINGS[this.step]) {
      this.#startOver(button);
      return;
    }
    button.disabled = true;
    this.step++;
    this.#showStep();
    if (this.step === SETTINGS.length) this.#end(this.onWin);
  }

  /** A wrong button turns the heating right back up: every setting has to be pressed again. */
  #startOver(wrongButton) {
    this.step = 0;
    for (const button of this.grid.children) button.disabled = false;
    wrongButton.classList.add('wrong');
    setTimeout(() => wrongButton.classList.remove('wrong'), WRONG_FLASH_MS);
    this.#showStep();
  }

  #showStep() {
    const current = this.step === 0 ? 'MAX' : SETTINGS[this.step - 1];
    this.display.textContent = current;
    this.display.dataset.heat = String(SETTINGS.length - this.step);
  }

  #tick() {
    if (!this.isActive) return;
    const left = this.deadline - performance.now();
    this.timerFill.style.width = `${Math.max(0, left / (SECONDS * 1000)) * 100}%`;
    this.seconds.textContent = `${Math.max(0, Math.ceil(left / 1000))} s`;
    if (left <= 0) this.#end(this.onFail);
    else requestAnimationFrame(() => this.#tick());
  }

  #end(callback) {
    if (!this.isActive) return;
    this.isActive = false;
    this.root.hidden = true;
    callback();
  }
}
