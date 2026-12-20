#!/usr/bin/env node
// Converts a Folger Shakespeare TEI XML file into the app's act → scene → dialogue JSON.
// Usage: node tools/convert-folger-xml.js <input.xml> [output.json]
// Without an output path the JSON is printed to stdout.

import { readFileSync, writeFileSync } from 'node:fs';

const STAGE_CHARACTER = 'sd';
const BREAKS = new Set(['l', 'p', 'lb', 'lg', 'sp', 'head', 'stage']);
const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

// Matches comments, CDATA, processing instructions, declarations, and tags (open, close, self-closing).
const TAG_PATTERN =
  /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
const ATTR_PATTERN = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

function main([input, output]) {
  if (!input) {
    throw new Error('Usage: node tools/convert-folger-xml.js <input.xml> [output.json]');
  }

  const script = convert(parseXml(readFileSync(input, 'utf8')));
  const total = script.act.reduce(
    (count, act) => count + act.scene.reduce((sum, scene) => sum + scene.dialogue.length, 0),
    0,
  );
  if (total === 0) {
    throw new Error('No <sp> or <stage> elements found; is this a Folger TEI file?');
  }

  const json = `${JSON.stringify(script, null, 2)}\n`;
  if (output) {
    writeFileSync(output, json);
  } else {
    process.stdout.write(json);
  }
}

/** Builds a minimal element tree: elements are { name, attrs, children }, text is a string. */
function parseXml(source) {
  const root = { name: '#document', attrs: {}, children: [] };
  const stack = [root];
  let cursor = 0;

  const addText = (raw) => {
    if (raw) stack.at(-1).children.push(decodeEntities(raw));
  };

  for (const match of source.matchAll(TAG_PATTERN)) {
    addText(source.slice(cursor, match.index));
    cursor = match.index + match[0].length;

    const [, cdata, closing, name, attrText, selfClosing] = match;
    if (cdata !== undefined) {
      stack.at(-1).children.push(cdata);
      continue;
    }
    if (name === undefined) continue;

    if (closing) {
      const index = stack.findLastIndex((element) => element.name === name);
      if (index > 0) stack.length = index;
      continue;
    }

    const element = { name, attrs: parseAttrs(attrText), children: [] };
    stack.at(-1).children.push(element);
    if (!selfClosing) stack.push(element);
  }
  addText(source.slice(cursor));

  return root;
}

function parseAttrs(text) {
  return Object.fromEntries(
    [...text.matchAll(ATTR_PATTERN)].map((match) => [match[1], decodeEntities(match[2] ?? match[3])]),
  );
}

function decodeEntities(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (entity, body) => {
    if (body[0] !== '#') return NAMED_ENTITIES[body] ?? entity;
    const isHex = body[1] === 'x' || body[1] === 'X';
    return String.fromCodePoint(isHex ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10));
  });
}

function convert(root) {
  const header = findFirst(root, 'teiHeader') ?? root;
  const titleNode = findFirst(header, 'title');
  const title = titleNode ? cleanText(textOf(titleNode)) : '';

  const body = findFirst(root, 'body') ?? root;
  const actNodes = topMost(body, isDivOf('act'));
  const act = actNodes.length
    ? actNodes.map((node, index) => ({
        name: headOf(node) || `Act ${index + 1}`,
        scene: buildScenes(node),
      }))
    : [{ name: 'Act 1', scene: buildScenes(body) }];

  return { title: title || 'Untitled', act };
}

function buildScenes(container) {
  const sceneNodes = topMost(container, isDivOf('scene'));
  if (sceneNodes.length === 0) {
    return [{ name: 'Scene 1', dialogue: collectDialogue(container) }];
  }
  return sceneNodes.map((node, index) => ({
    name: headOf(node) || `Scene ${index + 1}`,
    dialogue: collectDialogue(node),
  }));
}

function collectDialogue(node, out = []) {
  for (const child of node.children) {
    if (!isElement(child) || child.name === 'head') continue;
    if (child.name === 'sp') {
      collectSpeech(child, out);
    } else if (child.name === 'stage') {
      addEntry(out, STAGE_CHARACTER, textOf(child, ['note']));
    } else {
      collectDialogue(child, out);
    }
  }
  return out;
}

/** Emits one entry per contiguous run of speech, splitting at any nested stage direction. */
function collectSpeech(sp, out) {
  const character = speakerOf(sp);
  let buffer = '';
  const flush = () => {
    addEntry(out, character, buffer);
    buffer = '';
  };

  const walk = (node) => {
    for (const child of node.children) {
      if (!isElement(child)) {
        buffer += child;
      } else if (child.name === 'speaker' || child.name === 'note' || child.name === 'head') {
        continue;
      } else if (child.name === 'stage') {
        flush();
        addEntry(out, STAGE_CHARACTER, textOf(child, ['note']));
      } else {
        const spacer = BREAKS.has(child.name) ? ' ' : '';
        buffer += spacer;
        walk(child);
        buffer += spacer;
      }
    }
  };

  walk(sp);
  flush();
}

function speakerOf(sp) {
  const speaker = sp.children.find((child) => isElement(child) && child.name === 'speaker');
  const fromText = speaker ? cleanText(textOf(speaker)) : '';
  const fromWho = cleanText((sp.attrs.who ?? '').replace(/#/g, ' '));
  return fromText || fromWho || 'Unknown';
}

function addEntry(out, character, text) {
  const lines = cleanText(text);
  if (lines) out.push({ character, lines });
}

function headOf(node) {
  const head = node.children.find((child) => isElement(child) && child.name === 'head');
  return head ? cleanText(textOf(head)) : '';
}

function textOf(node, skip = []) {
  if (!isElement(node)) return node;
  if (skip.includes(node.name)) return '';
  const body = node.children.map((child) => textOf(child, skip)).join('');
  return BREAKS.has(node.name) ? ` ${body} ` : body;
}

function cleanText(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function isElement(node) {
  return typeof node !== 'string';
}

function isDivOf(type) {
  return (node) => /^div\d?$/.test(node.name) && node.attrs.type === type;
}

/** Returns the outermost matching elements, without descending into a match. */
function topMost(node, predicate, out = []) {
  for (const child of node.children) {
    if (!isElement(child)) continue;
    if (predicate(child)) out.push(child);
    else topMost(child, predicate, out);
  }
  return out;
}

function findFirst(node, name) {
  for (const child of node.children) {
    if (!isElement(child)) continue;
    if (child.name === name) return child;
    const found = findFirst(child, name);
    if (found) return found;
  }
  return null;
}

try {
  main(process.argv.slice(2));
} catch (err) {
  console.error(`convert-folger-xml: ${err.message}`);
  process.exit(1);
}
