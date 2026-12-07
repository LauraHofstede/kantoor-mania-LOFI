// Conversations with answer choices. A script is a set of named lines; each choice leads to another line or ends the talk.

const TYPING = { lettersPerSecond: 55, tickMilliseconds: 16 };

/** Runs one conversation in the dialogue overlay. What is said is typed out letter by letter. */
export class Dialogue {
  #typingTimer = null;

  constructor(root) {
    this.root = root;
    this.speaker = root.querySelector('#dialogue-speaker');
    this.text = root.querySelector('#dialogue-text');
    this.answers = root.querySelector('#dialogue-answers');
    this.question = root.querySelector('#dialogue-question');
    this.choices = root.querySelector('#dialogue-choices');
    // A click on the text box finishes the line that is still being typed
    root.querySelector('#dialogue-line').addEventListener('click', () => this.#finishTyping());
  }

  get isOpen() { return !this.root.hidden; }

  /**
   * `script` maps line ids to { text, question, choices: [{ label, next }] or [{ label, end }] }.
   * `onEnd` receives the `end` value of the choice that closed the conversation.
   */
  open(speakerName, script, startId, onEnd) {
    this.script = script;
    this.onEnd = onEnd;
    this.speaker.textContent = speakerName;
    this.root.hidden = false;
    this.#show(startId);
  }

  #show(lineId) {
    const line = this.script[lineId];
    this.question.textContent = line.question ?? 'Wat zeg je?';
    this.choices.replaceChildren();
    for (const choice of line.choices) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = choice.label;
      button.addEventListener('click', () => {
        if (choice.next) this.#show(choice.next);
        else this.#close(choice.end);
      });
      this.choices.append(button);
    }
    this.#type(line.text);
  }

  /** The answers stay hidden until the whole line is on screen. */
  #type(fullText) {
    clearInterval(this.#typingTimer);
    this.fullText = fullText;
    this.text.textContent = '';
    this.answers.classList.add('waiting');
    // Paced by the clock rather than by ticks, so the speed is the same on a slow device
    const startedAt = performance.now();
    this.#typingTimer = setInterval(() => {
      const typed = Math.floor(((performance.now() - startedAt) / 1000) * TYPING.lettersPerSecond);
      this.text.textContent = fullText.slice(0, typed);
      if (typed >= fullText.length) this.#finishTyping();
    }, TYPING.tickMilliseconds);
  }

  #finishTyping() {
    if (this.#typingTimer === null) return;
    clearInterval(this.#typingTimer);
    this.#typingTimer = null;
    this.text.textContent = this.fullText;
    this.answers.classList.remove('waiting');
    this.choices.firstElementChild?.focus();
  }

  #close(result) {
    clearInterval(this.#typingTimer);
    this.#typingTimer = null;
    this.root.hidden = true;
    this.onEnd(result);
  }
}

export const SPEAKERS = { menno: 'Menno', laura: 'Laura', guus: 'Guus', monique: 'Monique' };

export const MONIQUE_TOO_HOT = {
  start: {
    text: 'Pfff, het is hier niet te harden. Wie heeft de verwarming op standje sauna gezet? Ik smelt.',
    question: 'Help je Monique?',
    choices: [
      { label: 'Ik zet hem uit', next: 'where' },
      { label: 'Ik heb het juist koud', end: null },
    ],
  },
  where: {
    text: 'De verwarming hangt in de poolkamer, tegen de muur bij het raam. Die thermostaat is een ramp: je moet hem stap voor stap omlaag draaien en je krijgt maar TIEN seconden.',
    choices: [{ label: 'Komt goed', end: 'go' }, { label: 'Straks misschien', end: null }],
  },
};

// Small talk: what someone says when there is nothing to arrange with them. Each line has a condition on the
// progress of the game ({ pool, drink, skate, dj, dance, snacks, heater, darts, karaoke, isNight, isWithCat });
// of the lines that apply, a different one comes up each time.
const always = () => true;
const SMALL_TALK = {
  menno: [
    [always, 'Dat potje van net was geluk. Pak een keu, ik wil revanche.'],
    [(p) => p.darts, 'Ik hoorde dat je Guus hebt ingemaakt met darten. Met pool lukt je dat geen tweede keer.'],
    [(p) => p.karaoke, '"Menno wint alweer met pool." Eindelijk een liedje waar iets van klopt.'],
    [(p) => p.isNight, 'Het wordt laat. Nog één potje, en dan nog één.'],
    [(p) => !p.skate, 'Heb jij die ramp al geprobeerd? Ik blijf er ver vandaan.'],
  ],
  guus: [
    [always, 'Niet praten. DANSEN!'],
    [(p) => p.darts, 'Dat darten was geluk. Het bord hangt scheef, dat zeg ik al jaren.'],
    [(p) => p.snacks, 'Die borrelplank is al half leeg. Niet door mij. Kijk niet zo.'],
    [(p) => p.karaoke, 'Ik heb je horen zingen. Mijn oren piepen nog.'],
    [(p) => !p.skate, 'Jij durft de ramp niet op, he? Dacht ik al.'],
    [(p) => p.isNight, 'De avond is nog jong. Ik niet, maar de avond wel.'],
  ],
  monique: [
    [always, 'Aaah, heerlijk. Eindelijk weer lucht. Jij bent mijn held.'],
    [(p) => p.snacks, 'Heb jij die borrelplank gemaakt? De olijven zijn nu al op. Dat was ik.'],
    [(p) => p.dj, 'Dit nummer! Ik kom zo van dit bankdeel af. Of niet.'],
    [(p) => p.karaoke, 'Jij moet vaker zingen. Of juist niet. Ik twijfel nog.'],
    [(p) => p.isNight, 'Het wordt al donker. Dan smaakt de wijn beter.'],
  ],
  laura: [
    [(p) => !p.isWithCat && !p.drink, 'Als jij nou eens mijn favoriete drankje maakt? Ga maar achter de bar staan.'],
    [(p) => !p.isWithCat && p.drink, 'Die Amaretto Sour was perfect. Bijna net zo goed als die van mij.'],
    [(p) => !p.isWithCat && !p.heater, 'Monique zit te puffen op de bank. Volgens mij staat de verwarming veel te hoog.'],
    [(p) => !p.isWithCat && !p.dj, 'Als de muziek aan gaat, kom ik achter de bar staan.'],
    [(p) => p.isWithCat, 'Kijk nou, Sukkeltje! Is hij niet de liefste kat van de hele wereld?'],
    [(p) => p.isWithCat, 'Ik blijf hier nog even zitten. Sukkeltje heeft me nodig.'],
    [(p) => p.isWithCat && p.isNight, 'Hij ziet in het donker beter dan wij allemaal bij elkaar.'],
  ],
};
const talkTurns = {};

/** A one-line conversation with `name` that fits how far the game is. */
export function smallTalk(name, progress) {
  const fitting = SMALL_TALK[name].filter(([applies]) => applies(progress));
  talkTurns[name] = (talkTurns[name] ?? -1) + 1;
  const [, text] = fitting[talkTurns[name] % fitting.length];
  return { start: { text, choices: [{ label: 'Oké', end: null }] } };
}

// A drink with `shakeSeconds` is not handed over at once: Laura shakes it first.
// `makesTipsy` drinks give the wobbly view and crooked walk once the glass is empty.
const BAR_MENU = [
  { name: 'Amaretto Sour', label: "Amaretto Sour (Laura's favoriet)", color: 0xe0a84a, shakeSeconds: 10, makesTipsy: true },
  { name: 'Baco', color: 0x3a1d14 },
  { name: 'Wijntje', color: 0x7a1f2f, makesTipsy: true },
  { name: 'Biertje', color: 0xe9b31c, makesTipsy: true },
  { name: 'Cola', color: 0x2a140e },
  { name: 'Water', color: 0xcfe6f2 },
];

/** Laura behind the bar. While opdracht 2 is still open she also lets you mix her favourite yourself. */
export function lauraTakesOrders(canStillMixHerDrink) {
  const choices = BAR_MENU.map((drink) => ({ label: drink.label ?? drink.name, end: { drink } }));
  if (canStillMixHerDrink) choices.push({ label: 'Ik maak jouw favoriete drankje', end: { mixHerDrink: true } });
  choices.push({ label: 'Niks, dank je', end: null });
  return {
    start: { text: 'Hé! Ik sta vanavond achter de bar. Wat mag het zijn?', question: 'Wat bestel je?', choices },
  };
}

const ACCEPT_LINE = {
  text: 'Mooi. Pak een keu van het rek naast het dartbord, dan zet ik de ballen op. Jij mag afstoten.',
  choices: [{ label: 'Ik pak een keu', end: 'accept' }],
};

/** Menno's invitation to a game of pool, with a short explanation of the rules for beginners. */
export const MENNO_INVITES = {
  start: {
    text: 'Hé, daar ben je! Ik sta hier al een kwartier tegen mezelf te spelen.',
    question: 'Potje poolen?',
    choices: [
      { label: 'Ik ga je inmaken!', next: 'brave' },
      { label: 'Nee, dat wil ik niet', next: 'declined' },
      { label: 'Ik heb het nog nooit gedaan', next: 'rules1' },
    ],
  },
  brave: {
    text: 'Haha, grote woorden. Dat zei Guus ook, en die staat nu al een week af te wassen.',
    choices: [{ label: 'Kom maar op', next: 'accepted' }, { label: 'Hoe ging het ook alweer?', next: 'rules1' }],
  },
  declined: {
    text: 'Bang om te verliezen? Geeft niks. Ik sta hier als je je bedenkt.',
    choices: [{ label: 'Oké, later misschien', end: 'decline' }, { label: 'Vooruit, één potje', next: 'accepted' }],
  },
  rules1: {
    text: 'Geen probleem, het is zo geleerd. Op tafel liggen 7 hele ballen (1 tot en met 7), 7 halve (9 tot en met 15) en de zwarte 8. Met je keu stoot je alleen tegen de witte.',
    choices: [{ label: 'En dan?', next: 'rules2' }],
  },
  rules2: {
    text: 'Wie na de afstoot als eerste een bal pot, krijgt die soort: heel of half. Daarna schiet je alleen je eigen ballen erin. Zolang je er een pot, blijf je aan de beurt.',
    choices: [{ label: 'Wat mag er niet?', next: 'rules3' }],
  },
  rules3: {
    text: 'Raak je eerst een bal van mij, raak je niks, of gaat de witte erin, dan is dat een fout. Dan mag ik de witte neerleggen waar ik wil. Zijn al jouw ballen weg, dan pot je de zwarte 8 en heb je gewonnen. Gaat de 8 te vroeg, dan verlies je.',
    choices: [{ label: 'Duidelijk, laten we spelen', next: 'accepted' }, { label: 'Toch maar niet', next: 'declined' }],
  },
  accepted: ACCEPT_LINE,
};

export const MENNO_WAITS = {
  start: {
    text: 'Ik sta klaar. Het keurek hangt naast het dartbord.',
    choices: [{ label: 'Ik pak er een', end: 'accept' }, { label: 'Leg de regels nog eens uit', next: 'rules1' }],
  },
  rules1: MENNO_INVITES.rules1,
  rules2: MENNO_INVITES.rules2,
  rules3: { ...MENNO_INVITES.rules3, choices: [{ label: 'Duidelijk', end: 'accept' }] },
};

export const MENNO_MID_GAME = {
  start: {
    text: 'We waren nog bezig. Kom naar de tafel, ik heb de ballen laten liggen.',
    choices: [{ label: 'Ik kom eraan', end: 'accept' }],
  },
};

export const MENNO_INJURED = {
  start: {
    text: 'Au, dat gips ziet er pijnlijk uit. Met één hand poolen wordt niks. Kom terug als je pols genezen is.',
    choices: [{ label: 'Tot zo', end: 'decline' }],
  },
};

/** Guus before the party: he mostly worries about his junk room. */
export const GUUS_GRUMPY = {
  start: {
    text: 'Wat moet je? Ik loop hier gewoon. En blijf uit mijn hok, daar ligt al mijn spul precies zoals ik het wil.',
    choices: [{ label: 'Rustig maar, Guus', end: null }, { label: 'Wat ligt daar dan?', next: 'junk' }],
  },
  junk: {
    text: 'Dat gaat je niks aan. Gereedschap. Belangrijke dingen. Een halve brommer. Niet aankomen.',
    choices: [{ label: 'Oké, oké', end: null }],
  },
};

/** Guus on the dance floor, once the music is on: opdracht 5 starts here. */
export const GUUS_SAYS_DANCE = {
  start: {
    text: 'WAT STA JE DAAR NOU? De muziek staat aan, de lampen draaien. GA DANSEN!',
    question: 'Ga je dansen?',
    choices: [
      { label: 'Kijk en huiver', end: 'dance' },
      { label: 'Ik kan niet dansen', next: 'pep' },
      { label: 'Nee, ik kijk wel', end: null },
    ],
  },
  pep: {
    text: 'Onzin! Pijltjes indrukken, armen in de lucht. Doe gewoon wat ik doe, maar dan slechter.',
    choices: [{ label: 'Vooruit dan', end: 'dance' }, { label: 'Echt niet', end: null }],
  },
};

