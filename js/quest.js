// Opdracht 2: Laura's favourite drink, played as first-person close-ups drawn over the game.

const WALL_BOTTLES = [
  { name: 'Whisky', color: '#9a5a1e', height: 96 },
  { name: 'Gin', color: '#bfe3e0', height: 88 },
  { name: 'Rum', color: '#5a2d12', height: 92 },
  { name: 'Licor 43', color: '#e9b31c', height: 94 },
  { name: 'Vodka', color: '#e6eef2', height: 100 },
  { name: 'Amaretto', color: '#a8521f', height: 84, correct: true },
  { name: 'Tequila', color: '#ead9a0', height: 90 },
  { name: 'Blue curaçao', color: '#1f7fd6', height: 92 },
  { name: 'Kokoslikeur', color: '#f4f1e6', height: 86 },
  { name: 'Jenever', color: '#d9e6c8', height: 98 },
  { name: 'Cognac', color: '#7a3b14', height: 82 },
  { name: 'Sambuca', color: '#dfe7ee', height: 96 },
  { name: 'Triple sec', color: '#f2a23a', height: 88 },
  { name: 'Port', color: '#4a1420', height: 94 },
];
const WALL_LAYOUT = { leftTier: 5, rightTier: 5 };
const OPTIC_COLORS = { left: ['#d9a441', '#c98a2b', '#e8e2d0'], right: ['#e8e2d0', '#b8742a', '#d9a441', '#3a2a1c'] };
const CARTONS = [
  { name: 'Melk', color: '#e9eef5' },
  { name: 'Suikersiroop', color: '#f6e9b8', correct: true },
  { name: 'Cranberrysap', color: '#b3123a' },
  { name: 'Sinaasappelsap', color: '#f39a1d' },
];
const DRINK_COLOR = '#e0a84a';
const MEASURE = { millilitresPerSecond: 60, max: 80, targetMin: 45, targetMax: 55 };
const POUR = { percentPerSecond: 28, targetMin: 75, targetMax: 90 };
const LIME = { centerX: 150, centerY: 110, radius: 78, cutAngles: [30, 90, 150], cutTolerance: 9, innerDeadZone: 0.3 };
const SHAKE = { hitsNeeded: 12, startMs: 1500, fasterPerHitMs: 70, fastestMs: 650, queueLength: 3 };
const ARROWS = {
  ArrowLeft: { symbol: '←', label: 'links', x: -60, y: 0 },
  ArrowRight: { symbol: '→', label: 'rechts', x: 60, y: 0 },
  ArrowUp: { symbol: '↑', label: 'omhoog', x: 0, y: -40 },
  ArrowDown: { symbol: '↓', label: 'omlaag', x: 0, y: 40 },
};
const ARROW_ALIASES = { KeyA: 'ArrowLeft', KeyD: 'ArrowRight', KeyW: 'ArrowUp', KeyS: 'ArrowDown' };
const ADVANCE_DELAY_MS = 1300;
const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className, text) {
  const node = el('button', className, text);
  node.type = 'button';
  return node;
}

function svg(tag, attributes) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function shuffled(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomArrow() {
  const codes = Object.keys(ARROWS);
  return codes[Math.floor(Math.random() * codes.length)];
}

function bottleSvg(color) {
  return `<svg viewBox="0 0 40 110" aria-hidden="true">
    <rect x="15" y="2" width="10" height="8" rx="2" fill="#1b1c1f"/>
    <path d="M16 10h8v22c6 4 9 9 9 16v52a6 6 0 0 1-6 6H13a6 6 0 0 1-6-6V48c0-7 3-12 9-16z" fill="${color}"/>
    <path d="M12 46c1-5 3-8 6-10v64h-4a2 2 0 0 1-2-2z" fill="#fff" opacity=".22"/>
    <rect x="9" y="60" width="22" height="24" rx="2" fill="#f6efdc"/>
  </svg>`;
}

/** Runs `onTick(seconds)` every frame while the button is held, then `onRelease()`. Returns a cleanup function. */
function holdButton(target, onTick, onRelease) {
  let frame = null;
  let last = 0;
  const tick = (now) => {
    onTick((now - last) / 1000);
    last = now;
    frame = requestAnimationFrame(tick);
  };
  const press = (event) => {
    if (frame !== null || target.disabled) return;
    event.preventDefault();
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const release = () => {
    if (frame === null) return;
    cancelAnimationFrame(frame);
    frame = null;
    onRelease();
  };
  const isPressKey = (event) => event.code === 'Space' || event.code === 'Enter';
  target.addEventListener('pointerdown', press);
  target.addEventListener('pointerup', release);
  target.addEventListener('pointerleave', release);
  target.addEventListener('pointercancel', release);
  target.addEventListener('keydown', (event) => { if (isPressKey(event) && !event.repeat) press(event); });
  target.addEventListener('keyup', (event) => { if (isPressKey(event)) release(); });
  return () => { if (frame !== null) cancelAnimationFrame(frame); };
}

export class DrinkQuest {
  #cleanup = null;
  #stepIndex = 0;

  constructor(root, { onComplete, onClose }) {
    this.root = root;
    this.onComplete = onComplete;
    this.onClose = onClose;
    this.counter = root.querySelector('#quest-step');
    this.title = root.querySelector('#quest-title');
    this.instruction = root.querySelector('#quest-instruction');
    this.stage = root.querySelector('#quest-stage');
    this.feedback = root.querySelector('#quest-feedback');
    root.querySelector('#quest-close').addEventListener('click', () => this.close());
    root.querySelector('#quest-skip').addEventListener('click', () => this.skipToEnding());
    this.steps = [
      { title: 'De drankmuur', instruction: 'Klik een fles aan om hem op te tillen en de naam te lezen. Laura drinkt Amaretto Sour: zoek de amberbruine amandellikeur.', build: () => this.#buildBottleWall() },
      { title: 'Afmeten', instruction: 'Het maatje loopt snel vol. Druk op Stop als de drank tussen de twee lijntjes staat.', build: () => this.#buildMeasure() },
      { title: 'Citroen snijden', instruction: 'Klik het mes aan en sleep het over de drie stippellijnen.', build: () => this.#buildLime() },
      { title: 'De koelkast onder de bar', instruction: 'Pak de suikersiroop.', build: () => this.#buildFridge() },
      { title: 'Shaken', instruction: 'Druk zo snel mogelijk op het pijltje dat in beeld staat. Het gaat steeds sneller.', build: () => this.#buildShake() },
      { title: 'Inschenken', instruction: 'Houd de knop ingedrukt en schenk tot tussen de twee lijntjes. Niet laten overlopen.', build: () => this.#buildPour() },
      { title: 'Proost!', instruction: "Laura's favoriete drankje staat klaar.", build: () => this.#buildCheers() },
    ];
  }

  get isOpen() { return !this.root.hidden; }

  start() {
    this.#stepIndex = 0;
    this.root.hidden = false;
    this.#showStep();
  }

  /** Dev shortcut: jump past the mini-games straight to the cheers scene. */
  skipToEnding() {
    this.#stepIndex = this.steps.length - 1;
    this.#showStep();
  }

  close() {
    this.#cleanup?.();
    this.#cleanup = null;
    this.root.hidden = true;
    this.onClose();
  }

  #showStep() {
    this.#cleanup?.();
    const step = this.steps[this.#stepIndex];
    this.counter.textContent = `Stap ${this.#stepIndex + 1} van ${this.steps.length}`;
    this.title.textContent = step.title;
    this.instruction.textContent = step.instruction;
    this.#say('');
    this.stage.replaceChildren();
    this.#cleanup = step.build() ?? null;
  }

  #say(text, tone = 'neutral') {
    this.feedback.textContent = text;
    this.feedback.dataset.tone = tone;
  }

  #succeed(text) {
    this.#say(text, 'good');
    const timer = setTimeout(() => {
      this.#stepIndex++;
      this.#showStep();
    }, ADVANCE_DELAY_MS);
    const previous = this.#cleanup;
    this.#cleanup = () => { clearTimeout(timer); previous?.(); };
  }

  // ---------- step 1: the bottle wall, seen from behind the bar ----------

  #buildBottleWall() {
    const wall = el('div', 'bar-wall');
    const top = el('div', 'bar-wall-top');
    const sign = el('div', 'bar-tv', 'Kies de juiste fles');
    top.append(this.#opticPanel(OPTIC_COLORS.left), sign, this.#opticPanel(OPTIC_COLORS.right));

    const bottles = shuffled(WALL_BOTTLES).map((bottle) => this.#wallBottle(bottle, wall));
    const leftTier = el('div', 'bar-tier');
    const rightTier = el('div', 'bar-tier');
    const counterRow = el('div', 'bar-counter-row');
    leftTier.append(...bottles.slice(0, WALL_LAYOUT.leftTier));
    rightTier.append(...bottles.slice(WALL_LAYOUT.leftTier, WALL_LAYOUT.leftTier + WALL_LAYOUT.rightTier));
    counterRow.append(...bottles.slice(WALL_LAYOUT.leftTier + WALL_LAYOUT.rightTier));
    const tiers = el('div', 'bar-tiers');
    tiers.append(leftTier, rightTier);

    wall.append(top, tiers, counterRow, el('div', 'bar-edge'));
    this.stage.append(wall);
  }

  #opticPanel(colors) {
    const panel = el('div', 'bar-optics');
    for (const color of colors) {
      const optic = el('div', 'bar-optic');
      optic.innerHTML = bottleSvg(color);
      panel.append(optic);
    }
    return panel;
  }

  #wallBottle(bottle, wall) {
    const node = button('wall-bottle');
    node.setAttribute('aria-label', 'Til deze fles op');
    node.innerHTML = bottleSvg(bottle.color);
    node.querySelector('svg').style.height = `${bottle.height}px`;
    node.prepend(el('span', 'wall-bottle-name', bottle.name));
    node.addEventListener('click', () => {
      wall.querySelector('.wall-bottle.lifted')?.classList.remove('lifted');
      node.classList.add('lifted');
      node.setAttribute('aria-label', bottle.name);
      if (bottle.correct) {
        wall.querySelectorAll('.wall-bottle').forEach((other) => { other.disabled = true; });
        node.classList.add('correct');
        this.#succeed('Amaretto. Dat is de fles van Laura.');
      } else {
        node.classList.add('tried');
        this.#say(`${bottle.name}. Dat is hem niet, zet maar terug.`, 'bad');
      }
    });
    return node;
  }

  // ---------- step 2: measure by stopping the pour at the right moment ----------

  #buildMeasure() {
    const scene = el('div', 'quest-fill-scene');
    const jigger = el('div', 'quest-vessel jigger');
    const liquid = el('div', 'quest-liquid');
    liquid.style.background = '#a8521f';
    const band = el('div', 'quest-target');
    band.style.bottom = `${(MEASURE.targetMin / MEASURE.max) * 100}%`;
    band.style.height = `${((MEASURE.targetMax - MEASURE.targetMin) / MEASURE.max) * 100}%`;
    jigger.append(liquid, band);
    const readout = el('output', 'quest-readout', '0 ml');
    const control = button('quest-hold', 'Schenk');
    scene.append(jigger, readout, control);
    this.stage.append(scene);

    let amount = 0;
    let frame = null;
    let last = 0;
    const show = () => {
      liquid.style.height = `${(amount / MEASURE.max) * 100}%`;
      readout.textContent = `${Math.round(amount)} ml`;
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = null;
      const poured = Math.round(amount);
      if (poured >= MEASURE.targetMin && poured <= MEASURE.targetMax) {
        control.disabled = true;
        this.#succeed(`${poured} ml amaretto, precies tussen de lijntjes.`);
        return;
      }
      const verdict = poured > MEASURE.targetMax ? 'te veel' : 'te weinig';
      this.#say(`${poured} ml is ${verdict}. Giet terug en probeer opnieuw.`, 'bad');
      control.textContent = 'Opnieuw schenken';
    };
    const rise = (now) => {
      amount = Math.min(MEASURE.max, amount + ((now - last) / 1000) * MEASURE.millilitresPerSecond);
      last = now;
      show();
      if (amount >= MEASURE.max) stop();
      else frame = requestAnimationFrame(rise);
    };
    control.addEventListener('click', () => {
      if (frame !== null) { stop(); return; }
      amount = 0;
      show();
      this.#say('');
      control.textContent = 'Stop!';
      last = performance.now();
      frame = requestAnimationFrame(rise);
    });
    return () => cancelAnimationFrame(frame);
  }

  // ---------- step 3: cut the lime, looking down at the board ----------

  #buildLime() {
    const board = el('div', 'cut-board');
    const picture = svg('svg', { viewBox: '0 0 300 220', class: 'cut-lime', 'aria-hidden': 'true' });
    const { centerX, centerY, radius } = LIME;
    picture.append(
      svg('circle', { cx: centerX, cy: centerY, r: radius, fill: '#d9b21c' }),
      svg('circle', { cx: centerX, cy: centerY, r: radius - 7, fill: '#fbf3c4' }),
      svg('circle', { cx: centerX, cy: centerY, r: radius - 12, fill: '#f2d94a' }),
    );
    for (let spoke = 0; spoke < 12; spoke++) {
      const angle = (spoke * Math.PI) / 6 + Math.PI / 12;
      picture.append(svg('line', {
        x1: centerX, y1: centerY,
        x2: centerX + Math.cos(angle) * (radius - 12), y2: centerY + Math.sin(angle) * (radius - 12),
        stroke: '#fbf3c4', 'stroke-width': 2,
      }));
    }
    const cuts = LIME.cutAngles.map((degrees) => {
      const angle = (degrees * Math.PI) / 180;
      const reach = radius + 12;
      const line = svg('line', {
        x1: centerX - Math.cos(angle) * reach, y1: centerY - Math.sin(angle) * reach,
        x2: centerX + Math.cos(angle) * reach, y2: centerY + Math.sin(angle) * reach,
        class: 'cut-line',
      });
      picture.append(line);
      return { angle, line, done: false };
    });

    const knife = button('cut-knife');
    knife.setAttribute('aria-label', 'Pak het mes');
    knife.innerHTML = `<svg viewBox="0 0 150 40" aria-hidden="true">
      <path d="M2 30 L96 6 L96 30 Z" fill="#dfe4e8" stroke="#8d9299" stroke-width="1.5"/>
      <rect x="96" y="8" width="50" height="20" rx="6" fill="#2a2018"/>
    </svg>`;
    board.append(picture, knife);
    this.stage.append(board);

    let isHolding = false;
    const cutUnder = (clientX, clientY) => {
      const box = picture.getBoundingClientRect();
      const x = ((clientX - box.left) / box.width) * 300 - centerX;
      const y = ((clientY - box.top) / box.height) * 220 - centerY;
      const fromCenter = Math.hypot(x, y);
      if (fromCenter > radius + 6 || fromCenter < radius * LIME.innerDeadZone) return;
      for (const cut of cuts) {
        const distanceToLine = Math.abs(x * Math.sin(cut.angle) - y * Math.cos(cut.angle));
        if (cut.done || distanceToLine > LIME.cutTolerance) continue;
        cut.done = true;
        cut.line.classList.add('done');
        const left = cuts.filter((other) => !other.done).length;
        if (left > 0) this.#say(`Nog ${left} keer snijden.`);
        else {
          isHolding = false;
          picture.classList.add('sliced');
          this.#succeed('Zes partjes citroen, uitgeknepen in de shaker.');
        }
      }
    };
    const onMove = (event) => {
      if (!isHolding) return;
      const box = board.getBoundingClientRect();
      knife.style.left = `${event.clientX - box.left}px`;
      knife.style.top = `${event.clientY - box.top - 30}px`;
      cutUnder(event.clientX, event.clientY);
    };
    knife.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      isHolding = true;
      knife.classList.add('held');
      this.#say('Sleep het mes over een stippellijn.');
    });
    board.addEventListener('pointermove', onMove);
  }

  // ---------- step 4: sugar syrup from the fridge under the bar ----------

  #buildFridge() {
    const fridge = el('div', 'quest-fridge');
    const door = button('quest-fridge-door', 'Open de koelkast');
    const shelf = el('div', 'quest-fridge-shelf');
    shelf.hidden = true;
    for (const carton of shuffled(CARTONS)) {
      const node = button('quest-carton');
      node.style.setProperty('--carton', carton.color);
      node.append(el('span', '', carton.name));
      node.addEventListener('click', () => {
        if (carton.correct) {
          shelf.querySelectorAll('button').forEach((other) => { other.disabled = true; });
          node.classList.add('picked');
          this.#succeed('Suikersiroop erbij. Alles zit in de shaker.');
        } else {
          node.classList.add('wrong');
          node.disabled = true;
          this.#say(`${carton.name} hoort er niet in. Zoek het lichtgele pak.`, 'bad');
        }
      });
      shelf.append(node);
    }
    door.addEventListener('click', () => {
      door.hidden = true;
      shelf.hidden = false;
      shelf.querySelector('button').focus();
    });
    fridge.append(door, shelf);
    this.stage.append(fridge);
  }

  // ---------- step 5: shake to the arrows, faster with every hit ----------

  #buildShake() {
    const scene = el('div', 'shake-game');
    const shaker = el('div', 'quest-shaker');
    shaker.append(el('div', 'quest-shaker-cap'), el('div', 'quest-shaker-body'));
    const cue = el('div', 'shake-cue');
    const upcoming = el('div', 'shake-upcoming');
    const timer = el('div', 'quest-meter');
    const timerFill = el('div', 'quest-meter-fill');
    timer.append(timerFill);
    const score = el('output', 'quest-readout', `0 / ${SHAKE.hitsNeeded}`);
    const pad = el('div', 'shake-pad');
    for (const [code, arrow] of Object.entries(ARROWS)) {
      const key = button('shake-key', arrow.symbol);
      key.dataset.code = code;
      key.setAttribute('aria-label', arrow.label);
      key.addEventListener('click', () => press(code));
      pad.append(key);
    }
    const left = el('div', 'shake-left');
    left.append(shaker, score);
    const right = el('div', 'shake-right');
    right.append(cue, upcoming, timer, pad);
    scene.append(left, right);
    this.stage.append(scene);

    let hits = 0;
    let queue = Array.from({ length: SHAKE.queueLength }, randomArrow);
    let limitMs = SHAKE.startMs;
    let deadline = 0;
    let frame = null;
    let finished = false;

    const showCue = () => {
      cue.textContent = ARROWS[queue[0]].symbol;
      cue.dataset.code = queue[0];
      upcoming.textContent = queue.slice(1).map((code) => ARROWS[code].symbol).join('  ');
      score.textContent = `${hits} / ${SHAKE.hitsNeeded}`;
    };
    const nextCue = () => {
      queue = [...queue.slice(1), randomArrow()];
      limitMs = Math.max(SHAKE.fastestMs, SHAKE.startMs - hits * SHAKE.fasterPerHitMs);
      deadline = performance.now() + limitMs;
      showCue();
    };
    const flash = (tone) => {
      cue.dataset.tone = tone;
      setTimeout(() => { delete cue.dataset.tone; }, 180);
    };
    const miss = (reason) => {
      hits = Math.max(0, hits - 1);
      flash('bad');
      this.#say(reason, 'bad');
      nextCue();
    };
    const press = (code) => {
      if (finished) return;
      if (code !== queue[0]) { miss('Verkeerd pijltje, dat kost een punt.'); return; }
      hits++;
      flash('good');
      this.#say('');
      const arrow = ARROWS[code];
      shaker.style.transform = `translate(${arrow.x}px, ${arrow.y}px) rotate(${arrow.x / 5}deg)`;
      setTimeout(() => { shaker.style.transform = ''; }, 120);
      if (hits < SHAKE.hitsNeeded) { nextCue(); return; }
      finished = true;
      score.textContent = `${hits} / ${SHAKE.hitsNeeded}`;
      cue.textContent = '✓';
      upcoming.textContent = '';
      this.#succeed('Goed geschud en ijskoud.');
    };
    const onKey = (event) => {
      const code = ARROW_ALIASES[event.code] ?? event.code;
      if (!(code in ARROWS)) return;
      event.preventDefault();
      if (!event.repeat) press(code);
    };
    const loop = (now) => {
      if (finished) return;
      timerFill.style.width = `${Math.max(0, (deadline - now) / limitMs) * 100}%`;
      if (now > deadline) miss('Te laat, dat kost een punt.');
      frame = requestAnimationFrame(loop);
    };

    deadline = performance.now() + limitMs;
    showCue();
    document.addEventListener('keydown', onKey);
    frame = requestAnimationFrame(loop);
    return () => {
      finished = true;
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey);
    };
  }

  // ---------- step 6: pour ----------

  #buildPour() {
    const scene = el('div', 'quest-fill-scene');
    const glass = el('div', 'quest-vessel glass');
    const liquid = el('div', 'quest-liquid');
    liquid.style.background = DRINK_COLOR;
    const band = el('div', 'quest-target');
    band.style.bottom = `${POUR.targetMin}%`;
    band.style.height = `${POUR.targetMax - POUR.targetMin}%`;
    glass.append(liquid, band);
    const control = button('quest-hold', 'Houd ingedrukt om in te schenken');
    scene.append(glass, control);
    this.stage.append(scene);

    let level = 0;
    const show = () => { liquid.style.height = `${Math.min(100, level)}%`; };
    return holdButton(control, (seconds) => {
      level = Math.min(110, level + seconds * POUR.percentPerSecond);
      show();
    }, () => {
      if (level > POUR.targetMax) {
        this.#say('Te vol, dat loopt over. Opnieuw.', 'bad');
        level = 0;
        show();
      } else if (level < POUR.targetMin) {
        this.#say('Er kan nog wat bij.');
      } else {
        control.disabled = true;
        this.#succeed('Precies goed ingeschonken.');
      }
    });
  }

  // ---------- step 7: cheers ----------

  #buildCheers() {
    const scene = el('div', 'quest-cheers');
    const glasses = el('div', 'quest-glasses');
    for (let i = 0; i < 2; i++) {
      const glass = el('div', 'quest-vessel glass small');
      const liquid = el('div', 'quest-liquid');
      liquid.style.background = DRINK_COLOR;
      liquid.style.height = '82%';
      glass.append(liquid, el('div', 'quest-wedge'));
      glasses.append(glass);
    }
    const cheers = button('quest-hold', 'Proost!');
    const back = button('quest-hold secondary', 'Terug naar de bar');
    back.hidden = true;
    cheers.addEventListener('click', () => {
      glasses.classList.add('clink');
      cheers.hidden = true;
      back.hidden = false;
      back.focus();
      this.#say('Proost, Laura! Opdracht 2 voltooid.', 'good');
      this.onComplete();
    });
    back.addEventListener('click', () => this.close());
    scene.append(glasses, cheers, back);
    this.stage.append(scene);
    cheers.focus();
  }
}
