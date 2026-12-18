import { LitElement, css, html } from 'lit';
import { takeStore } from '../lib/storage.js';

export class TakeList extends LitElement {
  static properties = {
    lineId: { type: String, attribute: 'line-id' },
    version: { type: Number },
    takes: { attribute: false, state: true },
    error: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      margin-top: var(--size-4);
    }

    h2 {
      font-size: var(--font-size-2);
      margin-block: 0 var(--size-2);
    }

    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--size-2);
    }

    li {
      display: grid;
      gap: var(--size-2);
      padding: var(--size-2);
      background: var(--surface-2);
      border-radius: var(--radius-2);
    }

    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--size-2);
    }

    audio {
      width: 100%;
    }

    button {
      font: inherit;
      padding: var(--size-1) var(--size-3);
      background: var(--surface-1);
      border: 1px solid var(--surface-4);
      border-radius: var(--radius-2);
      cursor: pointer;
    }

    .empty {
      color: var(--text-2);
    }

    .error {
      color: var(--red-9);
    }
  `;

  #urls = new Map();
  #requestId = 0;

  constructor() {
    super();
    this.lineId = null;
    this.version = 0;
    this.takes = [];
    this.error = '';
  }

  willUpdate(changed) {
    if (changed.has('lineId') || changed.has('version')) {
      this.#refresh();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#revokeUrls();
  }

  async #refresh() {
    const requestId = ++this.#requestId;
    if (!this.lineId) {
      this.#revokeUrls();
      this.takes = [];
      return;
    }

    try {
      const takes = await takeStore.getTakesForLine(this.lineId);
      if (requestId !== this.#requestId) return;

      this.#revokeUrls();
      for (const take of takes) {
        this.#urls.set(take.id, URL.createObjectURL(take.blob));
      }
      this.takes = takes;
      this.error = '';
    } catch (err) {
      if (requestId === this.#requestId) {
        this.error = `Could not load takes: ${err.message}`;
      }
    }
  }

  async #delete(takeId) {
    try {
      await takeStore.deleteTake(takeId);
      await this.#refresh();
    } catch (err) {
      this.error = `Could not delete take: ${err.message}`;
    }
  }

  #revokeUrls() {
    for (const url of this.#urls.values()) {
      URL.revokeObjectURL(url);
    }
    this.#urls.clear();
  }

  #formatDuration(ms) {
    return ms ? ` · ${(ms / 1000).toFixed(1)}s` : '';
  }

  render() {
    if (this.takes.length === 0) {
      return html`
        <h2>Takes</h2>
        ${this.error ? html`<p class="error" role="alert">${this.error}</p>` : ''}
        <p class="empty">${this.lineId ? 'No takes for this line yet.' : 'Select a spoken line to see its takes.'}</p>
      `;
    }

    return html`
      <h2>Takes</h2>
      ${this.error ? html`<p class="error" role="alert">${this.error}</p>` : ''}
      <ul>
        ${this.takes.map((take, index) => html`
          <li>
            <div class="row">
              <span>Take ${index + 1}${this.#formatDuration(take.durationMs)}</span>
              <button type="button" aria-label="Delete take ${index + 1}" @click=${() => this.#delete(take.id)}>
                Delete
              </button>
            </div>
            <audio controls preload="metadata" src=${this.#urls.get(take.id)}></audio>
          </li>
        `)}
      </ul>
    `;
  }
}

if (!customElements.get('take-list')) {
  customElements.define('take-list', TakeList);
}
