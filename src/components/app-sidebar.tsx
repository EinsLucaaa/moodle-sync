import { Check, ChevronsUpDown, Download, FileStack, Home, LayoutGrid, Moon, Plus, RefreshCw, SlidersHorizontal, Sparkles, Star, Trash2 } from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Switch } from "@/components/ui/switch"
import { t } from "@/lib/i18n"
import type { Account } from "@/lib/types"
import { cn } from "cn"

export type NavView = "home" | "courses" | "files" | "new" | "downloads" | "favorites" | "settings"

export function AccountAvatar({ account, className }: { account: Account; className?: string }) {
  return (
    <Avatar className={className}>
      {account.icon && <AvatarImage src={account.icon} alt="" />}
      <AvatarFallback className="bg-orange-500/15 text-xs font-extrabold text-orange-700 dark:text-orange-300">
        {(account.fullname || account.siteName || account.username)
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase()}
      </AvatarFallback>
    </Avatar>
  )
}

function NavItem({
  icon: Icon,
  label,
  active,
  badge,
  strongBadge,
  onClick,
}: {
  icon: typeof Home
  label: string
  active: boolean
  badge?: number
  strongBadge?: boolean
  onClick: () => void
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
          active ? "bg-accent font-bold text-primary" : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <Icon className="size-5 shrink-0" />
        <span className="flex-1 truncate">{label}</span>
        {!!badge && (
          <span
            className={cn(
              "flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-bold",
              active ? "bg-primary text-primary-foreground" : "bg-accent text-primary",
              strongBadge === false && "bg-muted text-muted-foreground",
            )}
          >
            {badge}
          </span>
        )}
      </button>
    </li>
  )
}

export function AppSidebar({
  accounts,
  active,
  demo,
  view,
  newCount,
  downloadCount,
  onView,
  onSelectAccount,
  onAddAccount,
  onRemoveAccount,
}: {
  accounts: Account[]
  active: Account | null
  demo: boolean
  view: NavView | null
  newCount: number
  downloadCount: number
  onView: (view: NavView) => void
  onSelectAccount: (id: string) => void
  onAddAccount: () => void
  onRemoveAccount: (account: Account) => void
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme === "dark"
  const item = (id: NavView, label: string, icon: typeof Home, badge?: number) => (
    <NavItem icon={icon} label={label} active={view === id} badge={badge} onClick={() => onView(id)} />
  )
  return (
    <nav aria-label={t("Hauptnavigation")} className="flex w-65 shrink-0 flex-col gap-5 overflow-y-auto rounded-[20px] bg-card px-3.5 py-5">
      <div className="flex items-center gap-2.5 px-2">
        <span className="flex size-9 items-center justify-center rounded-[11px] bg-primary text-primary-foreground">
          <RefreshCw className="size-5" strokeWidth={2.2} />
        </span>
        <span className="text-[17px] font-extrabold tracking-tight">Moodle Sync</span>
        {demo && <Badge variant="secondary">{t("Demo")}</Badge>}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("Konto wechseln")}
          className="flex min-h-14 w-full items-center gap-2.5 rounded-[14px] border bg-background p-2.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {active ? <AccountAvatar account={active} className="size-9" /> : <span className="size-9 rounded-full bg-muted" />}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-bold">{active?.fullname || active?.username || t("Kein Konto")}</span>
            <span className="truncate text-xs text-muted-foreground">{active?.siteName || t("Anmelden")}</span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t("Konten")}</DropdownMenuLabel>
            {accounts.map((a) => (
              <DropdownMenuItem key={a.id} onClick={() => onSelectAccount(a.id)} className="gap-2.5">
                <AccountAvatar account={a} className="size-6" />
                <span className="min-w-0 flex-1 truncate">{a.siteName || a.siteUrl}</span>
                {a.id === active?.id && <Check className="size-4" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onAddAccount}>
            <Plus /> {t("Konto hinzufügen")}
          </DropdownMenuItem>
          {active && (
            <DropdownMenuItem variant="destructive" onClick={() => onRemoveAccount(active)}>
              <Trash2 /> {t("Konto entfernen")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {item("home", t("Übersicht"), Home)}
        {item("courses", t("Kurse"), LayoutGrid)}
        {item("files", t("Alle Dateien"), FileStack)}
        {item("new", t("Neu seit Download"), Sparkles, newCount)}
        {item("downloads", t("Downloads"), Download, downloadCount)}
        {item("favorites", t("Favoriten"), Star)}
      </ul>

      <div className="mt-auto flex flex-col gap-1 border-t pt-3.5">
        <ul className="m-0 flex list-none flex-col gap-1 p-0">{item("settings", t("Einstellungen"), SlidersHorizontal)}</ul>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-muted">
          <Moon className="size-5 shrink-0" />
          <span className="flex-1">{t("Dunkles Design")}</span>
          <Switch checked={dark} onCheckedChange={(on) => setTheme(on ? "dark" : "light")} aria-label={t("Dunkles Design")} />
        </label>
        <p className="mx-3 mt-1.5 text-xs text-muted-foreground">{t("Version {version}", { version: __APP_VERSION__ })}</p>
      </div>
    </nav>
  )
}
