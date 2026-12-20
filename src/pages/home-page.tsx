import { BookOpen, Check, Command as CommandIcon, Download, File as FileGlyph, FolderClosed, Loader2, RefreshCw, Search, TriangleAlert, WifiOff } from "lucide-react"
import { useMemo } from "react"
import { CourseBadge, type CourseInfo } from "@/components/course-grid"
import { FileIcon } from "@/components/file-icon"
import { btn, Card, PageHeader, Pill } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { courseCount, formatBytes, formatDay, formatRelative, formatTime } from "@/lib/format"
import { t } from "@/lib/i18n"
import type { Account, Course, FlatFile, History } from "@/lib/types"
import { cn } from "cn"

export function HomePage({
  account,
  syncedAt,
  syncing,
  syncError,
  courses,
  info,
  files,
  fileMap,
  history,
  onSearch,
  onSync,
  onDownload,
  onOpenCourse,
  onShowNew,
  onShowCourses,
  onShowDownloads,
  onShowFiles,
}: {
  account: Account | null
  syncedAt: number | null
  syncing: boolean
  syncError: string | null
  courses: Course[]
  info: Map<number, CourseInfo>
  /** Dateien der sichtbaren (nicht ausgeblendeten) Kurse. */
  files: FlatFile[]
  fileMap: Map<string, FlatFile>
  history: History
  onSearch: () => void
  onSync: () => void
  onDownload: (files: FlatFile[]) => void
  onOpenCourse: (id: number) => void
  onShowNew: () => void
  onShowCourses: () => void
  onShowDownloads: () => void
  onShowFiles: () => void
}) {
  const fresh = useMemo(() => files.filter((f) => f.status !== "synced"), [files])
  const freshSize = fresh.reduce((s, f) => s + f.size, 0)
  const localSize = files.reduce((s, f) => (f.status === "synced" ? s + f.size : s), 0)
  const freshCourses = useMemo(
    () =>
      courses
        .filter((c) => (info.get(c.id)?.newCount ?? 0) > 0)
        .sort((a, b) => (info.get(b.id)?.newCount ?? 0) - (info.get(a.id)?.newCount ?? 0)),
    [courses, info],
  )
  const broken = courses.filter((c) => c.error)
  const lastDownload = useMemo(() => Math.max(0, ...Object.values(history).map((h) => h.at)), [history])
  const recent = useMemo(
    () =>
      Object.entries(history)
        .sort((a, b) => b[1].at - a[1].at)
        .map(([id, h]) => ({ file: fileMap.get(id), at: h.at }))
        .filter((r): r is { file: FlatFile; at: number } => !!r.file)
        .slice(0, 5),
    [history, fileMap],
  )

  const lastDay = lastDownload > 0 ? formatDay(lastDownload) : ""
  const lastDownloadDay = lastDay === t("Heute") || lastDay === t("Gestern") ? lastDay.toLowerCase() : lastDay

  const stats = [
    { label: t("Kurse"), value: String(courses.length), icon: BookOpen, tone: "bg-accent text-primary" },
    { label: t("Dateien gesamt"), value: String(files.length), icon: FileGlyph, tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
    { label: t("Lokal gespeichert"), value: formatBytes(localSize), icon: FolderClosed, tone: "bg-violet-500/12 text-violet-700 dark:text-violet-300" },
  ]

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("Übersicht")}
        subtitle={
          <>
            <span aria-hidden className={cn("size-2 rounded-full", syncError ? "bg-destructive" : "bg-emerald-500")} />
            {account?.siteUrl.replace(/^https?:\/\//, "")}
            {syncedAt && <> · {t("Zuletzt synchronisiert {when}", { when: formatRelative(syncedAt) })}</>}
          </>
        }
        actions={
          <>
            <Button variant="outline" className={cn(btn, "text-muted-foreground")} onClick={onSearch}>
              <Search /> {t("Suchen")}
              <Kbd className="gap-0.5">
                <CommandIcon className="size-3" />K
              </Kbd>
            </Button>
            <Button className={btn} disabled={syncing} onClick={onSync}>
              {syncing ? <Loader2 className="animate-spin" /> : <RefreshCw />}
              {syncing ? t("Indexiere…") : t("Aktualisieren")}
            </Button>
          </>
        }
      />

      {syncError && (
        <Card className="flex flex-wrap items-center gap-4 border-destructive/30 bg-destructive/5 p-5" role="alert">
          <span className="flex size-12 items-center justify-center rounded-[14px] bg-destructive/10 text-destructive">
            <WifiOff className="size-6" />
          </span>
          <div className="min-w-0 flex-1 basis-72">
            <h2 className="text-lg font-extrabold">{t("Moodle ist gerade nicht erreichbar")}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{syncError} {t("Bereits geladene Dateien kannst du weiterhin öffnen.")}</p>
          </div>
          <Button className={btn} onClick={onSync} disabled={syncing}>
            {t("Erneut versuchen")}
          </Button>
        </Card>
      )}

      {broken.length > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3.5 rounded-[14px] border border-amber-500/40 bg-amber-500/10 py-3 pl-[18px] pr-3.5 text-amber-900 dark:text-amber-200"
        >
          <TriangleAlert className="size-5 shrink-0" />
          <p className="min-w-60 flex-1 text-sm">
            <strong>{broken.length === 1 ? t("„{name}“ konnte nicht gelesen werden.", { name: broken[0].fullname }) : t("{n} Kurse konnten nicht gelesen werden.", { n: broken.length })}</strong>{" "}
            {courses.length - broken.length > 0 && t("Die übrigen {n} Kurse sind aktuell.", { n: courses.length - broken.length })}
          </p>
          <Button variant="outline" className="h-11 rounded-xl border-amber-500/40 bg-transparent font-semibold" onClick={() => onOpenCourse(broken[0].id)}>
            {t("Details")}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-4">
        {fresh.length > 0 ? (
          <section className="relative flex min-w-[min(100%,440px)] flex-[2_1_440px] flex-col gap-4 overflow-hidden rounded-[22px] bg-primary p-7 text-primary-foreground">
            <div aria-hidden className="absolute -right-17 -top-20 size-65 rounded-full bg-white/8" />
            <div aria-hidden className="absolute -bottom-27 right-17 size-50 rounded-full bg-white/8" />
            <span className="relative text-xs font-bold uppercase tracking-widest text-white/75">{t("Seit deinem letzten Download")}</span>
            <h2 className="relative text-[40px] font-extrabold leading-[1.1] tracking-tight">
              {fresh.length === 1 ? t("1 neue Datei") : t("{n} neue Dateien", { n: fresh.length })}
              <br />
              {freshCourses.length === 1 ? t("in 1 Kurs") : t("in {n} Kursen", { n: freshCourses.length })}
            </h2>
            <p className="relative text-[15px] text-white/80">
              {formatBytes(freshSize)}
              {lastDownload > 0 && ` · ${t("letzter Download {when}", { when: lastDownloadDay })}`}
            </p>
            <div className="relative mt-1 flex flex-wrap gap-2.5">
              <Button className={cn(btn, "border-white bg-white text-primary hover:bg-white/90")} onClick={() => onDownload(fresh)}>
                <Download /> {t("Alles Neue laden")}
              </Button>
              <Button variant="outline" className={cn(btn, "border-white/55 bg-transparent text-white hover:bg-white/10 hover:text-white dark:bg-transparent")} onClick={onShowNew}>
                {t("Ansehen")}
              </Button>
            </div>
          </section>
        ) : (
          <Card className="flex min-w-[min(100%,440px)] flex-[2_1_440px] flex-col items-start justify-center gap-3 p-7">
            <span className="flex size-16 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
              <Check className="size-7" strokeWidth={2.4} />
            </span>
            <h2 className="text-[22px] font-extrabold">{t("Alles ist aktuell")}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("In deinen {n} Kursen gibt es nichts Neues.", { n: courses.length })}
              {syncedAt && ` ${t("Zuletzt geprüft {when}.", { when: formatRelative(syncedAt) })}`}
            </p>
            <Button variant="outline" className={btn} onClick={onShowFiles}>
              {t("Zu allen Dateien")}
            </Button>
          </Card>
        )}
        <div className="flex min-w-60 flex-[1_1_240px] flex-col gap-3">
          {stats.map((s) => (
            <Card key={s.label} className="flex flex-1 items-center justify-between gap-3 px-[18px] py-4">
              <div>
                <p className="text-[13px] font-semibold text-muted-foreground">{s.label}</p>
                <p className="mt-1 text-[26px] font-extrabold leading-tight tracking-tight tabular-nums">{s.value}</p>
              </div>
              <span className={cn("flex size-[42px] items-center justify-center rounded-xl", s.tone)}>
                <s.icon className="size-5" />
              </span>
            </Card>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <Card className="min-w-[min(100%,400px)] flex-[1_1_400px] px-[22px] pb-2.5 pt-[22px]">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold">{t("Neu pro Kurs")}</h2>
            <button className="text-sm font-semibold text-primary hover:underline" onClick={onShowCourses}>
              {courseCount(freshCourses.length)}
            </button>
          </div>
          {freshCourses.length === 0 ? (
            <p className="border-t py-6 text-center text-sm text-muted-foreground">{t("Keine neuen Dateien in deinen Kursen.")}</p>
          ) : (
            <ul className="m-0 list-none p-0">
              {freshCourses.slice(0, 6).map((c) => {
                const i = info.get(c.id)!
                const newFiles = i.ids.map((id) => fileMap.get(id)).filter((f): f is FlatFile => !!f && f.status !== "synced")
                return (
                  <li key={c.id} className="flex items-center gap-3.5 border-t py-3">
                    <CourseBadge course={c} />
                    <button className="min-w-0 flex-1 text-left outline-none focus-visible:underline" onClick={() => onOpenCourse(c.id)}>
                      <p className="truncate text-[15px] font-bold">{c.fullname}</p>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">{formatBytes(newFiles.reduce((s, f) => s + f.size, 0))}</p>
                    </button>
                    <Pill>{t("{n} neu", { n: i.newCount })}</Pill>
                    <Button variant="outline" className="h-11 rounded-xl px-3.5 font-semibold" onClick={() => onDownload(newFiles)}>
                      {t("Nachladen")}
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card className="min-w-[min(100%,400px)] flex-[1_1_400px] px-[22px] pb-2.5 pt-[22px]">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold">{t("Zuletzt geladen")}</h2>
            <button className="text-sm font-semibold text-primary hover:underline" onClick={onShowDownloads}>
              {t("Alle Downloads")}
            </button>
          </div>
          {recent.length === 0 ? (
            <p className="border-t py-6 text-center text-sm text-muted-foreground">{t("Noch nichts heruntergeladen.")}</p>
          ) : (
            <ul className="m-0 list-none p-0">
              {recent.map(({ file: f, at }) => (
                <li key={f.id} className="flex items-center gap-3.5 border-t py-[11px]">
                  <FileIcon kind={f.kind} className="size-10" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{f.name}</p>
                    <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                      {f.courseName} · {f.isLink ? t("Link") : formatBytes(f.size)}
                    </p>
                  </div>
                  <span className="whitespace-nowrap text-[13px] text-muted-foreground">
                    {formatDay(at)}, {formatTime(at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
