import { LitElement, css, html } from 'lit';
import { takeStore } from '../lib/storage.js';
import { assembleTakes } from '../lib/audio-assembly.js';

export class DirectorAssembly extends LitElement {
  static properties = {
    lines: { attribute: false },
    filePrefix: { type: String, attribute: 'file-prefix' },
    groups: { attribute: false, state: true },
    busy: { type: Boolean, state: true },
    error: { type: String, state: true },
  };

  static styles = css`
    :host {
      display: block;
      color: var(--text-1);
    }

    ol,
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }

    .group {
      padding: var(--size-3);
      margin-bottom: var(--size-3);
      background: var(--surface-2);
      border: 1px solid var(--surface-3);
      border-radius: var(--radius-2);
    }

    .line-text {
      margin: var(--size-1) 0 var(--size-2);
    }

    .speaker {
      font-weight: var(--font-weight-6);
      color: var(--blue-7);
    }

    .take {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--size-2);
      padding: var(--size-1) 0;
    }

    .take audio {
      height: 32px;
    }

    .take-date {
      font-size: var(--font-size-0);
      color: var(--text-2);
    }

    .footer {
      display: flex;
      align-items: center;
      gap: var(--size-3);
      margin-top: var(--size-4);
    }

    button {
      padding: var(--size-2) var(--size-4);
      font: inherit;
      color: var(--text-1);
      background: var(--surface-3);
      border: 1px solid var(--surface-4);
      border-radius: var(--radius-2);
      cursor: pointer;
    }

    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .note,
    .empty {
      color: var(--text-2);
      font-style: italic;
    }

    .error {
      margin-top: var(--size-2);
      padding: var(--size-2);
      color: var(--red-9);
      background: var(--red-2);
      border-radius: var(--radius-2);
    }
  `;

  #urls = new Map();

  constructor() {
    super();
    this.lines = [];
    this.filePrefix = 'script';
    this.groups = [];
    this.busy = false;
    this.error = '';
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#revokeUrls();
  }

  updated(changed) {
    if (changed.has('lines')) {
      this.#refresh();
    }
  }

  async #refresh() {
    const takes = await takeStore.getAllTakes();
    const byLine = new Map();
    for (const take of takes) {
      if (!byLine.has(take.lineId)) byLine.set(take.lineId, []);
      byLine.get(take.lineId).push(take);
    }

    this.#revokeUrls();
    for (const take of takes) {
      this.#urls.set(take.id, URL.createObjectURL(take.blob));
    }

    this.groups = this.lines
      .filter((line) => byLine.has(line.id))
      .map((line) => ({
        line,
        takes: byLine.get(line.id).sort((a, b) => a.createdAt - b.createdAt),
      }));
  }

  #revokeUrls() {
    for (const url of this.#urls.values()) URL.revokeObjectURL(url);
    this.#urls.clear();
  }

  async #setPreferred(takeId) {
    await takeStore.markPreferred(takeId);
    await this.#refresh();
  }

  async #deleteTake(takeId) {
    await takeStore.deleteTake(takeId);
    await this.#refresh();
  }

  #preferredTakes() {
    return this.groups
      .map((group) => group.takes.find((take) => take.preferred))
      .filter(Boolean);
  }

  async #download() {
    const takes = this.#preferredTakes();
    if (takes.length === 0) {
      this.error = 'Pick a preferred take for at least one line.';
      return;
    }

    this.busy = true;
    this.error = '';
    try {
      const wav = await assembleTakes(takes);
      const url = URL.createObjectURL(wav);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${this.filePrefix}-rough-table-read.wav`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      this.error = `Assembly failed: ${err.message}`;
    } finally {
      this.busy = false;
    }
  }

  #renderTake(group, take) {
    return html`
      <li class="take">
        <label>
          <input
            type="radio"
            name="preferred-${group.line.id}"
            .checked=${take.preferred}
            @change=${() => this.#setPreferred(take.id)}
          />
          Preferred
        </label>
        <audio controls preload="metadata" src=${this.#urls.get(take.id) ?? ''}></audio>
        <span class="take-date">${new Date(take.createdAt).toLocaleString()}</span>
        <button type="button" @click=${() => this.#deleteTake(take.id)}>Delete</button>
      </li>
    `;
  }

  render() {
    if (this.groups.length === 0) {
      return html`<p class="empty">No takes recorded yet.</p>`;
    }

    const picked = this.#preferredTakes().length;
    const skipped = this.groups.length - picked;

    return html`
      <ol>
        ${this.groups.map((group) => html`
          <li class="group">
            <div>
              ${group.line.speakers.length
                ? html`<span class="speaker">${group.line.speakers.join(' & ')}</span>`
                : html`<em>Direction</em>`}
            </div>
            <p class="line-text">${group.line.text}</p>
            <ul>
              ${group.takes.map((take) => this.#renderTake(group, take))}
            </ul>
          </li>
        `)}
      </ol>

      <div class="footer">
        <button type="button" ?disabled=${this.busy || picked === 0} @click=${() => this.#download()}>
          ${this.busy ? 'Assembling…' : 'Download rough table read'}
        </button>
        <span class="note">
          ${picked} line(s) selected${skipped > 0 ? `, ${skipped} without a preferred take will be skipped` : ''}
        </span>
      </div>

      ${this.error ? html`<div class="error" role="alert">${this.error}</div>` : ''}
    `;
  }
}

if (!customElements.get('director-assembly')) {
  customElements.define('director-assembly', DirectorAssembly);
}
