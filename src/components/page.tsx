import { cn } from "cn"

export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn("flex flex-wrap items-center justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="text-[30px] font-extrabold leading-tight tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </header>
  )
}

type Tone = "primary" | "success" | "warn" | "neutral" | "danger"
const TONES: Record<Tone, string> = {
  primary: "bg-accent text-accent-foreground",
  success: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  warn: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  neutral: "bg-muted text-muted-foreground",
  danger: "bg-destructive/10 text-destructive",
}

export function Pill({ tone = "primary", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-bold", TONES[tone], className)}>
      {children}
    </span>
  )
}

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-[18px] border bg-card", className)} {...props} />
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[13px] font-bold uppercase tracking-wider text-muted-foreground">{children}</h2>
}

/** Einheitlicher Button im Stil des Designs (44 px hoch, 12 px Radius). */
export const btn = "h-11 gap-2 rounded-xl px-4 text-sm font-semibold"
