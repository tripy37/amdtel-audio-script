const KEY = 'subscribedScripts';

/** @returns {string[]} script URLs the user is auditioning for */
export function getSubscriptions() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function subscribe(scriptUrl) {
  const list = getSubscriptions();
  if (!list.includes(scriptUrl)) {
    localStorage.setItem(KEY, JSON.stringify([...list, scriptUrl]));
  }
}

export function unsubscribe(scriptUrl) {
  localStorage.setItem(KEY, JSON.stringify(getSubscriptions().filter((url) => url !== scriptUrl)));
}
