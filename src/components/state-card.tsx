import { cn } from "cn"

type Tone = "neutral" | "success" | "warn" | "danger"
const TONES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  success: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  warn: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  danger: "bg-destructive/10 text-destructive",
}

/** Leer- und Fehlerzustand: erklärt, was los ist, und bietet höchstens einen nächsten Schritt. */
export function StateCard({
  icon: Icon,
  tone = "neutral",
  title,
  text,
  children,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>
  tone?: Tone
  title: string
  text?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("mx-auto flex max-w-md flex-col items-center gap-3 rounded-[20px] border bg-card p-8 text-center", className)}>
      <span className={cn("flex size-16 items-center justify-center rounded-full", TONES[tone])}>
        <Icon className="size-7" />
      </span>
      <h2 className="text-[19px] font-extrabold">{title}</h2>
      {text && <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>}
      {children && <div className="mt-1 flex flex-wrap justify-center gap-2.5">{children}</div>}
    </div>
  )
}
