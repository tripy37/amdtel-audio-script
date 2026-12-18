import { createScriptModel } from './script-model.js';

/** Loads the first script listed in /scriptsDB.json and returns its ScriptModel. */
export async function loadFirstScript() {
  const indexResponse = await fetch('/scriptsDB.json');
  if (!indexResponse.ok) throw new Error(`scriptsDB.json returned ${indexResponse.status}`);

  const list = await indexResponse.json();
  const first = Array.isArray(list) ? list[0] : undefined;
  if (!first?.script) throw new Error('scriptsDB.json lists no scripts');

  const scriptResponse = await fetch(first.script);
  if (!scriptResponse.ok) throw new Error(`script returned ${scriptResponse.status}`);

  return createScriptModel(await scriptResponse.json(), first.title);
}
