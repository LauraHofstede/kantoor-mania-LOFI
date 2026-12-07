// Start menu: the title screen, then the screen where you put your own figure together before joining the world.
import * as THREE from 'three';
import { buildPerson } from './people.js';
import { OPTIONS, GROUPS, EXTRAS, validChoices, randomChoices, lookFrom } from './looks.js';

const PREVIEW = { fieldOfView: 30, distance: 5.2, lookAtHeight: 0.95, swing: 0.7, swingSpeed: 0.7, maxPixelRatio: 2 };

const toCss = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

export class CharacterCreator {
  /** `onJoin(choices)` is called once, when the player joins the world. */
  constructor(root, { savedChoices, onJoin }) {
    this.root = root;
    this.onJoin = onJoin;
    this.choices = validChoices(savedChoices);
    this.titleView = root.querySelector('#title-view');
    this.creatorView = root.querySelector('#creator-view');
    this.optionsRoot = root.querySelector('#creator-options');
    this.groupElements = new Map();
    this.#buildOptions();
    this.#buildPreview(root.querySelector('#creator-preview'));
    this.#refresh();

    root.querySelector('#menu-start').addEventListener('click', () => this.#show(this.creatorView));
    root.querySelector('#creator-back').addEventListener('click', () => this.#show(this.titleView));
    root.querySelector('#creator-random').addEventListener('click', () => this.#choose(randomChoices()));
    root.querySelector('#creator-join').addEventListener('click', () => this.#join());
  }

  open() {
    this.root.hidden = false;
    this.#show(this.titleView);
    this.renderer.setAnimationLoop((ms) => this.#renderPreview(ms / 1000));
  }

  #show(view) {
    this.titleView.hidden = view !== this.titleView;
    this.creatorView.hidden = view !== this.creatorView;
    if (view === this.creatorView) this.#resizePreview();
    view.querySelector('button').focus();
  }

  #join() {
    this.root.hidden = true;
    this.renderer.setAnimationLoop(null);
    this.renderer.dispose();
    this.onJoin(this.choices);
  }

  // ---------- options ----------

  #buildOptions() {
    for (const group of GROUPS) {
      const field = document.createElement('fieldset');
      field.className = 'option-group';
      const legend = document.createElement('legend');
      const list = document.createElement('div');
      list.className = 'choices';
      for (const option of OPTIONS[group.key]) list.append(this.#optionButton(group, option));
      field.append(legend, list);
      this.optionsRoot.append(field);
      this.groupElements.set(group.key, { field, legend, list });
    }

    const field = document.createElement('fieldset');
    field.className = 'option-group';
    const legend = document.createElement('legend');
    legend.textContent = 'Extra';
    this.extraList = document.createElement('div');
    this.extraList.className = 'choices';
    for (const extra of EXTRAS) {
      const button = this.#button(extra.label, 'choice', () => this.#choose({ [extra.key]: !this.choices[extra.key] }));
      button.dataset.key = extra.key;
      this.extraList.append(button);
    }
    field.append(legend, this.extraList);
    this.optionsRoot.append(field);
  }

  #optionButton(group, option) {
    const pick = () => this.#choose({ [group.key]: option.value });
    const button = group.isColor ? this.#button('', 'swatch', pick) : this.#button(option.name, 'choice', pick);
    if (group.isColor) {
      button.style.background = toCss(option.value);
      button.setAttribute('aria-label', option.name);
      button.title = option.name;
    }
    button.dataset.value = String(option.value);
    return button;
  }

  #button(text, className, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.addEventListener('click', onClick);
    return button;
  }

  #choose(changes) {
    this.choices = validChoices({ ...this.choices, ...changes });
    this.#refresh();
  }

  /** Marks the chosen buttons, adapts the labels to the outfit, and rebuilds the preview figure. */
  #refresh() {
    const { outfit } = this.choices;
    for (const group of GROUPS) {
      const { field, legend, list } = this.groupElements.get(group.key);
      field.hidden = group.hiddenFor?.includes(outfit) ?? false;
      legend.textContent = group.labelFor?.[outfit] ?? group.label;
      for (const button of list.children) {
        button.setAttribute('aria-pressed', String(button.dataset.value === String(this.choices[group.key])));
      }
    }
    for (const button of this.extraList.children) {
      button.setAttribute('aria-pressed', String(this.choices[button.dataset.key]));
    }
    this.#rebuildFigure();
  }

  // ---------- preview ----------

  #buildPreview(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, PREVIEW.maxPixelRatio));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(PREVIEW.fieldOfView, 1, 0.1, 30);
    this.camera.position.set(0, 1.25, PREVIEW.distance);
    this.camera.lookAt(0, PREVIEW.lookAtHeight, 0);
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
    sun.position.set(2.5, 4, 4);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x77736a, 1.3), sun);
    this.isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
    addEventListener('resize', () => this.#resizePreview());
  }

  #rebuildFigure() {
    this.figure?.group.removeFromParent();
    this.figure = buildPerson(this.scene, lookFrom(this.choices));
  }

  #resizePreview() {
    const { clientWidth, clientHeight } = this.canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
  }

  #renderPreview(time) {
    if (this.creatorView.hidden) return;
    this.figure.group.rotation.y = this.isStill ? 0.35 : Math.sin(time * PREVIEW.swingSpeed) * PREVIEW.swing;
    this.renderer.render(this.scene, this.camera);
  }
}
