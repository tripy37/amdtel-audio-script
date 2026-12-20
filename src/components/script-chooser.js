import { LitElement, html, css } from 'lit';

/**
 * Lists catalog scripts with search, and the scripts the user is auditioning for.
 * Emits `open-script` and `subscription-change` with `detail.script` (a catalog entry).
 */
export class ScriptChooser extends LitElement {
  static properties = {
    scripts: { attribute: false },
    subscribed: { attribute: false },
    error: { type: String },
    query: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      font-family: var(--font-sans);
      color: var(--text-1);
    }

    h2 {
      font-size: var(--font-size-2);
      margin-block: var(--size-5) var(--size-2);
    }

    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--size-2);
    }

    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--size-2) var(--size-3);
      padding: var(--size-3);
      background: var(--surface-2);
      border: 1px solid var(--surface-3);
      border-radius: var(--radius-2);
    }

    .meta {
      flex: 1;
      min-width: 10rem;
    }

    .author,
    .empty {
      color: var(--text-2);
      font-size: var(--font-size-0);
    }

    .error {
      color: var(--red-9);
    }

    input[type='search'] {
      font: inherit;
      width: 100%;
      max-width: 24rem;
      padding: var(--size-2) var(--size-3);
      color: var(--text-1);
      background: var(--surface-2);
      border: 1px solid var(--surface-3);
      border-radius: var(--radius-2);
    }

    button {
      font: inherit;
      padding: var(--size-1) var(--size-3);
      color: var(--text-1);
      background: var(--surface-1);
      border: 1px solid var(--surface-3);
      border-radius: var(--radius-2);
      cursor: pointer;
    }

    button.primary {
      color: var(--gray-0);
      background: var(--indigo-7);
      border-color: transparent;
    }
  `;

  constructor() {
    super();
    this.scripts = [];
    this.subscribed = [];
    this.error = '';
    this.query = '';
  }

  #matches(entry) {
    const query = this.query.trim().toLowerCase();
    if (!query) return true;
    return `${entry.title} ${entry.Author ?? ''}`.toLowerCase().includes(query);
  }

  #open(entry) {
    this.dispatchEvent(new CustomEvent('open-script', { detail: { script: entry } }));
  }

  #toggleSubscription(entry) {
    const subscribed = !this.subscribed.includes(entry.script);
    this.dispatchEvent(new CustomEvent('subscription-change', { detail: { script: entry, subscribed } }));
  }

  #row(entry) {
    const subscribed = this.subscribed.includes(entry.script);
    return html`
      <li>
        <div class="meta">
          <strong>${entry.title}</strong>
          <div class="author">${entry.Author ?? ''}</div>
        </div>
        <button type="button" class="primary" @click=${() => this.#open(entry)}>Open</button>
        <button type="button" @click=${() => this.#toggleSubscription(entry)}>
          ${subscribed ? 'Unsubscribe' : 'Subscribe'}
        </button>
      </li>
    `;
  }

  render() {
    const mine = this.scripts.filter((entry) => this.subscribed.includes(entry.script));
    const available = this.scripts.filter((entry) => this.#matches(entry));

    return html`
      ${this.error ? html`<p class="error" role="alert">Could not load scripts: ${this.error}</p>` : ''}
      <section>
        <h2>My auditions</h2>
        ${mine.length
          ? html`<ul>${mine.map((entry) => this.#row(entry))}</ul>`
          : html`<p class="empty">Scripts you subscribe to appear here.</p>`}
      </section>
      <section>
        <h2>Available scripts</h2>
        <input
          type="search"
          placeholder="Search by title or author"
          aria-label="Search scripts"
          .value=${this.query}
          @input=${(event) => (this.query = event.target.value)}
        />
        ${available.length
          ? html`<ul>${available.map((entry) => this.#row(entry))}</ul>`
          : html`<p class="empty">No scripts match.</p>`}
      </section>
    `;
  }
}

customElements.define('script-chooser', ScriptChooser);
