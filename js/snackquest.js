// Opdracht 6: put every snack on the serving board in the kitchen. Things that are not food have to stay off it.

const SNACKS = [
  { icon: '🧀', name: 'Kaasblokjes' },
  { icon: '🥓', name: 'Ham' },
  { icon: '🫒', name: 'Olijven' },
  { icon: '🍇', name: 'Druiven' },
  { icon: '🥖', name: 'Stokbrood' },
  { icon: '🥜', name: 'Nootjes' },
  { icon: '🥒', name: 'Augurken' },
  { icon: '🍅', name: 'Tomaatjes' },
  { icon: '🥨', name: 'Zoute krakelingen' },
  { icon: '🧆', name: 'Bitterballen' },
];
const NOT_FOOD = [
  { icon: '🧦', name: 'Sok van Menno', rejection: 'Een sok van Menno op de borrelplank? Nee.' },
  { icon: '🧼', name: 'Stuk zeep', rejection: 'Zeep is geen kaas. Leg maar terug.' },
  { icon: '🥫', name: 'Kattenvoer', rejection: 'Dat is het blikje van Sukkeltje. Afblijven.' },
];
// Where a snack lands when it is picked by click or keyboard instead of dragged (percent of the board)
const SLOTS = [[18, 30], [34, 24], [50, 30], [66, 24], [82, 30], [18, 68], [34, 74], [50, 68], [66, 74], [82, 68]];
const DRAG_START_PIXELS = 6;
const FINISH_DELAY_MS = 1400;
const REJECT_MS = 450;

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export class SnackBoardQuest {
  constructor(root, { onComplete, onClose }) {
    this.root = root;
    this.onComplete = onComplete;
    this.onClose = onClose;
    this.board = root.querySelector('#snack-board');
    this.tray = root.querySelector('#snack-tray');
    this.status = root.querySelector('#snack-status');
    this.placed = 0;
    this.isDone = false;
    this.drag = null;
    for (const item of shuffled([...SNACKS.map((snack) => ({ ...snack, isSnack: true })), ...NOT_FOOD])) {
      this.tray.append(this.#itemButton(item));
    }
    root.querySelector('#snack-close').addEventListener('click', () => this.close());
    root.querySelector('#snack-skip').addEventListener('click', () => this.#finish(0));
    this.#showProgress();
  }

  open() {
    this.root.hidden = false;
    this.root.querySelector('#snack-close').focus();
  }

  close() {
    this.root.hidden = true;
    this.onClose();
  }

  #itemButton(item) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'snack';
    const icon = document.createElement('span');
    icon.className = 'snack-icon';
    icon.textContent = item.icon;
    icon.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.className = 'snack-name';
    name.textContent = item.name;
    button.append(icon, name);
    button.addEventListener('pointerdown', (event) => this.#startDrag(event, button));
    button.addEventListener('pointermove', (event) => this.#moveDrag(event));
    button.addEventListener('pointerup', (event) => this.#endDrag(event, item));
    button.addEventListener('pointercancel', () => this.#dropBack());
    // Keyboard and screen readers: Enter or Space puts the item straight on the board
    button.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      this.#place(button, item, SLOTS[this.placed % SLOTS.length]);
    });
    return button;
  }

  // ---------- dragging ----------

  #startDrag(event, button) {
    if (this.isDone || button.classList.contains('placed')) return;
    button.setPointerCapture(event.pointerId);
    this.drag = { button, startX: event.clientX, startY: event.clientY, hasMoved: false };
  }

  #moveDrag(event) {
    const drag = this.drag;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.hasMoved && Math.hypot(dx, dy) < DRAG_START_PIXELS) return;
    drag.hasMoved = true;
    drag.button.classList.add('dragging');
    drag.button.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
  }

  #endDrag(event, item) {
    const drag = this.drag;
    if (!drag) return;
    this.#dropBack();
    const area = this.board.getBoundingClientRect();
    if (!drag.hasMoved) {
      this.#place(drag.button, item, SLOTS[this.placed % SLOTS.length]);
      return;
    }
    const isOnBoard = event.clientX > area.left && event.clientX < area.right && event.clientY > area.top && event.clientY < area.bottom;
    if (!isOnBoard) return;
    const spot = [((event.clientX - area.left) / area.width) * 100, ((event.clientY - area.top) / area.height) * 100];
    this.#place(drag.button, item, spot.map((percent) => Math.min(92, Math.max(8, percent))));
  }

  #dropBack() {
    if (!this.drag) return;
    this.drag.button.classList.remove('dragging');
    this.drag.button.style.transform = '';
    this.drag = null;
  }

  // ---------- the board ----------

  #place(button, item, [left, top]) {
    if (this.isDone || button.classList.contains('placed')) return;
    if (!item.isSnack) {
      this.#reject(button, item);
      return;
    }
    button.classList.add('placed');
    button.disabled = true;
    button.style.left = `${left}%`;
    button.style.top = `${top}%`;
    this.board.append(button);
    this.placed++;
    this.#showProgress();
    if (this.placed === SNACKS.length) this.#finish(FINISH_DELAY_MS);
  }

  #reject(button, item) {
    this.status.textContent = item.rejection;
    this.status.dataset.tone = 'bad';
    button.classList.add('rejected');
    setTimeout(() => button.classList.remove('rejected'), REJECT_MS);
  }

  #showProgress() {
    delete this.status.dataset.tone;
    this.status.textContent = this.placed === SNACKS.length
      ? 'De borrelplank is klaar!'
      : `${this.placed} van ${SNACKS.length} hapjes liggen op de plank`;
  }

  /** Shows the full board for a moment, then closes and reports the quest as done. */
  #finish(delayMs) {
    if (this.isDone) return;
    this.isDone = true;
    this.status.textContent = 'De borrelplank is klaar!';
    setTimeout(() => {
      this.close();
      this.onComplete();
    }, delayMs);
  }
}
