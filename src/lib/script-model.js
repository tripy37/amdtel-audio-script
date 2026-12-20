const DIRECTION_CHARACTER = 'sd';

/**
 * @typedef {'speech' | 'direction'} LineType
 *
 * @typedef {Object} ScriptLine
 * @property {string} id
 * @property {LineType} type
 * @property {string[]} speakers
 * @property {string} text
 * @property {number} actIndex
 * @property {number} sceneIndex
 */

export class ScriptModel {
  #title;
  #acts;
  #lines;
  #linesById;

  /**
   * @param {string} title
   * @param {{ name: string, scenes: { name: string, title: string, description: string, lines: ScriptLine[] }[] }[]} acts
   */
  constructor(title, acts) {
    this.#title = title;
    this.#acts = acts;
    this.#lines = acts.flatMap((act) => act.scenes.flatMap((scene) => scene.lines));
    this.#linesById = new Map();

    for (const line of this.#lines) {
      if (this.#linesById.has(line.id)) {
        throw new Error(`Duplicate lineId: ${line.id}`);
      }
      this.#linesById.set(line.id, line);
    }
  }

  get title() {
    return this.#title;
  }

  get acts() {
    return this.#acts;
  }

  /** Returns speech and stage directions in script order. */
  getAllLines() {
    return [...this.#lines];
  }

  /** Returns spoken lines only, where the character is one of the speakers. */
  getLinesForCharacter(name) {
    const key = name.trim();
    return this.#lines.filter((line) => line.type === 'speech' && line.speakers.includes(key));
  }

  /** @returns {ScriptLine | null} */
  getLineById(id) {
    return this.#linesById.get(id) ?? null;
  }
}

/**
 * Builds a ScriptModel from the raw act → scene → dialogue JSON.
 * A dialogue entry's own `id` is used when present; otherwise the id is derived from its position.
 * @param {{ act: unknown[] }} raw
 * @param {string} [title]
 * @param {string} [idPrefix] prepended to every line id so takes stay unique per script
 * @returns {ScriptModel}
 */
export function createScriptModel(raw, title = '', idPrefix = '') {
  if (!raw || !Array.isArray(raw.act)) {
    throw new TypeError('Invalid script: expected an "act" array');
  }

  const acts = raw.act.map((act, actIndex) => ({
    name: act.name ?? `Act ${actIndex + 1}`,
    scenes: (act.scene ?? []).map((scene, sceneIndex) => ({
      name: scene.name ?? `Scene ${sceneIndex + 1}`,
      title: scene.title ?? '',
      description: scene.description ?? '',
      lines: parseDialogue(scene.dialogue ?? [], actIndex, sceneIndex, idPrefix),
    })),
  }));

  return new ScriptModel(title || raw.title || '', acts);
}

function parseDialogue(dialogue, actIndex, sceneIndex, idPrefix) {
  return dialogue.flatMap((entry, dialogueIndex) => {
    const baseId = `${idPrefix}${entry.id ?? `a${actIndex}-s${sceneIndex}-d${dialogueIndex}`}`;
    const position = { actIndex, sceneIndex };

    if (entry.character === DIRECTION_CHARACTER) {
      return [makeLine(baseId, 'direction', [], entry.lines, position)];
    }

    // Parallel arrays: a null entry means that character is on stage but not speaking.
    if (Array.isArray(entry.character) && Array.isArray(entry.lines)) {
      return entry.lines.flatMap((text, k) => {
        const speaker = entry.character[k];
        if (text == null || !speaker) return [];
        return [makeLine(`${baseId}.${k}`, 'speech', [speaker], text, position)];
      });
    }

    const speakers = Array.isArray(entry.character) ? entry.character : [entry.character];
    const text = Array.isArray(entry.lines) ? entry.lines.filter(Boolean).join(' ') : entry.lines;
    return [makeLine(baseId, 'speech', speakers, text, position)];
  });
}

function makeLine(id, type, speakers, text, { actIndex, sceneIndex }) {
  return {
    id,
    type,
    speakers: speakers.map((name) => String(name).trim()).filter(Boolean),
    text: String(text ?? '').trim(),
    actIndex,
    sceneIndex,
  };
}
