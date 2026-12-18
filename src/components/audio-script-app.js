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

    .filter {
      display: inline-flex;
      align-items: center;
      gap: var(--size-2);
      margin-block-end: var(--size-3);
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
      this.currentLineId = this.lines[0]?.id ?? null;
      this.status = 'ready';
    } catch (err) {
      this.error = err.message;
      this.status = 'error';
    }
  }

  #onLineChange(lineId) {
    this.currentLineId = lineId;
    this.notice = '';
  }

  #visibleLines() {
    return this.characterFilter ? this.script.getLinesForCharacter(this.characterFilter) : this.lines;
  }

  #onCharacterChange(name) {
    this.characterFilter = name;
    this.currentLineId = this.#visibleLines()[0]?.id ?? null;
    this.notice = '';
  }

  #renderBody(current) {
    if (this.status === 'loading') {
      return html`<p class="status">Loading script…</p>`;
    }
    if (this.status === 'error') {
      return html`<p class="status error" role="alert">Could not load script: ${this.error}</p>`;
    }

    const takeLineId = current?.type === 'speech' ? current.id : null;
    return html`
      <label class="filter">
        Character
        <select @change=${(event) => this.#onCharacterChange(event.target.value)}>
          <option value="" ?selected=${this.characterFilter === ''}>All</option>
          ${this.characters.map(
            (name) => html`<option value=${name} ?selected=${name === this.characterFilter}>${name}</option>`,
          )}
        </select>
      </label>
      <div class="layout">
        <script-view
          .lines=${this.#visibleLines()}
          .currentLineId=${this.currentLineId}
          @line-change=${(event) => this.#onLineChange(event.detail.lineId)}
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
