import { LitElement, css, html } from 'lit';
import { takeStore } from '../lib/storage.js';

const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

export class LineRecorder extends LitElement {
  static properties = {
    lineId: { type: String, attribute: 'line-id' },
    isRecording: { type: Boolean, state: true },
    level: { type: Number, state: true },
    elapsedMs: { type: Number, state: true },
    error: { type: String, state: true },
  };

  static styles = css`
    :host {
      display: block;
      padding: var(--size-4);
      background: var(--surface-2);
      border-radius: var(--radius-2);
    }

    .record-button {
      padding: var(--size-3) var(--size-6);
      font: inherit;
      font-weight: var(--font-weight-6);
      color: white;
      background: var(--red-6);
      border: none;
      border-radius: var(--radius-2);
      cursor: pointer;
    }

    .record-button:disabled {
      background: var(--surface-3);
      cursor: not-allowed;
    }

    .record-button.stop {
      background: var(--red-9);
    }

    .status {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--size-2);
      margin-top: var(--size-3);
      color: var(--text-2);
    }

    .time {
      font-family: var(--font-mono);
      font-size: var(--font-size-3);
      color: var(--text-1);
    }

    .meter {
      width: 100%;
      height: 4px;
      background: var(--surface-3);
      border-radius: var(--radius-1);
      overflow: hidden;
    }

    .meter-bar {
      height: 100%;
      background: var(--green-6);
    }

    .error {
      margin-top: var(--size-2);
      padding: var(--size-2);
      color: var(--red-9);
      background: var(--red-2);
      border-radius: var(--radius-2);
    }
  `;

  #stream = null;
  #recorder = null;
  #audioContext = null;
  #frameId = 0;
  #timerId = 0;
  #startedAt = 0;
  #lineId = null;
  #starting = false;

  constructor() {
    super();
    this.lineId = null;
    this.isRecording = false;
    this.level = 0;
    this.elapsedMs = 0;
    this.error = '';
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.stop();
  }

  async start() {
    if (this.isRecording || this.#starting) return;
    if (!this.lineId) {
      this.error = 'Select a line before recording.';
      return;
    }

    this.#starting = true;
    this.error = '';
    try {
      this.#stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      this.error = `Microphone access failed: ${err.message}`;
      return;
    } finally {
      this.#starting = false;
    }

    // The take belongs to the line that was active when recording started.
    this.#lineId = this.lineId;
    const mimeType = MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type));
    const chunks = [];
    const recorder = new MediaRecorder(this.#stream, mimeType ? { mimeType } : undefined);
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => this.#saveTake(recorder, chunks);
    this.#recorder = recorder;

    this.#startMeter(this.#stream);
    this.#startedAt = performance.now();
    this.#timerId = setInterval(() => {
      this.elapsedMs = performance.now() - this.#startedAt;
    }, 100);
    this.#recorder.start(100);
    this.isRecording = true;
  }

  stop() {
    if (this.#recorder?.state === 'recording') {
      this.#recorder.requestData();
      this.#recorder.stop();
    }
    this.isRecording = false;
    clearInterval(this.#timerId);
  }

  async #saveTake(recorder, chunks) {
    const blob = new Blob(chunks, { type: recorder.mimeType });
    const durationMs = Math.round(performance.now() - this.#startedAt);
    this.#teardown();

    if (blob.size === 0) {
      this.error = 'Recording was empty.';
      return;
    }

    try {
      const take = await takeStore.saveTake({ lineId: this.#lineId, blob, durationMs });
      this.dispatchEvent(new CustomEvent('take-saved', {
        detail: { take },
        bubbles: true,
        composed: true,
      }));
    } catch (err) {
      this.error = `Could not save take: ${err.message}`;
    }
  }

  #teardown() {
    cancelAnimationFrame(this.#frameId);
    clearInterval(this.#timerId);
    this.#stream?.getTracks().forEach((track) => track.stop());
    this.#audioContext?.close();
    this.#stream = null;
    this.#recorder = null;
    this.#audioContext = null;
    this.level = 0;
    this.elapsedMs = 0;
  }

  #startMeter(stream) {
    this.#audioContext = new AudioContext();
    const analyser = this.#audioContext.createAnalyser();
    analyser.fftSize = 256;
    this.#audioContext.createMediaStreamSource(stream).connect(analyser);

    const samples = new Uint8Array(analyser.fftSize);
    const tick = () => {
      analyser.getByteTimeDomainData(samples);
      let sumSquares = 0;
      for (const sample of samples) {
        const value = (sample - 128) / 128;
        sumSquares += value * value;
      }
      // RMS of speech is small; scale up for display.
      this.level = Math.min(1, Math.sqrt(sumSquares / samples.length) * 4);
      this.#frameId = requestAnimationFrame(tick);
    };
    tick();
  }

  #formatTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    const tenths = Math.floor((ms % 1000) / 100);
    return `${minutes}:${seconds}.${tenths}`;
  }

  #toggle() {
    if (this.isRecording) {
      this.stop();
    } else {
      this.start();
    }
  }

  render() {
    return html`
      <button
        type="button"
        class="record-button ${this.isRecording ? 'stop' : ''}"
        ?disabled=${!this.lineId && !this.isRecording}
        @click=${() => this.#toggle()}
      >
        ${this.isRecording ? 'Stop' : 'Record'}
      </button>

      <div class="status" aria-live="polite">
        ${this.isRecording ? html`
          <span class="time">${this.#formatTime(this.elapsedMs)}</span>
          <div class="meter" role="meter" min="0" max="1" value=${this.level.toFixed(2)}>
            <div class="meter-bar" style="width: ${Math.round(this.level * 100)}%"></div>
          </div>
        ` : html`<span>${this.lineId ? 'Ready' : 'No line selected'}</span>`}
      </div>

      ${this.error ? html`<div class="error" role="alert">${this.error}</div>` : ''}
    `;
  }
}

if (!customElements.get('line-recorder')) {
  customElements.define('line-recorder', LineRecorder);
}
