import { useSyncExternalStore } from "react"

export interface Settings {
  /** Index automatisch auffrischen, wenn er älter ist als so viele Stunden (0 = nie). */
  autoSyncHours: number
  /** Gleichzeitige Downloads (1–8). */
  parallel: number
  /** Systembenachrichtigung nach Abschluss. */
  notifications: boolean
  /** Oberflächensprache; "auto" folgt dem System. */
  language: "auto" | "de" | "en"
  /** Beim Start nach App-Updates suchen. */
  autoUpdate: boolean
}

const KEY = "moodle-sync.settings"
const DEFAULTS: Settings = { autoSyncHours: 6, parallel: 4, notifications: true, language: "auto", autoUpdate: true }

let cache: Settings | null = null
const listeners = new Set<() => void>()

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) }
  } catch {
    // localStorage nicht verfügbar
  }
  return DEFAULTS
}

export function getSettings(): Settings {
  return (cache ??= load())
}

export function updateSettings(patch: Partial<Settings>) {
  cache = { ...getSettings(), ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    // egal
  }
  listeners.forEach((l) => l())
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    getSettings,
    () => DEFAULTS,
  )
}
