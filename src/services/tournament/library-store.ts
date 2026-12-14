import { createDefaultLibrary, normalizeLibrary, type TournamentLibrary } from "./library"

const STORAGE_KEY = "wl-tournament-library-h5-v1"

function storage(): Storage | undefined {
  try {
    if (typeof window === "undefined" || !window.localStorage) return undefined
    return window.localStorage
  } catch {
    return undefined
  }
}

export function loadH5Library(): TournamentLibrary {
  const store = storage()
  if (!store) return createDefaultLibrary()
  try {
    const raw = store.getItem(STORAGE_KEY)
    if (!raw) return createDefaultLibrary()
    return normalizeLibrary(JSON.parse(raw))
  } catch {
    return createDefaultLibrary()
  }
}

export function saveH5Library(library: TournamentLibrary): boolean {
  const store = storage()
  if (!store) return false
  try {
    store.setItem(STORAGE_KEY, JSON.stringify({ ...library, updatedAt: Date.now() }))
    return true
  } catch {
    return false
  }
}
