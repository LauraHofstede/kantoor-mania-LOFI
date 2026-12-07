// Opdracht 8: a leg of 101 against Guus. The sight wobbles around where you aim; throw when it passes over what you want.
// Board distances are in units of the board radius (centre to the outside of the double ring), y pointing down.

const SECTORS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]; // clockwise from the top
const RINGS = { bullseye: 0.037, bull: 0.094, tripleInner: 0.582, tripleOuter: 0.629, doubleInner: 0.953, edge: 1 };
const RULES = { startScore: 101, dartsPerTurn: 3 };
const SIGHT = { wobble: 0.17, tipsyFactor: 2.1, speedX: 2.3, speedY: 3.1, handShake: 0.012 };
const GUUS = { spread: 0.34, throwEveryMs: 850, startDelayMs: 900 };
const VIEW = { boardShare: 0.4, numberRadius: 1.13, dartRadius: 0.035 };
const END_DELAY_MS = 1800;
const COLORS = { black: '#1b1c1f', cream: '#ecdfc4', red: '#d2362f', green: '#2f8a4b', wire: '#b9b3a6', you: '#ffd23a', guus: '#7fd0ff' };
const TURN = Math.PI * 2;
const SLICE = TURN / SECTORS.length;

/** What a dart at (x, y) scores: { points, label }. */
export function scoreAt(x, y) {
  const distance = Math.hypot(x, y);
  if (distance > RINGS.edge) return { points: 0, label: 'Naast het bord' };
  if (distance <= RINGS.bullseye) return { points: 50, label: 'Bullseye' };
  if (distance <= RINGS.bull) return { points: 25, label: 'Bull' };
  const clockwise = (Math.atan2(x, -y) + TURN) % TURN;
  const sector = SECTORS[Math.floor((clockwise + SLICE / 2) / SLICE) % SECTORS.length];
  if (distance >= RINGS.doubleInner) return { points: sector * 2, label: `Dubbel ${sector}` };
  if (distance >= RINGS.tripleInner && distance <= RINGS.tripleOuter) return { points: sector * 3, label: `Triple ${sector}` };
  return { points: sector, label: `${sector}` };
}

/** Centre of a field: the single (ring 1), double (2) or triple (3) of a sector. */
function fieldCentre(sector, ring) {
  const angle = SECTORS.indexOf(sector) * SLICE;
  const distance = ring === 3 ? (RINGS.tripleInner + RINGS.tripleOuter) / 2 : ring === 2 ? (RINGS.doubleInner + RINGS.edge) / 2 : 0.78;
  return { x: Math.sin(angle) * distance, y: -Math.cos(angle) * distance };
}

/** Where Guus aims with `left` points to go: big scores first, then whatever finishes or sets up a finish. */
function guusTarget(left) {
  if (left > 60) return fieldCentre(20, 3);
  if (left === 50) return { x: 0, y: 0 };
  if (left <= 20) return fieldCentre(left, 1);
  if (left <= 40) return left % 2 === 0 ? fieldCentre(left / 2, 2) : fieldCentre(left - 20, 1);
  return fieldCentre(20, 1);
}

function bellCurve() {
  return (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 1.15;
}

export class DartsGame {
  constructor(root, { onWin, onLose, onClose }) {
    this.root = root;
    this.onWin = onWin;
    this.onLose = onLose;
    this.onClose = onClose;
    this.canvas = root.querySelector('#darts-board');
    this.ctx = this.canvas.getContext('2d');
    this.status = root.querySelector('#darts-status');
    this.scoreLabels = { you: root.querySelector('#darts-you'), guus: root.querySelector('#darts-guus') };
    this.dartsLeftLabel = root.querySelector('#darts-left');
    this.throwButton = root.querySelector('#darts-throw');
    this.isOpen = false;
    this.timers = [];

    this.canvas.addEventListener('pointermove', (event) => this.#aimAt(event));
    this.canvas.addEventListener('pointerdown', (event) => this.#aimAt(event));
    this.canvas.addEventListener('click', () => this.#throwOwnDart());
    this.throwButton.addEventListener('click', () => this.#throwOwnDart());
    addEventListener('keydown', (event) => { if (this.isOpen && event.code === 'KeyE') this.#throwOwnDart(); });
    root.querySelector('#darts-close').addEventListener('click', () => this.#close(this.onClose));
    root.querySelector('#darts-skip-good').addEventListener('click', () => this.#finish('you'));
    root.querySelector('#darts-skip-bad').addEventListener('click', () => this.#finish('guus'));
  }

  /** Starts a fresh leg. `isTipsy` makes the sight swing much wider. */
  open(isTipsy) {
    this.isOpen = true;
    this.isOver = false;
    this.wobble = SIGHT.wobble * (isTipsy ? SIGHT.tipsyFactor : 1);
    this.scores = { you: RULES.startScore, guus: RULES.startScore };
    this.aim = fieldCentre(20, 3);
    this.sight = { ...this.aim };
    this.darts = [];
    this.root.hidden = false;
    this.#startTurn('you');
    this.#resize();
    this.throwButton.focus();
    requestAnimationFrame((ms) => this.#frame(ms / 1000));
  }

  // ---------- turns ----------

  #startTurn(thrower) {
    this.thrower = thrower;
    this.dartsLeft = RULES.dartsPerTurn;
    this.turnStartScore = this.scores[thrower];
    this.darts = [];
    this.throwButton.disabled = thrower !== 'you';
    this.#showScores();
    if (thrower === 'you') {
      this.status.textContent = 'Jij bent aan de beurt. Mik en gooi.';
      return;
    }
    this.status.textContent = 'Guus gooit…';
    this.#later(GUUS.startDelayMs, () => this.#throwGuusDart());
  }

  #throwOwnDart() {
    if (!this.isOpen || this.isOver || this.thrower !== 'you' || this.dartsLeft === 0) return;
    this.#land(this.sight.x + bellCurve() * SIGHT.handShake, this.sight.y + bellCurve() * SIGHT.handShake);
  }

  #throwGuusDart() {
    const target = guusTarget(this.scores.guus);
    this.#land(target.x + bellCurve() * GUUS.spread, target.y + bellCurve() * GUUS.spread);
    if (!this.isOver && this.thrower === 'guus') this.#later(GUUS.throwEveryMs, () => this.#throwGuusDart());
  }

  /** A dart sticks at (x, y): score it, then finish the leg, go bust, or carry on with the turn. */
  #land(x, y) {
    const thrower = this.thrower;
    const name = thrower === 'you' ? 'Jij' : 'Guus';
    const { points, label } = scoreAt(x, y);
    this.darts.push({ x, y, thrower });
    this.dartsLeft--;
    const left = this.scores[thrower] - points;
    if (left === 0) {
      this.scores[thrower] = 0;
      this.#finish(thrower);
      return;
    }
    if (left < 0) {
      this.scores[thrower] = this.turnStartScore;
      this.status.textContent = `${name}: ${label}. Te veel gegooid, de beurt telt niet.`;
      this.#endTurn();
      return;
    }
    this.scores[thrower] = left;
    this.status.textContent = `${name}: ${label}${points > 0 ? ` (${points})` : ''}. Nog ${left}.`;
    this.#showScores();
    if (this.dartsLeft === 0) this.#endTurn();
  }

  #endTurn() {
    const next = this.thrower === 'you' ? 'guus' : 'you';
    this.thrower = null; // nobody throws while the darts are being looked at
    this.throwButton.disabled = true;
    this.#showScores();
    this.#later(GUUS.startDelayMs, () => this.#startTurn(next));
  }

  #finish(winner) {
    if (this.isOver) return;
    this.isOver = true;
    this.throwButton.disabled = true;
    this.#showScores();
    this.status.textContent = winner === 'you' ? 'Precies nul. Jij wint!' : 'Guus gooit precies uit. Guus wint.';
    this.root.dataset.result = winner === 'you' ? 'won' : 'lost';
    this.#later(END_DELAY_MS, () => this.#close(winner === 'you' ? this.onWin : this.onLose));
  }

  #close(callback) {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.isOpen = false;
    this.root.hidden = true;
    delete this.root.dataset.result;
    callback();
  }

  #later(milliseconds, action) {
    this.timers.push(setTimeout(() => { if (this.isOpen) action(); }, milliseconds));
  }

  #showScores() {
    this.scoreLabels.you.textContent = this.scores.you;
    this.scoreLabels.guus.textContent = this.scores.guus;
    this.scoreLabels.you.parentElement.classList.toggle('active', this.thrower === 'you');
    this.scoreLabels.guus.parentElement.classList.toggle('active', this.thrower === 'guus');
    this.dartsLeftLabel.textContent = this.thrower === 'you' ? `Pijlen: ${'➶'.repeat(this.dartsLeft) || 'op'}` : '';
  }

  // ---------- aiming and drawing ----------

  #aimAt(event) {
    const area = this.canvas.getBoundingClientRect();
    const boardRadius = area.width * VIEW.boardShare;
    this.aim = {
      x: (event.clientX - area.left - area.width / 2) / boardRadius,
      y: (event.clientY - area.top - area.height / 2) / boardRadius,
    };
  }

  #resize() {
    const size = this.canvas.clientWidth;
    const ratio = Math.min(devicePixelRatio, 2);
    this.canvas.width = size * ratio;
    this.canvas.height = size * ratio;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.size = size;
  }

  #frame(time) {
    if (!this.isOpen) return;
    if (this.canvas.clientWidth !== this.size) this.#resize();
    this.sight = {
      x: this.aim.x + Math.sin(time * SIGHT.speedX) * this.wobble + Math.sin(time * 7.3) * this.wobble * 0.25,
      y: this.aim.y + Math.cos(time * SIGHT.speedY) * this.wobble + Math.cos(time * 5.9) * this.wobble * 0.25,
    };
    this.#draw();
    requestAnimationFrame((ms) => this.#frame(ms / 1000));
  }

  #draw() {
    const ctx = this.ctx;
    const centre = this.size / 2;
    const radius = this.size * VIEW.boardShare;
    ctx.clearRect(0, 0, this.size, this.size);
    ctx.save();
    ctx.translate(centre, centre);

    ctx.fillStyle = COLORS.black;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.24, 0, TURN);
    ctx.fill();

    SECTORS.forEach((sector, index) => {
      const from = index * SLICE - SLICE / 2 - Math.PI / 2;
      const isDark = index % 2 === 0;
      this.#ring(from, 0, RINGS.edge, radius, isDark ? COLORS.black : COLORS.cream);
      this.#ring(from, RINGS.tripleInner, RINGS.tripleOuter, radius, isDark ? COLORS.red : COLORS.green);
      this.#ring(from, RINGS.doubleInner, RINGS.edge, radius, isDark ? COLORS.red : COLORS.green);
      const angle = index * SLICE;
      ctx.fillStyle = COLORS.cream;
      ctx.font = `700 ${radius * 0.13}px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sector, Math.sin(angle) * radius * VIEW.numberRadius, -Math.cos(angle) * radius * VIEW.numberRadius);
    });
    this.#disc(RINGS.bull * radius, COLORS.green);
    this.#disc(RINGS.bullseye * radius, COLORS.red);

    for (const dart of this.darts) {
      this.#disc(VIEW.dartRadius * radius, COLORS[dart.thrower], dart.x * radius, dart.y * radius);
      this.#disc(VIEW.dartRadius * radius * 0.35, COLORS.black, dart.x * radius, dart.y * radius);
    }
    if (this.thrower === 'you' && !this.isOver) this.#drawSight(this.sight.x * radius, this.sight.y * radius, radius * 0.09);
    ctx.restore();
  }

  #ring(fromAngle, inner, outer, radius, color) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(0, 0, outer * radius, fromAngle, fromAngle + SLICE);
    ctx.arc(0, 0, inner * radius, fromAngle + SLICE, fromAngle, true);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = COLORS.wire;
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }

  #disc(radius, color, x = 0, y = 0) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TURN);
    ctx.fillStyle = color;
    ctx.fill();
  }

  #drawSight(x, y, size) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TURN);
    ctx.moveTo(x - size * 1.5, y);
    ctx.lineTo(x - size * 0.4, y);
    ctx.moveTo(x + size * 0.4, y);
    ctx.lineTo(x + size * 1.5, y);
    ctx.moveTo(x, y - size * 1.5);
    ctx.lineTo(x, y - size * 0.4);
    ctx.moveTo(x, y + size * 0.4);
    ctx.lineTo(x, y + size * 1.5);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}
