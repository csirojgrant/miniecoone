// Display choices kept in this browser only. If storage is blocked, they last until the page closes.

export function readPreference(name) {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}

export function savePreference(name, value) {
  try {
    localStorage.setItem(name, value);
  } catch {
    // Nothing to do: the choice still applies to the open page.
  }
}
