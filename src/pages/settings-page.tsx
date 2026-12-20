import { FolderOpen, Plus, Star, Trash2 } from "lucide-react"
import { useState } from "react"
import { AccountAvatar } from "@/components/app-sidebar"
import { btn, Card, PageHeader, Pill } from "@/components/page"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { api } from "@/lib/api"
import { useDownloads } from "@/lib/downloads"
import { formatRelative } from "@/lib/format"
import { t } from "@/lib/i18n"
import { downloadPrefs } from "@/lib/prefs"
import { updateSettings, useSettings } from "@/lib/settings"
import { checkForUpdate, installUpdate, useUpdater } from "@/lib/updater"
import type { Account, Course } from "@/lib/types"
import { cn } from "cn"

const tabs = () =>
  [
    { id: "accounts", label: t("Konten") },
    { id: "download", label: t("Download") },
    { id: "sync", label: t("Synchronisierung") },
    { id: "courses", label: t("Kurse") },
    { id: "look", label: t("Darstellung") },
    { id: "data", label: t("Daten & Datenschutz") },
    { id: "about", label: t("Über") },
  ] as const
type TabId = ReturnType<typeof tabs>[number]["id"]

function Row({ title, hint, children, top }: { title: React.ReactNode; hint?: React.ReactNode; children?: React.ReactNode; top?: boolean }) {
  return (
    <div className={cn("flex flex-wrap gap-x-6 gap-y-3 border-t px-6 py-5", top ? "items-start" : "items-center")}>
      <div className="min-w-0 flex-[1_1_260px]">
        <p className="text-[15px] font-bold">{title}</p>
        {hint && <p className="mt-0.5 text-[13px] text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.5 rounded-xl bg-secondary p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-10 min-w-10 rounded-[9px] px-3 text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
            o.value === value ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function SettingsPage({
  accounts,
  active,
  courses,
  favs,
  hidden,
  syncedAt,
  onToggleFav,
  onToggleHidden,
  onSelectAccount,
  onAddAccount,
  onRemoveAccount,
  onSync,
}: {
  accounts: Account[]
  active: Account | null
  courses: Course[]
  favs: Set<number>
  hidden: Set<number>
  syncedAt: number | null
  onToggleFav: (id: number) => void
  onToggleHidden: (id: number) => void
  onSelectAccount: (id: string) => void
  onAddAccount: () => void
  onRemoveAccount: (a: Account) => void
  onSync: () => void
}) {
  const [tab, setTab] = useState<TabId>("accounts")
  const settings = useSettings()
  const update = useUpdater()
  const { theme, setTheme } = useTheme()
  const { clearLog, log } = useDownloads()
  const [dl, setDl] = useState(downloadPrefs.global)

  const saveDl = (patch: Partial<typeof dl>) => {
    const next = { ...dl, ...patch }
    setDl(next)
    downloadPrefs.setGlobal(next)
  }

  async function pickDest() {
    const dir = await api.pickFolder()
    if (dir) saveDl({ dest: dir })
  }

  const preview = [dl.dest ?? "~/Moodle", dl.courseFolder && t("Analysis I"), dl.sectionFolder && t("01 Woche 1"), t("Übungsblatt_01.pdf")].filter(Boolean).join(" / ")

  const tabList = tabs()
  const current = tabList.find((x) => x.id === tab)!

  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader title={t("Einstellungen")} subtitle={t("Änderungen werden sofort gespeichert.")} />
      <div className="flex flex-wrap items-start gap-5">
        <nav aria-label={t("Einstellungsbereiche")} className="flex min-w-48 flex-[1_1_200px] flex-col gap-0.5">
          {tabList.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-current={x.id === tab ? "page" : undefined}
              onClick={() => setTab(x.id)}
              className={cn(
                "flex min-h-11 items-center rounded-xl px-3.5 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                x.id === tab ? "bg-card font-bold text-primary shadow-xs" : "font-medium text-muted-foreground hover:bg-card/60",
              )}
            >
              {x.label}
            </button>
          ))}
        </nav>

        <Card className="min-w-[min(100%,520px)] flex-[999_1_520px] overflow-hidden">
          <div className="px-6 pb-4 pt-[22px]">
            <h2 className="text-xl font-extrabold">{current.label}</h2>
          </div>

          {tab === "accounts" && (
            <>
              {accounts.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center gap-3.5 border-t px-6 py-4">
                  <AccountAvatar account={a} className="size-10" />
                  <div className="min-w-0 flex-[1_1_200px]">
                    <p className="truncate text-[15px] font-bold">{a.siteName || a.siteUrl}</p>
                    <p className="truncate text-[13px] text-muted-foreground">
                      {a.fullname || a.username} · {a.siteUrl.replace(/^https?:\/\//, "")}
                    </p>
                  </div>
                  {a.id === active?.id ? (
                    <Pill tone="success">{t("Aktiv")}</Pill>
                  ) : (
                    <Button variant="outline" className="h-10 rounded-xl font-semibold" onClick={() => onSelectAccount(a.id)}>
                      {t("Wechseln")}
                    </Button>
                  )}
                  <Button variant="ghost" className="h-10 rounded-xl text-destructive hover:text-destructive" onClick={() => onRemoveAccount(a)}>
                    <Trash2 /> {t("Entfernen")}
                  </Button>
                </div>
              ))}
              <div className="border-t px-6 py-4">
                <Button variant="outline" className={btn} onClick={onAddAccount}>
                  <Plus /> {t("Konto hinzufügen")}
                </Button>
              </div>
            </>
          )}

          {tab === "download" && (
            <>
              <Row title={t("Standard-Zielordner")} hint={t("Einzelne Kurse merken sich beim Download einen eigenen Ordner.")}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-11 items-center gap-2 rounded-[10px] bg-muted px-3.5 font-mono text-[13px] font-semibold">
                    <FolderOpen className="size-4 text-muted-foreground" />
                    {dl.dest ?? t("Nicht festgelegt")}
                  </span>
                  <Button variant="outline" className={btn} onClick={pickDest}>
                    {t("Ändern …")}
                  </Button>
                </div>
              </Row>
              <Row top title={t("Ordnerstruktur")} hint={t("So landet eine Datei auf deinem Rechner:")}>
                <div className="flex min-w-60 flex-col gap-1.5">
                  {(
                    [
                      ["courseFolder", t("Ordner pro Kurs")],
                      ["sectionFolder", t("Ordner pro Abschnitt")],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex min-h-11 cursor-pointer items-center justify-between gap-4 px-1 text-sm font-semibold">
                      {label}
                      <Switch checked={dl[key]} onCheckedChange={(on) => saveDl({ [key]: on })} />
                    </label>
                  ))}
                </div>
                <p className="basis-full break-words rounded-[10px] bg-muted px-3 py-2.5 font-mono text-xs leading-relaxed text-foreground/80">{preview}</p>
              </Row>
              <Row title={t("Parallele Downloads")} hint={t("Mehr ist schneller, belastet aber den Moodle-Server.")}>
                <Segmented
                  label={t("Parallele Downloads")}
                  value={settings.parallel}
                  options={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: String(n) }))}
                  onChange={(parallel) => updateSettings({ parallel })}
                />
              </Row>
              <Row title={t("Benachrichtigung")} hint={t("Systembenachrichtigung, wenn alle Downloads fertig sind und die App im Hintergrund ist.")}>
                <Switch checked={settings.notifications} onCheckedChange={(notifications) => updateSettings({ notifications })} aria-label={t("Benachrichtigung")} />
              </Row>
            </>
          )}

          {tab === "sync" && (
            <>
              <Row title={t("Automatisch aktualisieren")} hint={t("Beim Start den Index auffrischen, wenn er älter ist als:")}>
                <Select
                  value={String(settings.autoSyncHours)}
                  onValueChange={(v) => updateSettings({ autoSyncHours: Number(v) })}
                  items={{ "0": t("Nie"), "1": t("1 Stunde"), "6": t("6 Stunden"), "24": t("24 Stunden") }}
                >
                  <SelectTrigger className="h-11 w-56 rounded-[10px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">{t("Nie")}</SelectItem>
                    <SelectItem value="1">{t("1 Stunde")}</SelectItem>
                    <SelectItem value="6">{t("6 Stunden")}</SelectItem>
                    <SelectItem value="24">{t("24 Stunden")}</SelectItem>
                  </SelectContent>
                </Select>
              </Row>
              <Row title={t("Jetzt aktualisieren")} hint={syncedAt ? t("Letzter Stand: {when}", { when: formatRelative(syncedAt) }) : t("Noch nicht synchronisiert.")}>
                <Button variant="outline" className={btn} onClick={onSync} disabled={!active}>
                  {t("Index aktualisieren")}
                </Button>
              </Row>
            </>
          )}

          {tab === "courses" && (
            <div>
              {courses.length === 0 && <p className="border-t px-6 py-8 text-center text-sm text-muted-foreground">{t("Keine Kurse vorhanden.")}</p>}
              {courses.map((c) => {
                const dest = active ? downloadPrefs.forCourse(active.id, c.id)?.dest : null
                return (
                  <div key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-6 py-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-10 rounded-[10px]"
                      aria-label={favs.has(c.id) ? t("Aus Favoriten entfernen") : t("Zu Favoriten")}
                      aria-pressed={favs.has(c.id)}
                      onClick={() => onToggleFav(c.id)}
                    >
                      <Star className={cn("size-[18px]", favs.has(c.id) && "fill-amber-500 text-amber-500")} />
                    </Button>
                    <div className="min-w-0 flex-[1_1_220px]">
                      <p className="truncate text-sm font-bold">{c.fullname}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground">{dest ?? t("Standard-Zielordner")}</p>
                    </div>
                    <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-muted-foreground">
                      {t("Ausgeblendet")}
                      <Switch checked={hidden.has(c.id)} onCheckedChange={() => onToggleHidden(c.id)} aria-label={t("{name} ausblenden", { name: c.fullname })} />
                    </label>
                  </div>
                )
              })}
            </div>
          )}

          {tab === "look" && (
            <>
              <Row title={t("Design")} hint={t("„System“ folgt der Einstellung deines Betriebssystems.")}>
                <Segmented
                  label={t("Design")}
                  value={theme}
                  options={[
                    { value: "light", label: t("Hell") },
                    { value: "dark", label: t("Dunkel") },
                    { value: "system", label: t("System") },
                  ]}
                  onChange={setTheme}
                />
              </Row>
              <Row title={t("Sprache")} hint={t("„Automatisch“ folgt der Sprache deines Betriebssystems.")}>
                <Segmented
                  label={t("Sprache")}
                  value={settings.language}
                  options={[
                    { value: "auto", label: t("Automatisch") },
                    { value: "de", label: "Deutsch" },
                    { value: "en", label: "English" },
                  ]}
                  onChange={(language) => updateSettings({ language })}
                />
              </Row>
            </>
          )}

          {tab === "data" && (
            <>
              <Row title={t("Datenschutz")} hint={t("Kein Server dazwischen: Die App spricht ausschließlich mit deiner Moodle-Instanz. Keine Telemetrie, kein Tracking. Dein Passwort wird nicht gespeichert, nur ein Zugriffstoken, das nur an deinen Moodle-Host geschickt wird.")} />
              <Row
                title={t("Download-Verlauf")}
                hint={t("{entries} in der Liste auf der Seite „Downloads“.", { entries: log.length === 1 ? t("1 Eintrag") : t("{n} Einträge", { n: log.length }) })}
              >
                <Button variant="outline" className={btn} onClick={clearLog} disabled={log.length === 0}>
                  {t("Verlauf leeren")}
                </Button>
              </Row>
              <Row title={t("Index neu aufbauen")} hint={t("Liest alle Kurse, Abschnitte und Dateien erneut von Moodle ein.")}>
                <Button variant="outline" className={btn} onClick={onSync} disabled={!active}>
                  {t("Neu indexieren")}
                </Button>
              </Row>
            </>
          )}

          {tab === "about" && (
            <>
              <Row title="Moodle Sync" hint={t("Desktop-App, die deine Moodle-Kurse indexiert und Unterlagen gezielt in einen Ordner lädt.")}>
                <Pill tone="neutral">{t("Version {version}", { version: __APP_VERSION__ })}</Pill>
              </Row>
              <Row
                title={t("Updates")}
                hint={
                  update.status === "available"
                    ? t("Version {version} ist verfügbar.", { version: update.version })
                    : update.status === "downloading"
                      ? t("Lädt Version {version} … {percent}", { version: update.version, percent: update.percent === null ? "" : `${update.percent} %` })
                      : update.status === "uptodate"
                        ? t("Du hast die neueste Version.")
                        : update.status === "error"
                          ? t("Suche fehlgeschlagen: {message}", { message: update.message })
                          : t("Neue Versionen kommen von GitHub und sind signiert.")
                }
              >
                {update.status === "available" ? (
                  <Button className={btn} onClick={installUpdate}>
                    {t("Installieren und neu starten")}
                  </Button>
                ) : (
                  <Button variant="outline" className={btn} onClick={checkForUpdate} disabled={update.status === "checking" || update.status === "downloading"}>
                    {update.status === "checking" ? t("Suche …") : t("Nach Updates suchen")}
                  </Button>
                )}
              </Row>
              <Row title={t("Automatisch suchen")} hint={t("Beim Start nach einer neuen Version fragen.")}>
                <Switch checked={settings.autoUpdate} onCheckedChange={(autoUpdate) => updateSettings({ autoUpdate })} aria-label={t("Automatisch nach Updates suchen")} />
              </Row>
              <Row title={t("Lizenz")} hint={t("Siehe LICENSE im Projekt-Repository.")} />
            </>
          )}
        </Card>
      </div>
    </div>
  )
}
