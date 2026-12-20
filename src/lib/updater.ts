import { useSyncExternalStore } from "react"
import { isTauri } from "./api"
import { t } from "./i18n"

export type UpdateState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "uptodate" }
  | { status: "available"; version: string; notes?: string }
  | { status: "downloading"; version: string; percent: number | null }
  | { status: "error"; message: string }

let state: UpdateState = { status: "idle" }
let pending: import("@tauri-apps/plugin-updater").Update | null = null
const listeners = new Set<() => void>()

function set(next: UpdateState) {
  state = next
  listeners.forEach((l) => l())
}

export function useUpdater(): UpdateState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
    () => state,
  )
}

/** Fragt GitHub Releases nach einer neueren Version. Liefert die Version oder null. */
export async function checkForUpdate(): Promise<string | null> {
  if (state.status === "checking" || state.status === "downloading") return null
  if (!isTauri()) {
    set({ status: "uptodate" })
    return null
  }
  set({ status: "checking" })
  try {
    const { check } = await import("@tauri-apps/plugin-updater")
    // GitHub liefert Release-Dateien bei "Accept: application/json" mit 404 aus.
    const update = await check({ headers: { Accept: "application/octet-stream" } })
    if (!update) {
      pending = null
      set({ status: "uptodate" })
      return null
    }
    pending = update
    set({ status: "available", version: update.version, notes: update.body ?? undefined })
    return update.version
  } catch (e) {
    set({ status: "error", message: e instanceof Error ? e.message : String(e) })
    return null
  }
}

/** Lädt das Update, installiert es und startet die App neu. */
export async function installUpdate() {
  if (!pending) return
  const version = pending.version
  let total = 0
  let received = 0
  set({ status: "downloading", version, percent: null })
  try {
    await pending.downloadAndInstall((e) => {
      if (e.event === "Started") total = e.data.contentLength ?? 0
      if (e.event === "Progress") {
        received += e.data.chunkLength
        set({ status: "downloading", version, percent: total ? Math.min(99, Math.round((received / total) * 100)) : null })
      }
    })
    const { relaunch } = await import("@tauri-apps/plugin-process")
    await relaunch()
  } catch (e) {
    set({ status: "error", message: e instanceof Error ? e.message : t("Update fehlgeschlagen.") })
  }
}
