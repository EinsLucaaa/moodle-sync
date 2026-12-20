import { t } from "@/lib/i18n"
import type { FileKind } from "@/lib/types"
import { cn } from "cn"

const BADGES: Record<FileKind, { label: string; color: string }> = {
  link: { label: "LINK", color: "bg-sky-500/12 text-sky-700 dark:text-sky-300" },
  pdf: { label: "PDF", color: "bg-red-500/12 text-red-700 dark:text-red-300" },
  doc: { label: "DOC", color: "bg-blue-500/12 text-blue-700 dark:text-blue-300" },
  slides: { label: "PPT", color: "bg-orange-500/12 text-orange-700 dark:text-orange-300" },
  sheet: { label: "XLS", color: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
  image: { label: "IMG", color: "bg-pink-500/12 text-pink-700 dark:text-pink-300" },
  archive: { label: "ZIP", color: "bg-slate-500/15 text-slate-700 dark:text-slate-300" },
  media: { label: "MEDIA", color: "bg-violet-500/12 text-violet-700 dark:text-violet-300" },
  code: { label: "CODE", color: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300" },
  other: { label: "DATEI", color: "bg-muted text-muted-foreground" },
}

export function FileIcon({ kind, className }: { kind: FileKind; className?: string }) {
  const { label, color } = BADGES[kind]
  return (
    <span
      aria-hidden
      className={cn("flex size-9 shrink-0 items-center justify-center rounded-[9px] text-[10px] font-extrabold tracking-wide", color, className)}
    >
      {kind === "other" ? t("DATEI") : label}
    </span>
  )
}
