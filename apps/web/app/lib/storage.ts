// Values kept per device in localStorage, and per browser tab in sessionStorage.

// Storage can throw (private windows, blocked site data); whatever was being kept
// then just lasts until the page is closed.
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStored(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignore: see above.
  }
}

export function removeStored(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Ignore: there is nothing to remove.
  }
}

/** A value kept for the browser tab's session: a reload keeps it, a new tab starts without it. */
export function readSessionStored(key: string): string | null {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeSessionStored(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    // Ignore: see above.
  }
}
