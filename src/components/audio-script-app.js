import { LitElement, html, css } from 'lit';
import { loadFirstScript } from '../lib/load-script.js';
import './script-view.js';
import './line-recorder.js';
import './take-list.js';

export class AudioScriptApp extends LitElement {
  static properties = {
    script: { attribute: false, state: true },
    lines: { attribute: false, state: true },
    currentLineId: { state: true },
    status: { state: true },
    error: { state: true },
    notice: { state: true },
    characters: { state: true },
    characterFilter: { state: true },
    takesVersion: { state: true },
    currentActIndex: { state: true },
    currentSceneIndex: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      min-height: 100vh;
      padding: var(--size-4);
      font-family: var(--font-sans);
      color: var(--text-1);
      background: var(--surface-1);
    }

    h1 {
      font-size: var(--font-size-fluid-2);
      margin-block: 0 var(--size-2);
    }

    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 20rem);
      gap: var(--size-4);
      align-items: start;
    }

    @media (max-width: 800px) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    .status {
      color: var(--text-2);
      font-style: italic;
    }

    .status.error {
      color: var(--red-9);
      font-style: normal;
    }

    .notice {
      color: var(--text-2);
    }

    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: var(--size-3);
      margin-block-end: var(--size-3);
    }

    .filter {
      display: inline-flex;
      align-items: center;
      gap: var(--size-2);
    }

    select {
      font: inherit;
      padding: var(--size-1) var(--size-2);
      color: var(--text-1);
      background: var(--surface-2);
      border: 1px solid var(--surface-3);
      border-radius: var(--radius-2);
    }
  `;

  constructor() {
    super();
    this.script = null;
    this.lines = [];
    this.currentLineId = null;
    this.status = 'loading';
    this.error = '';
    this.notice = '';
    this.characters = [];
    this.characterFilter = '';
    this.takesVersion = 0;
    this.currentActIndex = 0;
    this.currentSceneIndex = 0;
  }

  firstUpdated() {
    this.#loadScript();
  }

  async #loadScript() {
    try {
      const script = await loadFirstScript();
      this.script = script;
      this.lines = script.getAllLines();
      this.characters = [...new Set(this.lines.filter((line) => line.type === 'speech').flatMap((line) => line.speakers))].sort();
      const first = this.lines[0];
      this.currentActIndex = first?.actIndex ?? 0;
      this.currentSceneIndex = first?.sceneIndex ?? 0;
      this.currentLineId = first?.id ?? null;
      this.status = 'ready';
    } catch (err) {
      this.error = err.message;
      this.status = 'error';
    }
  }

  #onLineChange(line) {
    this.currentLineId = line.id;
    this.currentActIndex = line.actIndex;
    this.currentSceneIndex = line.sceneIndex;
    this.notice = '';
  }

  #visibleLines() {
    const lines = this.characterFilter
      ? this.script.getLinesForCharacter(this.characterFilter)
      : this.script.getAllLines();
    return lines.filter(
      (line) => line.actIndex === this.currentActIndex && line.sceneIndex === this.currentSceneIndex,
    );
  }

  #jumpToSceneStart() {
    this.currentLineId = this.#visibleLines()[0]?.id ?? null;
    this.notice = '';
  }

  #onActChange(actIndex) {
    this.currentActIndex = actIndex;
    this.currentSceneIndex = 0;
    this.#jumpToSceneStart();
  }

  #onSceneChange(sceneIndex) {
    this.currentSceneIndex = sceneIndex;
    this.#jumpToSceneStart();
  }

  #onCharacterChange(name) {
    this.characterFilter = name;
    this.#jumpToSceneStart();
  }

  #renderBody(current) {
    if (this.status === 'loading') {
      return html`<p class="status">Loading script…</p>`;
    }
    if (this.status === 'error') {
      return html`<p class="status error" role="alert">Could not load script: ${this.error}</p>`;
    }

    const takeLineId = current?.type === 'speech' ? current.id : null;
    const scenes = this.script.acts[this.currentActIndex]?.scenes ?? [];
    return html`
      <div class="filters">
        <label class="filter">
          Act
          <select @change=${(event) => this.#onActChange(Number(event.target.value))}>
            ${this.script.acts.map((act, index) => html`
              <option value=${index} ?selected=${index === this.currentActIndex}>${act.name}</option>
            `)}
          </select>
        </label>
        <label class="filter">
          Scene
          <select @change=${(event) => this.#onSceneChange(Number(event.target.value))}>
            ${scenes.map((scene, index) => html`
              <option value=${index} ?selected=${index === this.currentSceneIndex}>
                ${scene.name || scene.title || `Scene ${index + 1}`}
              </option>
            `)}
          </select>
        </label>
        <label class="filter">
          Character
          <select @change=${(event) => this.#onCharacterChange(event.target.value)}>
            <option value="" ?selected=${this.characterFilter === ''}>All</option>
            ${this.characters.map(
              (name) => html`<option value=${name} ?selected=${name === this.characterFilter}>${name}</option>`,
            )}
          </select>
        </label>
      </div>
      <div class="layout">
        <script-view
          .lines=${this.#visibleLines()}
          .currentLineId=${this.currentLineId}
          @line-change=${(event) => this.#onLineChange(event.detail.line)}
        ></script-view>
        <aside>
          <line-recorder
            .lineId=${takeLineId}
            @take-saved=${() => { this.notice = 'Take saved.'; this.takesVersion += 1; }}
          ></line-recorder>
          <take-list .lineId=${takeLineId} .version=${this.takesVersion}></take-list>
          ${this.notice ? html`<p class="notice">${this.notice}</p>` : ''}
        </aside>
      </div>
    `;
  }

  render() {
    const current = this.script?.getLineById(this.currentLineId) ?? null;
    return html`
      <header>
        <h1>${this.script?.title || 'Audio Script'}</h1>
        <a href="/assembly">Director assembly</a>
      </header>
      ${this.#renderBody(current)}
    `;
  }
}

customElements.define('audio-script-app', AudioScriptApp);
