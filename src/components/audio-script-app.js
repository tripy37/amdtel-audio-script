import { LitElement, html, css } from 'lit';

export class AudioScriptApp extends LitElement {
  static properties = {};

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

    code {
      font-family: var(--font-mono);
      background: var(--surface-2);
      padding: var(--size-1) var(--size-2);
      border-radius: var(--radius-1);
    }
  `;

  render() {
    return html`
      <header>
        <h1>Audio Script</h1>
        <p>Migration in progress. Reference implementation is in <code>src-ref/</code>.</p>
      </header>
    `;
  }
}

customElements.define('audio-script-app', AudioScriptApp);
