import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { ArrowDownToLine, Command as CommandIcon, Download, FileStack, FolderOpen, Loader2, RefreshCw, Search, Sparkles, Star } from "lucide-react"
import { toast } from "sonner"
import { AppSidebar, type NavView } from "@/components/app-sidebar"
import { CommandPalette } from "@/components/command-palette"
import { CourseBadge, CourseGrid, type CourseInfo } from "@/components/course-grid"
import { DownloadDialog } from "@/components/download-dialog"
import { FileList, type FileGroup } from "@/components/file-list"
import { FilterBar } from "@/components/filter-bar"
import { LoginDialog } from "@/components/login-dialog"
import { Onboarding } from "@/components/onboarding"
import { btn, Card, PageHeader } from "@/components/page"
import { StateCard } from "@/components/state-card"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { api, isTauri, onSyncProgress } from "@/lib/api"
import { DownloadsProvider, useDownloads } from "@/lib/downloads"
import { courseCount, fileCount, flatten, formatBytes, formatRelative, kindLabels, sortFiles } from "@/lib/format"
import { downloadPrefs, useCoursePrefs } from "@/lib/prefs"
import { useLang, t } from "@/lib/i18n"
import { useSettings } from "@/lib/settings"
import { checkForUpdate, installUpdate } from "@/lib/updater"
import type { Account, FileKind, FlatFile, History, Index, SortKey } from "@/lib/types"
import { DownloadsPage } from "@/pages/downloads-page"
import { HomePage } from "@/pages/home-page"
import { SettingsPage } from "@/pages/settings-page"
import { cn } from "cn"

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)

export function AppShell() {
  const [finished, setFinished] = useState(0)
  const lang = useLang()
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  return (
    <DownloadsProvider key={lang} onJobFinished={() => setFinished((n) => n + 1)}>
      <Shell finishedTick={finished} />
    </DownloadsProvider>
  )
}

function Shell({ finishedTick }: { finishedTick: number }) {
  const [ready, setReady] = useState(false)
  const demo = useSyncExternalStore(
    () => () => {},
    () => !isTauri(),
    () => false,
  )
  const { resolvedTheme, setTheme } = useTheme()
  const settings = useSettings()
  const { pending } = useDownloads()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [index, setIndex] = useState<Index | null>(null)
  const [history, setHistory] = useState<History>({})
  const [sync, setSync] = useState<{ done: number; total: number; course: string } | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [route, setRoute] = useState<NavView>("home")
  const [courseId, setCourseId] = useState<number | null>(null)
  const [onlyNewFilter, setOnlyNewFilter] = useState(false)
  const [query, setQuery] = useState("")
  const [kinds, setKinds] = useState<FileKind[]>([])
  const [sort, setSort] = useState<SortKey>("moodle")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [onboarding, setOnboarding] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [loginPrefill, setLoginPrefill] = useState<{ site: string; user: string } | undefined>()
  const [downloadFiles, setDownloadFiles] = useState<FlatFile[] | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [destTick, setDestTick] = useState(0)
  const filterRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLElement>(null)
  const accountsRef = useRef<Account[]>([])
  const iconTried = useRef(new Set<string>())
  const autoSyncHours = useRef(settings.autoSyncHours)
  const prefs = useCoursePrefs(activeId)

  useEffect(() => {
    accountsRef.current = accounts
    autoSyncHours.current = settings.autoSyncHours
  })

  const active = accounts.find((a) => a.id === activeId) ?? null

  // Beim Start (einmal) nach einer neuen App-Version fragen.
  const autoUpdate = settings.autoUpdate
  useEffect(() => {
    if (!autoUpdate || !isTauri()) return
    const timer = setTimeout(() => {
      void checkForUpdate().then((version) => {
        if (version)
          toast(t("Version {version} ist verfügbar", { version }), {
            duration: 15000,
            action: { label: t("Installieren"), onClick: () => void installUpdate() },
          })
      })
    }, 4000)
    return () => clearTimeout(timer)
  }, [autoUpdate])

  const handleError = useCallback((title: string, e: unknown, accountId: string) => {
    const msg = String(e)
    if (msg.includes("abgelaufen")) {
      const acc = accountsRef.current.find((a) => a.id === accountId)
      toast.error(t("Sitzung abgelaufen"), { description: t("Bitte melde dich erneut an.") })
      if (acc) setLoginPrefill({ site: acc.siteUrl, user: acc.username })
      setLoginOpen(true)
    } else {
      toast.error(title, { description: msg })
    }
  }, [])

  const runSync = useCallback(
    async (id: string) => {
      setSync({ done: 0, total: 0, course: "" })
      setSyncError(null)
      try {
        setIndex(await api.syncIndex(id))
      } catch (e) {
        if (!String(e).includes("abgelaufen")) setSyncError(String(e))
        handleError(t("Synchronisierung fehlgeschlagen"), e, id)
      } finally {
        setSync(null)
      }
    },
    [handleError],
  )

  const selectAccount = useCallback(
    async (id: string) => {
      setActiveId(id)
      setCourseId(null)
      setRoute("home")
      setOnlyNewFilter(false)
      setQuery("")
      setKinds([])
      setSelected(new Set())
      setIndex(null)
      setHistory({})
      setSyncError(null)
      const [cached, hist] = await Promise.all([api.loadIndex(id).catch(() => null), api.loadHistory(id).catch(() => ({}))])
      setHistory(hist)
      if (cached) {
        setIndex(cached)
        // Beim Start im Hintergrund auffrischen, wenn der Stand alt ist.
        const hours = autoSyncHours.current
        if (hours > 0 && Date.now() - cached.syncedAt > hours * 3600_000) void runSync(id)
      } else {
        await runSync(id)
      }
    },
    [runSync],
  )

  useEffect(() => {
    api
      .listAccounts()
      .then((list) => {
        setAccounts(list)
        if (list.length) void selectAccount(list[0].id)
        else setOnboarding(true)
      })
      .catch((e) => toast.error(t("Konten konnten nicht geladen werden"), { description: String(e) }))
      .finally(() => setReady(true))
  }, [selectAccount])

  // Favicons für Konten nachladen, die noch keins haben.
  useEffect(() => {
    for (const a of accounts) {
      if (a.icon || iconTried.current.has(a.id)) continue
      iconTried.current.add(a.id)
      api
        .refreshIcon(a.id)
        .then((icon) => icon && setAccounts((prev) => prev.map((x) => (x.id === a.id ? { ...x, icon } : x))))
        .catch(() => {})
    }
  }, [accounts])

  useEffect(() => onSyncProgress(setSync), [])

  // Neu/Geändert-Status nach jedem abgeschlossenen Download auffrischen.
  useEffect(() => {
    if (activeId && finishedTick > 0) void api.loadHistory(activeId).then(setHistory)
  }, [finishedTick, activeId])

  const allFiles = useMemo(() => flatten(index, history), [index, history])
  const fileMap = useMemo(() => new Map(allFiles.map((f) => [f.id, f])), [allFiles])
  const course = index?.courses.find((c) => c.id === courseId) ?? null

  const info = useMemo(() => {
    const map = new Map<number, CourseInfo>()
    for (const c of index?.courses ?? []) map.set(c.id, { files: 0, size: 0, newCount: 0, ids: [] })
    for (const f of allFiles) {
      const i = map.get(f.courseId)!
      i.files++
      i.size += f.size
      i.ids.push(f.id)
      if (f.status !== "synced") i.newCount++
    }
    return map
  }, [index, allFiles])

  const { shownCourses, hiddenCourses } = useMemo(() => {
    const list = index?.courses ?? []
    const rank = (c: { id: number }) => (prefs.favs.has(c.id) ? 0 : 1)
    const visible = list.filter((c) => !prefs.hidden.has(c.id)).sort((a, b) => rank(a) - rank(b))
    return { shownCourses: visible, hiddenCourses: list.filter((c) => prefs.hidden.has(c.id)) }
  }, [index, prefs.favs, prefs.hidden])

  const shownFiles = useMemo(() => allFiles.filter((f) => !prefs.hidden.has(f.courseId)), [allFiles, prefs.hidden])
  const freshTotal = useMemo(() => shownFiles.filter((f) => f.status !== "synced").length, [shownFiles])

  const inCourse = courseId !== null
  const inFileView = inCourse || route === "files" || route === "new"
  const newOnly = route === "new" || onlyNewFilter

  // Dateien im aktuellen Geltungsbereich (Kurs oder alle sichtbaren Kurse), noch ohne Suche und Filter.
  const scoped = useMemo(
    () => (courseId !== null ? allFiles.filter((f) => f.courseId === courseId) : shownFiles),
    [allFiles, shownFiles, courseId],
  )
  const availableKinds = useMemo(() => {
    const present = new Set(scoped.map((f) => f.kind))
    return (Object.keys(kindLabels()) as FileKind[]).filter((k) => present.has(k))
  }, [scoped])

  const visible = useMemo(() => {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean)
    return scoped.filter((f) => {
      if (kinds.length && !kinds.includes(f.kind)) return false
      if (newOnly && f.status === "synced") return false
      const hay = `${f.name} ${f.moduleName} ${f.sectionName} ${f.courseName}`.toLowerCase()
      return tokens.every((t) => hay.includes(t))
    })
  }, [scoped, kinds, newOnly, query])

  const groups = useMemo<FileGroup[]>(() => {
    const map = new Map<string, FileGroup>()
    for (const f of visible) {
      const key = courseId !== null ? `s${f.sectionIdx}` : `c${f.courseId}`
      const title = courseId !== null ? f.sectionName : f.courseName
      if (!map.has(key)) map.set(key, { key, title, files: [] })
      map.get(key)!.files.push(f)
    }
    return [...map.values()].map((g) => ({ ...g, files: sortFiles(g.files, sort) }))
  }, [visible, courseId, sort])

  const toggle = useCallback((ids: string[], on: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }, [])

  const selectedFiles = useMemo(
    () => [...selected].map((id) => fileMap.get(id)).filter((f): f is FlatFile => !!f),
    [selected, fileMap],
  )
  const selectedSize = selectedFiles.reduce((s, f) => s + f.size, 0)
  const visibleIds = useMemo(() => visible.map((f) => f.id), [visible])
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id))
  const courseNewFiles = course
    ? (info.get(course.id)?.ids ?? []).map((id) => fileMap.get(id)).filter((f): f is FlatFile => !!f && f.status !== "synced")
    : []

  function resetFilters() {
    setQuery("")
    setKinds([])
    setOnlyNewFilter(false)
  }

  function openCourse(id: number | null) {
    setCourseId(id)
    if (id !== null) setRoute("courses")
    resetFilters()
    scrollRef.current?.scrollTo({ top: 0 })
  }

  function showView(view: NavView) {
    setCourseId(null)
    resetFilters()
    setRoute(view)
    scrollRef.current?.scrollTo({ top: 0 })
  }

  const navView: NavView = inCourse ? "courses" : route

  async function removeAccount(a: Account) {
    await api.removeAccount(a.id)
    const rest = accounts.filter((x) => x.id !== a.id)
    setAccounts(rest)
    if (a.id === activeId) {
      setIndex(null)
      setActiveId(null)
      if (rest.length) void selectAccount(rest[0].id)
      else setOnboarding(true)
    }
  }

  async function preview(f: FlatFile) {
    if (!activeId) return
    const loadingId = f.isLink ? undefined : toast.loading(t("Lade Vorschau für {name}…", { name: f.name }))
    try {
      await api.preview(activeId, f.url, f.name, !!f.isLink)
    } catch (e) {
      toast.error(t("Vorschau nicht möglich"), { description: String(e) })
    } finally {
      if (loadingId !== undefined) toast.dismiss(loadingId)
    }
  }

  const askDownload = useCallback((files: FlatFile[]) => {
    if (files.length) setDownloadFiles(files)
  }, [])

  // Zielordner des geöffneten Kurses (gemerkt vom letzten Download).
  const courseDest = useMemo(() => {
    void destTick
    return active && course ? (downloadPrefs.forCourse(active.id, course.id)?.dest ?? null) : null
  }, [active, course, destTick])

  async function pickCourseDest() {
    if (!active || !course) return
    const dir = await api.pickFolder()
    if (!dir) return
    const base = downloadPrefs.forCourse(active.id, course.id) ?? downloadPrefs.global()
    downloadPrefs.save(active.id, [course.id], { ...base, dest: dir })
    setDestTick((n) => n + 1)
  }

  // Tastaturkürzel
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPaletteOpen((o) => !o)
        return
      }
      if (paletteOpen || downloadFiles || loginOpen || onboarding) return
      if (mod && e.key.toLowerCase() === "a" && !isTyping(e.target) && inFileView) {
        e.preventDefault()
        toggle(visibleIds, !allVisibleSelected)
      } else if (e.key === "/" && !isTyping(e.target) && inFileView) {
        e.preventDefault()
        filterRef.current?.focus()
      } else if (e.key === "Escape") {
        if (isTyping(e.target)) (e.target as HTMLElement).blur()
        if (selected.size) setSelected(new Set())
        else if (query) setQuery("")
        else if (inCourse) openCourse(null)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const syncing = sync !== null
  const loading = !ready || (!!activeId && !index && !onboarding)

  const refreshButton = (
    <Button className={btn} disabled={!activeId || syncing} onClick={() => activeId && void runSync(activeId)}>
      {syncing ? <Loader2 className="animate-spin" /> : <RefreshCw />}
      {syncing ? t("Indexiere…") : t("Aktualisieren")}
    </Button>
  )
  const searchButton = (
    <Button variant="outline" className={cn(btn, "text-muted-foreground")} onClick={() => setPaletteOpen(true)}>
      <Search /> {t("Suchen")}
      <Kbd className="gap-0.5">
        <CommandIcon className="size-3" />K
      </Kbd>
    </Button>
  )
  const headerActions = (
    <>
      {searchButton}
      {refreshButton}
    </>
  )
  const staleSubtitle = index ? t("Stand: {when}", { when: formatRelative(index.syncedAt) }) : undefined

  function renderFileView() {
    const title = inCourse ? null : route === "new" ? t("Neu seit Download") : t("Alle Dateien")
    return (
      <div className="flex flex-col gap-4">
        {course ? (
          <>
            <nav aria-label={t("Pfad")} className="text-[13px] font-semibold">
              <button className="text-primary hover:underline" onClick={() => openCourse(null)}>
                {t("Kurse")}
              </button>
              <span className="text-muted-foreground"> / {course.fullname}</span>
            </nav>
            <header className="flex flex-wrap items-start justify-between gap-5">
              <div className="flex min-w-0 flex-[1_1_420px] items-start gap-4">
                <CourseBadge course={course} className="size-14 rounded-2xl text-lg" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-center gap-1.5">
                    <h1 className="min-w-0 truncate text-[28px] font-extrabold leading-tight tracking-tight">{course.fullname}</h1>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-10 rounded-[10px]"
                      aria-label={prefs.favs.has(course.id) ? t("Aus Favoriten entfernen") : t("Zu Favoriten")}
                      aria-pressed={prefs.favs.has(course.id)}
                      onClick={() => prefs.toggleFav(course.id)}
                    >
                      <Star className={cn("size-5", prefs.favs.has(course.id) && "fill-amber-500 text-amber-500")} />
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
                    <span className="text-muted-foreground">
                      {t("{files} in {sections} Abschnitten", { files: fileCount(info.get(course.id)?.files ?? 0), sections: course.sections.length })} · {formatBytes(info.get(course.id)?.size ?? 0)}
                    </span>
                    <button
                      type="button"
                      onClick={pickCourseDest}
                      className="inline-flex h-[30px] max-w-full items-center gap-1.5 rounded-lg border border-dashed border-input bg-card px-2.5 text-[13px] font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <FolderOpen className="size-[15px] shrink-0" />
                      <span className="truncate">{courseDest ?? t("Zielordner wählen")}</span>
                    </button>
                  </div>
                  {(info.get(course.id)?.files ?? 0) > 0 && (
                    <div className="flex max-w-md items-center gap-3">
                      <Progress value={(((info.get(course.id)?.files ?? 0) - (info.get(course.id)?.newCount ?? 0)) / (info.get(course.id)?.files ?? 1)) * 100} className="flex-1" />
                      <span className="whitespace-nowrap text-[13px] font-semibold">
                        {t("{done} von {total} geladen", { done: (info.get(course.id)?.files ?? 0) - (info.get(course.id)?.newCount ?? 0), total: info.get(course.id)?.files ?? 0 })}
                      </span>
                    </div>
                  )}
                  {course.error && <p className="text-sm font-medium text-destructive">{course.error}</p>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {courseDest && (
                  <Button variant="outline" className={btn} onClick={() => void api.openFolder(courseDest)}>
                    {t("Im Finder öffnen")}
                  </Button>
                )}
                {courseNewFiles.length > 0 && (
                  <Button className={btn} onClick={() => askDownload(courseNewFiles)}>
                    <ArrowDownToLine /> {t("{n} Neues laden", { n: courseNewFiles.length })}
                  </Button>
                )}
              </div>
            </header>
          </>
        ) : (
          <PageHeader
            title={title}
            subtitle={[fileCount(visible.length), staleSubtitle].filter(Boolean).join(" · ")}
            actions={
              <>
                {route === "new" && freshTotal > 0 && (
                  <Button variant="outline" className={btn} onClick={() => askDownload(shownFiles.filter((f) => f.status !== "synced"))}>
                    <ArrowDownToLine /> {t("Alles Neue laden")}
                  </Button>
                )}
                {headerActions}
              </>
            }
          />
        )}

        <FilterBar
          inputRef={filterRef}
          query={query}
          onQuery={setQuery}
          placeholder={inCourse ? t("In diesem Kurs suchen") : t("Dateien filtern")}
          kinds={kinds}
          availableKinds={availableKinds}
          onKinds={setKinds}
          onlyNew={newOnly}
          onlyNewLocked={route === "new"}
          onOnlyNew={setOnlyNewFilter}
          sort={sort}
          onSort={setSort}
        />

        {groups.length > 0 ? (
          <>
            <div className="-mb-1 flex items-center justify-between text-[13px] text-muted-foreground">
              <span>
                {fileCount(visible.length)} · {formatBytes(visible.reduce((s, f) => s + f.size, 0))}
              </span>
              <button className="font-semibold text-primary hover:underline" onClick={() => toggle(visibleIds, !allVisibleSelected)}>
                {allVisibleSelected ? t("Auswahl aufheben") : t("Alle {n} auswählen", { n: visibleIds.length })}
              </button>
            </div>
            <FileList groups={groups} selected={selected} showCourse={!course} onToggle={toggle} onPreview={preview} onDownload={(f) => askDownload([f])} />
          </>
        ) : route === "new" && !query && !kinds.length ? (
          <StateCard icon={Sparkles} tone="success" title={t("Alles ist aktuell")} text={`${t("In deinen {n} Kursen gibt es nichts Neues.", { n: shownCourses.length })}${index ? ` ${t("Zuletzt geprüft {when}.", { when: formatRelative(index.syncedAt) })}` : ""}`}>
            <Button variant="outline" className={btn} onClick={() => showView("files")}>
              {t("Zu allen Dateien")}
            </Button>
          </StateCard>
        ) : (
          <StateCard
            icon={FileStack}
            title={t("Keine Dateien gefunden")}
            text={course?.error ?? t("Passe Suche oder Filter an, oder aktualisiere den Index.")}
          >
            {(query || kinds.length > 0 || onlyNewFilter) && (
              <Button variant="outline" className={btn} onClick={resetFilters}>
                {t("Filter zurücksetzen")}
              </Button>
            )}
          </StateCard>
        )}
      </div>
    )
  }

  function renderPage() {
    if (loading) {
      return (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-[18px]" />
          ))}
        </div>
      )
    }
    if (route === "downloads") return <DownloadsPage />
    if (route === "settings") {
      return (
        <SettingsPage
          accounts={accounts}
          active={active}
          courses={index?.courses ?? []}
          favs={prefs.favs}
          hidden={prefs.hidden}
          syncedAt={index?.syncedAt ?? null}
          onToggleFav={prefs.toggleFav}
          onToggleHidden={prefs.toggleHidden}
          onSelectAccount={(id) => id !== activeId && void selectAccount(id)}
          onAddAccount={() => setOnboarding(true)}
          onRemoveAccount={removeAccount}
          onSync={() => activeId && void runSync(activeId)}
        />
      )
    }
    if (!index) {
      return (
        <StateCard
          icon={syncError ? RefreshCw : FileStack}
          tone={syncError ? "danger" : "neutral"}
          title={syncError ? t("Moodle ist gerade nicht erreichbar") : t("Noch kein Konto verbunden")}
          text={syncError ?? t("Verbinde dein Moodle, um Kurse zu indexieren.")}
        >
          {syncError && activeId ? (
            <Button className={btn} onClick={() => void runSync(activeId)}>
              {t("Erneut versuchen")}
            </Button>
          ) : (
            <Button className={btn} onClick={() => setOnboarding(true)}>
              {t("Moodle verbinden")}
            </Button>
          )}
        </StateCard>
      )
    }
    if (inFileView) return renderFileView()
    if (route === "home") {
      return (
        <HomePage
          account={active}
          syncedAt={index.syncedAt}
          syncing={syncing}
          syncError={syncError}
          courses={shownCourses}
          info={info}
          files={shownFiles}
          fileMap={fileMap}
          history={history}
          onSearch={() => setPaletteOpen(true)}
          onSync={() => activeId && void runSync(activeId)}
          onDownload={askDownload}
          onOpenCourse={openCourse}
          onShowNew={() => showView("new")}
          onShowCourses={() => showView("courses")}
          onShowDownloads={() => showView("downloads")}
          onShowFiles={() => showView("files")}
        />
      )
    }
    // Kurse / Favoriten
    const favOnly = route === "favorites"
    const list = favOnly ? shownCourses.filter((c) => prefs.favs.has(c.id)) : shownCourses
    const hiddenList = favOnly ? [] : hiddenCourses
    return (
      <div className="flex flex-col gap-5">
        <PageHeader
          title={favOnly ? t("Favoriten") : t("Kurse")}
          subtitle={[courseCount(list.length), staleSubtitle].filter(Boolean).join(" · ")}
          actions={headerActions}
        />
        {list.length + hiddenList.length > 0 ? (
          <CourseGrid
            courses={list}
            hiddenCourses={hiddenList}
            info={info}
            selected={selected}
            favs={prefs.favs}
            onOpen={openCourse}
            onToggle={toggle}
            onToggleFav={prefs.toggleFav}
            onToggleHidden={prefs.toggleHidden}
          />
        ) : favOnly ? (
          <StateCard icon={Star} title={t("Noch keine Favoriten")} text={t("Markiere Kurse mit dem Stern, dann findest du sie hier auf einen Blick.")}>
            <Button variant="outline" className={btn} onClick={() => showView("courses")}>
              {t("Zu allen Kursen")}
            </Button>
          </StateCard>
        ) : (
          <StateCard icon={FileStack} title={t("Keine Kurse")} text={t("Auf diesem Konto sind keine Kurse eingeschrieben.")} />
        )}
      </div>
    )
  }

  if (onboarding) {
    return (
      <div className="flex h-svh flex-col bg-app px-4 pb-4 pt-9">
        <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-50 h-9" />
        <Onboarding
          sync={sync}
          onCancel={accounts.length > 0 ? () => setOnboarding(false) : undefined}
          onLoggedIn={async (account) => {
            setAccounts((prev) => [...prev.filter((a) => a.id !== account.id), account])
            await selectAccount(account.id)
            setOnboarding(false)
            toast.success(t("Mit {name} verbunden", { name: account.siteName || account.siteUrl }))
          }}
        />
      </div>
    )
  }

  return (
    <div className="flex h-svh gap-4 bg-app px-4 pb-4 pt-9">
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-50 h-9" />
      <AppSidebar
        accounts={accounts}
        active={active}
        demo={demo}
        view={navView}
        newCount={freshTotal}
        downloadCount={pending}
        onView={showView}
        onSelectAccount={(id) => id !== activeId && void selectAccount(id)}
        onAddAccount={() => setOnboarding(true)}
        onRemoveAccount={removeAccount}
      />

      <main ref={scrollRef} className="min-w-0 flex-1 overflow-y-auto rounded-[20px] bg-background">
        <div className="flex min-h-full flex-col gap-5 px-8 pt-7">
          {syncing && index && (
            <Card className="flex items-center gap-4 px-5 py-3.5" role="status">
              <Loader2 className="size-5 shrink-0 animate-spin text-primary" />
              <span className="truncate text-sm font-bold">
                {t("Kurse werden eingelesen")}{sync.total ? ` … ${t("Kurs {n} von {total}", { n: Math.min(sync.done + 1, sync.total), total: sync.total })}` : " …"}
                {sync.course && <span className="font-normal text-muted-foreground"> · {sync.course}</span>}
              </span>
              <Progress value={sync.total ? (sync.done / sync.total) * 100 : null} className="ml-auto max-w-60 flex-1" />
            </Card>
          )}

          {renderPage()}

          <div className="mt-auto flex flex-col pb-7">
            {selected.size > 0 && (
              <div className="sticky bottom-4 z-10 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-slate-900 py-3 pl-[22px] pr-3 text-white shadow-[0_12px_32px_rgba(17,24,39,0.25)] dark:border dark:bg-card dark:text-foreground">
                <span className="min-w-48 flex-1 text-[15px] font-bold">
                  {t("{files} ausgewählt", { files: fileCount(selected.size) })} · {formatBytes(selectedSize)}
                </span>
                <Button variant="ghost" className="h-11 rounded-xl px-3.5 font-semibold text-slate-300 hover:bg-white/10 hover:text-white dark:text-muted-foreground" onClick={() => setSelected(new Set())}>
                  {t("Auswahl aufheben")} <Kbd>esc</Kbd>
                </Button>
                <Button className={btn} onClick={() => askDownload(selectedFiles)}>
                  <Download /> {t("Herunterladen")}
                </Button>
              </div>
            )}
          </div>
        </div>
      </main>

      <LoginDialog
        key={loginPrefill?.site ?? "new"}
        open={loginOpen}
        onOpenChange={setLoginOpen}
        dismissible
        initial={loginPrefill}
        onLoggedIn={(account) => {
          setAccounts((prev) => [...prev.filter((a) => a.id !== account.id), account])
          setLoginOpen(false)
          setLoginPrefill(undefined)
          toast.success(t("Mit {name} verbunden", { name: account.siteName || account.siteUrl }))
          void selectAccount(account.id)
        }}
      />

      {activeId && downloadFiles && (
        <DownloadDialog
          files={downloadFiles}
          accountId={activeId}
          onClose={() => setDownloadFiles(null)}
          onQueued={() => {
            setSelected(new Set())
            setDestTick((n) => n + 1)
            toast.success(t("Download gestartet"), { action: { label: t("Anzeigen"), onClick: () => showView("downloads") } })
          }}
        />
      )}

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        courses={index?.courses ?? []}
        files={allFiles}
        onOpenCourse={openCourse}
        onOpenFile={(f) => {
          openCourse(f.courseId)
          setQuery(f.name)
        }}
        actions={{
          sync: () => activeId && void runSync(activeId),
          addAccount: () => setOnboarding(true),
          toggleTheme: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
          showNew: () => showView("new"),
          showDownloads: () => showView("downloads"),
          showSettings: () => showView("settings"),
        }}
      />
    </div>
  )
}
