/** Hands the page back to the browser for a moment between two pieces of long work. */
export const breathe = () => new Promise((done) => setTimeout(done));

const STORE = 'sandjojo-kualitas';

/** What was measured on this device under the same `key`, or null. Private windows may refuse. */
export function recall(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    return saved?.key === key ? saved.value : null;
  } catch {
    return null;
  }
}

export function remember(key, value) {
  try {
    localStorage.setItem(STORE, JSON.stringify({ key, value }));
  } catch {
    // Nothing is lost but the time of the next measurement.
  }
}
