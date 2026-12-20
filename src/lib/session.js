// Local-only placeholder session. Not real authentication.
const LOGGED_IN_KEY = 'loggedIn';
const DISPLAY_NAME_KEY = 'displayName';
const ROLE_KEY = 'role';

export const ROLES = ['actor', 'director'];

export function isSignedIn() {
  return localStorage.getItem(LOGGED_IN_KEY) === 'true';
}

export function getDisplayName() {
  return localStorage.getItem(DISPLAY_NAME_KEY) || '';
}

export function getRole() {
  const role = localStorage.getItem(ROLE_KEY);
  return ROLES.includes(role) ? role : 'actor';
}

export function isDirector() {
  return isSignedIn() && getRole() === 'director';
}

export function signIn(displayName = '', role = 'actor') {
  localStorage.setItem(LOGGED_IN_KEY, 'true');
  localStorage.setItem(ROLE_KEY, ROLES.includes(role) ? role : 'actor');
  const name = displayName.trim();
  if (name) {
    localStorage.setItem(DISPLAY_NAME_KEY, name);
  } else {
    localStorage.removeItem(DISPLAY_NAME_KEY);
  }
}

export function signOut() {
  localStorage.removeItem(LOGGED_IN_KEY);
  localStorage.removeItem(DISPLAY_NAME_KEY);
  localStorage.removeItem(ROLE_KEY);
}
