import { Check, Info, Loader2, Lock, RefreshCw } from "lucide-react"
import { useState } from "react"
import { btn } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { api } from "@/lib/api"
import type { Account } from "@/lib/types"
import { cn } from "cn"

const STEPS = ["Adresse", "Anmelden", "Kurse einlesen"]

const BENEFITS = ["Alle Kurse auf einen Blick", "Nur Neues nachladen", "Ordner nach Kurs und Abschnitt"]

function cleanSite(v: string) {
  return v.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "")
}

export function Onboarding({
  sync,
  onLoggedIn,
  onCancel,
}: {
  sync: { done: number; total: number; course: string } | null
  /** Registriert das Konto und liest den Index ein. Löst auf, wenn die Kurse da sind. */
  onLoggedIn: (account: Account) => Promise<void>
  /** Nur gesetzt, wenn schon ein Konto existiert (Konto hinzufügen). */
  onCancel?: () => void
}) {
  const [step, setStep] = useState(1)
  const [site, setSite] = useState("")
  const [user, setUser] = useState("")
  const [pass, setPass] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const host = cleanSite(site)
  const validSite = /^[\w-]+(\.[\w-]+)+(:\d+)?$/.test(host) || /^localhost(:\d+)?$/.test(host)

  async function login(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const account = await api.login(host, user, pass)
      setPass("")
      setStep(3)
      await onLoggedIn(account)
    } catch (err) {
      setError(String(err))
      setStep(2)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-wrap gap-4 overflow-y-auto">
      <aside className="relative flex min-w-[320px] flex-[1_1_420px] flex-col gap-7 overflow-hidden rounded-3xl bg-primary p-10 text-primary-foreground">
        <div aria-hidden className="absolute -bottom-30 -right-30 size-95 rounded-full bg-white/7" />
        <div aria-hidden className="absolute bottom-20 right-15 size-40 rounded-full bg-white/7" />
        <div className="flex items-center gap-2.5">
          <span className="flex size-9.5 items-center justify-center rounded-[11px] bg-white text-primary">
            <RefreshCw className="size-5" strokeWidth={2.2} />
          </span>
          <span className="text-lg font-extrabold">Moodle Sync</span>
        </div>
        <div className="relative mt-auto flex flex-col gap-3.5">
          <h2 className="text-[34px] font-extrabold leading-[1.15] tracking-tight">
            Deine Kursdateien.
            <br />
            Immer aktuell.
            <br />
            Ohne Klicken.
          </h2>
          <p className="max-w-95 text-[15px] leading-relaxed text-white/80">
            Moodle Sync lädt Folien, Übungsblätter und Material in deine Ordner und zeigt dir, was seit dem letzten Mal neu ist.
          </p>
        </div>
        <ul className="relative m-0 flex list-none flex-col gap-3 p-0">
          {BENEFITS.map((b) => (
            <li key={b} className="flex items-center gap-3 text-sm font-semibold">
              <span aria-hidden className="flex size-7 items-center justify-center rounded-lg bg-white/16">
                <Check className="size-4" strokeWidth={2.6} />
              </span>
              {b}
            </li>
          ))}
        </ul>
      </aside>

      <main className="flex min-w-[420px] flex-[1.3_1_480px] items-center justify-center rounded-3xl bg-card p-8">
        <div className="flex w-full max-w-120 flex-col gap-6">
          <ol aria-label="Schritte" className="m-0 flex list-none items-center gap-2.5 p-0 text-[13px] font-bold">
            {STEPS.map((label, i) => {
              const n = i + 1
              const state = n < step ? "done" : n === step ? "current" : "todo"
              return (
                <li key={label} className="contents">
                  {i > 0 && <span aria-hidden className={cn("h-0.5 flex-1", n <= step ? "bg-primary" : "bg-border")} />}
                  <span
                    aria-current={state === "current" ? "step" : undefined}
                    className={cn("flex items-center gap-2", state === "todo" ? "text-muted-foreground" : "text-primary")}
                  >
                    <span
                      className={cn(
                        "flex size-6.5 items-center justify-center rounded-full",
                        state === "todo" ? "border-2 border-input" : "bg-primary text-primary-foreground",
                      )}
                    >
                      {state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : n}
                    </span>
                    {label}
                  </span>
                </li>
              )
            })}
          </ol>

          {step === 1 && (
            <form
              className="flex flex-col gap-6"
              onSubmit={(e) => {
                e.preventDefault()
                if (validSite) setStep(2)
              }}
            >
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight">Willkommen</h1>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">Mit welchem Moodle möchtest du dich verbinden?</p>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="site" className="text-sm font-bold">
                  Moodle-Adresse deiner Hochschule
                </Label>
                <div className="flex h-13 items-center gap-2.5 rounded-xl border bg-background px-3.5 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
                  <span className="text-[15px] text-muted-foreground">https://</span>
                  <Input
                    id="site"
                    autoFocus
                    placeholder="moodle.meine-hochschule.de"
                    value={site}
                    onChange={(e) => setSite(e.target.value)}
                    className="h-full flex-1 border-0 bg-transparent px-0 text-[15px] font-semibold shadow-none ring-0 focus-visible:ring-0 dark:bg-transparent"
                  />
                </div>
              </div>

              <div className="flex gap-3 rounded-[14px] border border-primary/20 bg-accent/60 p-4">
                <Info className="mt-0.5 size-5 shrink-0 text-primary" />
                <div className="text-[13px] leading-relaxed">
                  <p className="text-sm font-bold">Meldest du dich über Shibboleth oder SSO an?</p>
                  <p className="mt-1 text-muted-foreground">
                    Moodle Sync braucht Benutzername und Passwort direkt von Moodle. Wenn deine Hochschule nur SSO anbietet, klappt die Anmeldung meist nicht. Ob es bei dir geht, zeigt der nächste Schritt.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
                <Lock className="size-[18px] shrink-0" />
                <span>Dein Passwort wird nicht gespeichert. Kein Server dazwischen, die App spricht direkt mit deinem Moodle.</span>
              </div>

              <div className="flex gap-2.5">
                {onCancel && (
                  <Button type="button" variant="outline" className={cn(btn, "h-12")} onClick={onCancel}>
                    Abbrechen
                  </Button>
                )}
                <Button type="submit" disabled={!validSite} className={cn(btn, "h-12 flex-1 text-[15px] font-bold")}>
                  Weiter
                </Button>
              </div>
            </form>
          )}

          {step === 2 && (
            <form className="flex flex-col gap-6" onSubmit={login}>
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight">Anmelden</h1>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                  Melde dich bei <b className="text-foreground">{host}</b> mit deinen normalen Moodle-Zugangsdaten an.
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="user" className="text-sm font-bold">
                  Benutzername
                </Label>
                <Input id="user" className="h-12 rounded-xl text-[15px]" value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" autoFocus required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pass" className="text-sm font-bold">
                  Passwort
                </Label>
                <Input id="pass" type="password" className="h-12 rounded-xl text-[15px]" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" required />
              </div>
              {error && (
                <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
                  <p className="font-bold">Anmeldung nicht möglich</p>
                  <p className="mt-0.5">{error}</p>
                  <p className="mt-1.5 text-[13px] text-muted-foreground">
                    Nutzt deine Hochschule nur Shibboleth/SSO, kann Moodle Sync sich leider nicht anmelden.
                  </p>
                </div>
              )}
              <div className="flex gap-2.5">
                <Button type="button" variant="outline" className={cn(btn, "h-12")} onClick={() => setStep(1)} disabled={busy}>
                  Zurück
                </Button>
                <Button type="submit" className={cn(btn, "h-12 flex-1 text-[15px] font-bold")} disabled={busy || !user || !pass}>
                  {busy && <Loader2 className="animate-spin" />}
                  {busy ? "Verbinde…" : "Anmelden"}
                </Button>
              </div>
            </form>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-6" role="status">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight">Kurse werden eingelesen</h1>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                  Das dauert je nach Kursanzahl nur wenige Sekunden.
                </p>
              </div>
              <div className="flex flex-col gap-3 rounded-[14px] border bg-background p-4">
                <Progress value={sync?.total ? (sync.done / sync.total) * 100 : null} />
                <p className="truncate text-sm font-semibold">
                  {sync?.total ? `Kurs ${Math.min(sync.done + 1, sync.total)} von ${sync.total}` : "Verbinde mit Moodle …"}
                  {sync?.course && <span className="font-normal text-muted-foreground"> · {sync.course}</span>}
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
