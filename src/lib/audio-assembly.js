// Decoding at a fixed rate lets takes with different sample rates be joined.
const SAMPLE_RATE = 44100;

/**
 * Decodes the takes in order, joins them with silence between, and returns a WAV Blob.
 * Takes are decoded rather than byte-concatenated because WebM segments cannot be joined directly.
 * @param {{ blob: Blob }[]} takes
 * @param {{ gapSeconds?: number }} [options]
 * @returns {Promise<Blob>}
 */
export async function assembleTakes(takes, { gapSeconds = 0.5 } = {}) {
  if (takes.length === 0) throw new Error('No takes to assemble');

  const context = new AudioContext({ sampleRate: SAMPLE_RATE });
  try {
    const buffers = [];
    for (const take of takes) {
      buffers.push(await context.decodeAudioData(await take.blob.arrayBuffer()));
    }
    return encodeWav(concatenateBuffers(buffers, { gapSeconds }));
  } finally {
    await context.close();
  }
}

export function concatenateBuffers(buffers, { gapSeconds = 0.5 } = {}) {
  const gap = Math.round(gapSeconds * SAMPLE_RATE);
  const channels = Math.max(...buffers.map((buffer) => buffer.numberOfChannels));
  const length = buffers.reduce((sum, buffer) => sum + buffer.length, 0) + gap * (buffers.length - 1);
  const output = new AudioBuffer({ numberOfChannels: channels, length, sampleRate: SAMPLE_RATE });

  let offset = 0;
  for (const buffer of buffers) {
    for (let channel = 0; channel < channels; channel++) {
      // Mono sources are duplicated across all output channels.
      const source = buffer.getChannelData(Math.min(channel, buffer.numberOfChannels - 1));
      output.copyToChannel(source, channel, offset);
    }
    offset += buffer.length + gap;
  }
  return output;
}

/** Encodes an AudioBuffer as 16-bit PCM WAV. */
export function encodeWav(buffer) {
  const channels = buffer.numberOfChannels;
  const dataSize = buffer.length * channels * 2;
  const view = new DataView(new ArrayBuffer(44 + dataSize));

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const data = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  let offset = 44;
  for (let frame = 0; frame < buffer.length; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      const sample = Math.max(-1, Math.min(1, data[channel][frame]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([view], { type: 'audio/wav' });
}

function writeString(view, offset, text) {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}
