import { LitElement, css, html } from 'lit';

export class ScriptView extends LitElement {
  static properties = {
    lines: { attribute: false },
    currentLineId: { type: String, attribute: 'current-line-id' },
  };

  static styles = css`
    :host {
      display: block;
    }

    .lines {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--size-2);
      max-height: 70vh;
      overflow-y: auto;
    }

    .line {
      display: grid;
      gap: var(--size-1);
      width: 100%;
      padding: var(--size-3);
      font: inherit;
      text-align: start;
      color: var(--text-1);
      background: var(--surface-2);
      border: 1px solid var(--surface-3);
      border-radius: var(--radius-2);
      cursor: pointer;
    }

    .line.direction {
      color: var(--text-2);
      font-style: italic;
      background: transparent;
      border-style: dashed;
    }

    .line.current {
      background: var(--surface-1);
      border-color: var(--blue-7);
      box-shadow: var(--shadow-2);
    }

    .line:focus-visible {
      outline: 2px solid var(--blue-7);
      outline-offset: 2px;
    }

    .speaker {
      font-weight: var(--font-weight-6);
      color: var(--blue-7);
    }

    .controls {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--size-3);
      margin-top: var(--size-3);
    }

    .controls button {
      padding: var(--size-2) var(--size-4);
      color: var(--text-1);
      background: var(--surface-2);
      border: 1px solid var(--surface-3);
      border-radius: var(--radius-2);
      cursor: pointer;
    }

    .controls button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .progress {
      font-size: var(--font-size-1);
      color: var(--text-2);
    }

    .empty {
      padding: var(--size-5);
      text-align: center;
      color: var(--text-2);
      font-style: italic;
    }
  `;

  constructor() {
    super();
    this.lines = [];
    this.currentLineId = null;
  }

  updated() {
    this.renderRoot.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  #currentIndex() {
    return Math.max(0, this.lines.findIndex((line) => line.id === this.currentLineId));
  }

  #select(index) {
    if (this.lines.length === 0) return;
    const clamped = Math.min(this.lines.length - 1, Math.max(0, index));
    const line = this.lines[clamped];
    this.currentLineId = line.id;
    this.dispatchEvent(new CustomEvent('line-change', {
      detail: { lineId: line.id, line, index: clamped },
      bubbles: true,
      composed: true,
    }));
  }

  #onKeydown(event) {
    const current = this.#currentIndex();
    const moves = {
      ArrowDown: current + 1,
      ArrowUp: current - 1,
      Home: 0,
      End: this.lines.length - 1,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    this.#select(moves[event.key]);
  }

  render() {
    if (this.lines.length === 0) {
      return html`<p class="empty">No lines to show.</p>`;
    }

    const current = this.#currentIndex();
    const isLast = current === this.lines.length - 1;

    return html`
      <ol
        class="lines"
        aria-label="Script lines"
        @keydown=${(event) => this.#onKeydown(event)}
      >
        ${this.lines.map((line, index) => {
          const isCurrent = index === current;
          return html`
            <li>
              <button
                type="button"
                class="line ${line.type} ${isCurrent ? 'current' : ''}"
                aria-current=${isCurrent ? 'true' : 'false'}
                @click=${() => this.#select(index)}
              >
                ${line.type === 'speech'
                  ? html`<span class="speaker">${line.speakers.join(' & ')}</span>`
                  : ''}
                <span class="text">${line.text}</span>
              </button>
            </li>
          `;
        })}
      </ol>
      <nav class="controls">
        <button type="button" ?disabled=${current === 0} @click=${() => this.#select(current - 1)}>
          ← Previous
        </button>
        <span class="progress">Line ${current + 1} of ${this.lines.length}</span>
        <button type="button" ?disabled=${isLast} @click=${() => this.#select(current + 1)}>
          Next →
        </button>
      </nav>
    `;
  }
}

if (!customElements.get('script-view')) {
  customElements.define('script-view', ScriptView);
}
