import { AlertTriangle, Check, FileStack, FolderOpen, Loader2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { btn, Card, PageHeader, Pill, SectionLabel } from "@/components/page"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api"
import { failedFiles, useDownloads, type DownloadJob, type LogEntry } from "@/lib/downloads"
import { courseAbbr, courseTone, fileCount, formatBytes, formatDay, formatTime } from "@/lib/format"
import { t } from "@/lib/i18n"
import { cn } from "cn"

const FINISHED = ["done", "skipped", "error", "cancelled"]

function jobBadge(job: DownloadJob) {
  const courseIds = new Set(job.files.map((x) => x.courseId))
  const f = job.files[0]
  return courseIds.size === 1 ? (
    <span aria-hidden className={cn("flex size-[46px] shrink-0 items-center justify-center rounded-[13px] text-sm font-extrabold", courseTone(f.courseId))}>
      {courseAbbr({ fullname: f.courseName, shortname: "" })}
    </span>
  ) : (
    <span aria-hidden className="flex size-[46px] shrink-0 items-center justify-center rounded-[13px] bg-muted text-sm font-extrabold text-muted-foreground">
      {courseIds.size}
    </span>
  )
}

async function exportForNotebook(setBusy: (b: boolean) => void) {
  const source = await api.pickFolder(t("Ordner mit deinen heruntergeladenen Kursen"))
  if (!source) return
  const out = await api.pickFolder(t("Zielordner für den Export"))
  if (!out) return
  setBusy(true)
  try {
    const r = await api.exportNotebook(source, out)
    toast.success(t("{merged} PDFs zusammengeführt", { merged: r.merged }), {
      description: t("{pdfs} PDFs gebündelt, {copied} weitere Dateien kopiert.", { pdfs: r.pdfs, copied: r.copied }),
      action: { label: t("Ordner öffnen"), onClick: () => void api.openFolder(out) },
    })
  } catch (e) {
    toast.error(t("Export fehlgeschlagen"), { description: String(e) })
  } finally {
    setBusy(false)
  }
}

export function DownloadsPage() {
  const [exporting, setExporting] = useState(false)
  const { jobs, log, cancelRunning, removeQueued, retryFailed, dismiss, clearLog } = useDownloads()
  const running = jobs.find((j) => j.state === "running")
  const queued = jobs.filter((j) => j.state === "queued")
  const failed = jobs.filter((j) => j.state === "done")

  const total = running ? running.files.reduce((s, f) => s + f.size, 0) : 0
  const received = running ? running.files.reduce((s, f) => s + (running.progress[f.id]?.received ?? 0), 0) : 0
  const finished = running ? running.files.filter((f) => FINISHED.includes(running.progress[f.id]?.state ?? "")).length : 0
  const percent = running && running.files.length ? Math.round((finished / running.files.length) * 100) : 0

  const days = new Map<string, LogEntry[]>()
  for (const e of log) {
    const k = formatDay(e.at)
    days.set(k, [...(days.get(k) ?? []), e])
  }

  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader
        title={t("Downloads")}
        subtitle={t("Läuft im Hintergrund, du kannst die App währenddessen weiter benutzen.")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className={btn} disabled={exporting} onClick={() => void exportForNotebook(setExporting)} title={t("Führt die PDFs pro Abschnitt zusammen, z. B. für NotebookLM")}>
              {exporting ? <Loader2 className="size-4 animate-spin" /> : <FileStack className="size-4" />}
              {t("Für NotebookLM exportieren")}
            </Button>
            <Button variant="outline" className={btn} disabled={log.length === 0} onClick={clearLog}>
              {t("Verlauf leeren")}
            </Button>
          </div>
        }
      />

      {running && (
        <section className="flex flex-col gap-3">
          <SectionLabel>{t("Läuft gerade")}</SectionLabel>
          <Card className="flex flex-col gap-4 px-6 py-[22px]">
            <div className="flex flex-wrap items-center gap-4">
              {jobBadge(running)}
              <div className="min-w-0 flex-[1_1_240px]">
                <p className="truncate text-[17px] font-extrabold">
                  {running.label} · {fileCount(running.files.length)}
                </p>
                <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                  {t("nach {dest}", { dest: running.dest })}
                  {running.sectionFolder && ` · ${t("mit Abschnittsordnern")}`}
                </p>
              </div>
              <Button variant="outline" className={cn(btn, "border-destructive/30 text-destructive hover:text-destructive")} onClick={cancelRunning}>
                {t("Abbrechen")}
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-[13px] font-semibold">
                <span>
                  {t("{received} von {total}", { received: formatBytes(received), total: formatBytes(total) })}
                </span>
                <span className="text-muted-foreground">
                  {t("{done} / {total} Dateien", { done: finished, total: running.files.length })} · {percent} %
                </span>
              </div>
              <div role="progressbar" aria-label={t("Gesamtfortschritt")} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
              </div>
            </div>
            <ul className="m-0 grid max-h-72 list-none grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-2 overflow-y-auto p-0">
              {running.files.map((f) => {
                const p = running.progress[f.id]
                const state = p?.state
                const pct = state === "done" || state === "skipped" ? 100 : p?.total ? Math.round((p.received / p.total) * 100) : 0
                return (
                  <li key={f.id} className="flex items-center gap-2.5 rounded-xl bg-muted/60 px-3 py-2.5" title={p?.error ?? undefined}>
                    {state === "done" || state === "skipped" ? (
                      <span role="img" aria-label={t("fertig")} className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                    ) : state === "error" ? (
                      <span role="img" aria-label={t("Fehler")} className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-destructive text-white">
                        <AlertTriangle className="size-3" />
                      </span>
                    ) : p ? (
                      <Loader2 role="img" aria-label={t("lädt")} className="size-[22px] shrink-0 animate-spin text-primary" />
                    ) : (
                      <span role="img" aria-label={t("wartet")} className="size-[22px] shrink-0 rounded-full border-2 border-dashed border-input" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">{f.name}</p>
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-border">
                        <div
                          className={cn("h-full", state === "error" ? "bg-destructive" : state === "done" || state === "skipped" ? "bg-emerald-500" : "bg-primary")}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <span className="w-14 text-right text-xs text-muted-foreground">{f.isLink ? t("Link") : formatBytes(f.size)}</span>
                  </li>
                )
              })}
            </ul>
          </Card>
        </section>
      )}

      {(queued.length > 0 || failed.length > 0) && (
        <div className="flex flex-wrap gap-4">
          {queued.length > 0 && (
            <section className="flex min-w-[min(100%,340px)] flex-[1_1_340px] flex-col gap-3">
              <SectionLabel>{t("Warteschlange")}</SectionLabel>
              {queued.map((j) => (
                <Card key={j.id} className="flex items-center gap-3.5 px-[18px] py-4">
                  {jobBadge(j)}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-bold">{j.label}</p>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      {fileCount(j.files.length)} · {formatBytes(j.files.reduce((s, f) => s + f.size, 0))}
                    </p>
                  </div>
                  <Pill tone="neutral">{t("Wartet")}</Pill>
                  <Button variant="ghost" className="h-10 rounded-xl px-3 text-muted-foreground" onClick={() => removeQueued(j.id)}>
                    {t("Entfernen")}
                  </Button>
                </Card>
              ))}
            </section>
          )}
          {failed.length > 0 && (
            <section className="flex min-w-[min(100%,340px)] flex-[1_1_340px] flex-col gap-3">
              <SectionLabel>{t("Fehlgeschlagen")}</SectionLabel>
              {failed.map((j) => {
                const files = failedFiles(j)
                const first = files[0]
                const reason = j.error ?? j.progress[first?.id]?.error ?? t("Unbekannter Fehler")
                return (
                  <Card key={j.id} className="flex flex-wrap items-center gap-3.5 border-destructive/30 bg-destructive/5 px-[18px] py-4">
                    <span aria-hidden className="flex size-[42px] shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                      <AlertTriangle className="size-5" />
                    </span>
                    <div className="min-w-40 flex-[1_1_160px]">
                      <p className="truncate text-[15px] font-bold">{files.length > 1 ? fileCount(files.length) : (first?.name ?? j.label)}</p>
                      <p className="mt-0.5 truncate text-[13px] text-destructive" title={reason}>
                        {j.label} · {reason}
                      </p>
                    </div>
                    {files.length > 0 && (
                      <Button variant="outline" className={btn} onClick={() => retryFailed(j.id)}>
                        {t("Erneut versuchen")}
                      </Button>
                    )}
                    <Button variant="ghost" className="h-10 rounded-xl px-3 text-muted-foreground" onClick={() => dismiss(j.id)}>
                      {t("Schließen")}
                    </Button>
                  </Card>
                )
              })}
            </section>
          )}
        </div>
      )}

      <section className="flex flex-col gap-3">
        <SectionLabel>{t("Verlauf")}</SectionLabel>
        {log.length === 0 ? (
          <Card className="px-6 py-10 text-center text-sm text-muted-foreground">
            {running || queued.length ? t("Abgeschlossene Downloads erscheinen hier.") : t("Noch keine Downloads. Wähle in einem Kurs Dateien aus und lade sie herunter.")}
          </Card>
        ) : (
          <Card className="px-[22px] py-1.5">
            {[...days.entries()].map(([day, items]) => (
              <div key={day} className="pb-1.5 pt-3">
                <p className="mb-1 text-[13px] font-bold text-muted-foreground">{day}</p>
                <ul className="m-0 list-none p-0">
                  {items.map((h) => (
                    <li key={h.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t py-2.5">
                      <span className="w-12 text-[13px] font-semibold text-muted-foreground">{formatTime(h.at)}</span>
                      <span className="min-w-40 flex-[1_1_200px] truncate text-sm font-bold">{h.label}</span>
                      <span className="w-40 text-[13px] text-muted-foreground">
                        {fileCount(h.files)} · {formatBytes(h.bytes)}
                      </span>
                      <span className="min-w-40 flex-[1_1_180px] truncate font-mono text-xs text-muted-foreground" title={h.dest}>
                        {h.dest}
                      </span>
                      <Button variant="outline" className="h-11 rounded-xl px-3.5 font-semibold" onClick={() => void api.openFolder(h.dest)}>
                        <FolderOpen /> {t("Ordner öffnen")}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  )
}
