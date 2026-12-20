import { createScriptModel } from './script-model.js';

const INDEX_URL = '/scriptsDB.json';

/** Lists the catalog entries in /scriptsDB.json. */
export async function listScripts() {
  const response = await fetch(INDEX_URL);
  if (!response.ok) throw new Error(`scriptsDB.json returned ${response.status}`);

  const list = await response.json();
  if (!Array.isArray(list)) throw new Error('scriptsDB.json must be an array');
  return list.filter((entry) => entry?.script);
}

/** Stable key for a catalog entry, derived from its script file name. */
export function scriptId(entry) {
  return entry.script.split('/').pop().replace(/\.json$/i, '').replace(/[^\w-]+/g, '-').toLowerCase();
}

/** Fetches one catalog entry and returns its ScriptModel with per-script line ids. */
export async function loadScript(entry) {
  const response = await fetch(entry.script);
  if (!response.ok) throw new Error(`script returned ${response.status}`);

  return createScriptModel(await response.json(), entry.title, `${scriptId(entry)}:`);
}

/** Loads the first script listed in /scriptsDB.json. */
export async function loadFirstScript() {
  const [first] = await listScripts();
  if (!first) throw new Error('scriptsDB.json lists no scripts');
  return loadScript(first);
}
