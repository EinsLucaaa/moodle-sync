import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { api, onDownloadProgress } from "@/lib/api"
import { targetPath } from "@/lib/format"
import { t } from "@/lib/i18n"
import { notify, setDockProgress } from "@/lib/native"
import { getSettings } from "@/lib/settings"
import type { DownloadSummary, FileProgress, FlatFile } from "@/lib/types"

export interface DownloadJob {
  id: string
  accountId: string
  label: string
  files: FlatFile[]
  dest: string
  courseFolder: boolean
  sectionFolder: boolean
  state: "queued" | "running" | "done"
  progress: Record<string, FileProgress>
  summary?: DownloadSummary
  error?: string
}

export interface LogEntry {
  id: string
  at: number
  label: string
  files: number
  bytes: number
  dest: string
}

export type JobSpec = Pick<DownloadJob, "accountId" | "label" | "files" | "dest" | "courseFolder" | "sectionFolder">

const HISTORY_KEY = "moodle-sync.download-log"

function readLog(): LogEntry[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]") as LogEntry[]
  } catch {
    return []
  }
}

interface Ctx {
  jobs: DownloadJob[]
  log: LogEntry[]
  /** Anzahl laufender und wartender Aufträge. */
  pending: number
  enqueue: (spec: JobSpec) => void
  cancelRunning: () => void
  removeQueued: (id: string) => void
  retryFailed: (id: string) => void
  dismiss: (id: string) => void
  clearLog: () => void
}

const Context = createContext<Ctx | null>(null)

export const failedFiles = (j: DownloadJob) => j.files.filter((f) => j.progress[f.id]?.state === "error")

export function DownloadsProvider({
  children,
  onJobFinished,
}: {
  children: React.ReactNode
  /** Wird nach jedem Auftrag aufgerufen, z. B. um den Neu/Geändert-Status zu aktualisieren. */
  onJobFinished: (accountId: string) => void
}) {
  const [jobs, setJobs] = useState<DownloadJob[]>([])
  const [log, setLog] = useState<LogEntry[]>(readLog)
  const jobsRef = useRef<DownloadJob[]>([])
  const running = useRef(false)
  const pumpRef = useRef<() => void>(() => {})
  const finishedCb = useRef(onJobFinished)
  useEffect(() => {
    finishedCb.current = onJobFinished
  })

  const update = useCallback((fn: (prev: DownloadJob[]) => DownloadJob[]) => {
    jobsRef.current = fn(jobsRef.current)
    setJobs(jobsRef.current)
  }, [])

  useEffect(
    () =>
      onDownloadProgress((p) =>
        update((prev) => prev.map((j) => (j.state === "running" ? { ...j, progress: { ...j.progress, [p.id]: p } } : j))),
      ),
    [update],
  )

  const pump = useCallback(async () => {
    if (running.current) return
    const next = jobsRef.current.find((j) => j.state === "queued")
    if (!next) return
    running.current = true
    update((prev) => prev.map((j) => (j.id === next.id ? { ...j, state: "running" } : j)))

    let summary: DownloadSummary | undefined
    let error: string | undefined
    try {
      const items = next.files.map((f) => ({
        id: f.id,
        url: f.url,
        size: f.size,
        modified: f.modified,
        stale: f.status === "updated",
        isLink: !!f.isLink,
        path: targetPath(f, { courseFolder: next.courseFolder, sectionFolder: next.sectionFolder }),
      }))
      summary = await api.download(next.accountId, next.dest, items, getSettings().parallel)
    } catch (e) {
      error = String(e)
    }

    const done = jobsRef.current.find((j) => j.id === next.id) ?? next
    const failed = done.files.filter((f) => done.progress[f.id]?.state === "error").length
    if (summary && summary.downloaded + summary.skipped > 0) {
      const entry: LogEntry = {
        id: next.id,
        at: Date.now(),
        label: next.label,
        files: summary.downloaded + summary.skipped,
        bytes: summary.bytes,
        dest: next.dest,
      }
      setLog((prev) => {
        const out = [entry, ...prev].slice(0, 60)
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(out))
        } catch {
          // egal
        }
        return out
      })
    }
    // Aufträge ohne Fehler wandern nur in den Verlauf, fehlerhafte bleiben zum Wiederholen sichtbar.
    update((prev) =>
      failed > 0 || error
        ? prev.map((j) => (j.id === next.id ? { ...j, state: "done", summary, error } : j))
        : prev.filter((j) => j.id !== next.id),
    )
    finishedCb.current(next.accountId)
    running.current = false

    if (!jobsRef.current.some((j) => j.state === "queued")) {
      void setDockProgress(null)
      if (getSettings().notifications && summary) {
        void notify(t("Download abgeschlossen"), t("{downloaded} geladen, {skipped} übersprungen, {failed} fehlgeschlagen", { downloaded: summary.downloaded, skipped: summary.skipped, failed: summary.failed }))
      }
    }
    pumpRef.current()
  }, [update])

  useEffect(() => {
    pumpRef.current = () => void pump()
  }, [pump])

  const enqueue = useCallback(
    (spec: JobSpec) => {
      update((prev) => [...prev, { ...spec, id: crypto.randomUUID(), state: "queued", progress: {} }])
      void pump()
    },
    [update, pump],
  )

  // Fortschritt im Dock
  const current = jobs.find((j) => j.state === "running")
  const percent = useMemo(() => {
    if (!current) return null
    const done = current.files.filter((f) => ["done", "skipped", "error", "cancelled"].includes(current.progress[f.id]?.state ?? "")).length
    return current.files.length ? (done / current.files.length) * 100 : 0
  }, [current])
  useEffect(() => {
    if (percent !== null) void setDockProgress(percent)
  }, [percent])

  const value = useMemo<Ctx>(
    () => ({
      jobs,
      log,
      pending: jobs.filter((j) => j.state !== "done").length,
      enqueue,
      cancelRunning: () => void api.cancelDownload(),
      removeQueued: (id) => update((prev) => prev.filter((j) => !(j.id === id && j.state === "queued"))),
      retryFailed: (id) => {
        const job = jobsRef.current.find((j) => j.id === id)
        if (!job) return
        const files = failedFiles(job)
        update((prev) => prev.filter((j) => j.id !== id))
        if (files.length) enqueue({ ...job, files })
      },
      dismiss: (id) => update((prev) => prev.filter((j) => j.id !== id)),
      clearLog: () => {
        setLog([])
        try {
          localStorage.removeItem(HISTORY_KEY)
        } catch {
          // egal
        }
      },
    }),
    [jobs, log, enqueue, update],
  )

  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useDownloads() {
  const ctx = useContext(Context)
  if (!ctx) throw new Error("useDownloads braucht DownloadsProvider")
  return ctx
}
