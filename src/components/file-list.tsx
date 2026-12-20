import { ChevronDown, Download, Eye } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { FileIcon } from "@/components/file-icon"
import { Card, Pill } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { fileCount, formatBytes, formatShortDate } from "@/lib/format"
import { t } from "@/lib/i18n"
import type { FlatFile } from "@/lib/types"
import { cn } from "cn"

export interface FileGroup {
  key: string
  title: string
  files: FlatFile[]
}

export function FileList({
  groups,
  selected,
  showCourse,
  onToggle,
  onPreview,
  onDownload,
}: {
  groups: FileGroup[]
  selected: Set<string>
  showCourse: boolean
  onToggle: (ids: string[], on: boolean) => void
  onPreview: (file: FlatFile) => void
  onDownload: (file: FlatFile) => void
}) {
  const lastClicked = useRef<number | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const ordered = useMemo(() => groups.flatMap((g) => g.files), [groups])
  const indexOf = useMemo(() => new Map(ordered.map((f, i) => [f.id, i])), [ordered])

  function click(e: React.MouseEvent, f: FlatFile) {
    const index = indexOf.get(f.id) ?? 0
    const on = !selected.has(f.id)
    if (e.shiftKey && lastClicked.current !== null) {
      const [a, b] = [lastClicked.current, index].sort((x, y) => x - y)
      onToggle(ordered.slice(a, b + 1).map((x) => x.id), on)
    } else {
      onToggle([f.id], on)
    }
    lastClicked.current = index
  }

  const toggleCollapsed = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => {
        const ids = g.files.map((f) => f.id)
        const sel = ids.filter((id) => selected.has(id)).length
        const fresh = g.files.filter((f) => f.status !== "synced").length
        const open = !collapsed.has(g.key)
        return (
          <Card key={g.key} className="overflow-hidden">
            <div className={cn("flex items-center gap-3 bg-muted/40 px-4 py-3", open && "border-b")}>
              <Checkbox
                checked={sel === ids.length}
                indeterminate={sel > 0 && sel < ids.length}
                onCheckedChange={(on) => onToggle(ids, on)}
                aria-label={t("{title} auswählen", { title: g.title })}
              />
              <button
                type="button"
                onClick={() => toggleCollapsed(g.key)}
                aria-expanded={open}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <ChevronDown className={cn("size-[18px] shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")} />
                <h2 className="min-w-0 flex-1 truncate text-[15px] font-extrabold">{g.title}</h2>
              </button>
              {fresh > 0 ? <Pill>{t("{n} neu", { n: fresh })}</Pill> : <Pill tone="success">{t("alles geladen")}</Pill>}
              <span className="text-[13px] text-muted-foreground">
                {sel > 0 ? t("{sel}/{total} Dateien", { sel, total: ids.length }) : fileCount(ids.length)}
              </span>
            </div>
            {open && (
              <ul className="m-0 list-none px-2 py-1">
                {g.files.map((f) => {
                  const on = selected.has(f.id)
                  return (
                    <li
                      key={f.id}
                      role="checkbox"
                      aria-checked={on}
                      tabIndex={0}
                      onClick={(e) => click(e, f)}
                      onKeyDown={(e) => {
                        if (e.key === " " || e.key === "Enter") {
                          e.preventDefault()
                          onToggle([f.id], !on)
                        }
                      }}
                      className={cn(
                        "group flex min-h-14 cursor-pointer items-center gap-3 rounded-[10px] border-b px-2 py-2 outline-none transition-colors [contain-intrinsic-size:auto_56px] [content-visibility:auto] last:border-b-0 hover:bg-muted/60 focus-visible:bg-muted",
                        on && "bg-accent/60 hover:bg-accent",
                      )}
                    >
                      <Checkbox checked={on} tabIndex={-1} className="pointer-events-none" aria-hidden />
                      <FileIcon kind={f.kind} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{f.name}</p>
                        {(showCourse || f.folder || f.moduleName !== f.name) && (
                          <p className="truncate text-xs text-muted-foreground">
                            {[showCourse && f.courseName, f.moduleName !== f.name && f.moduleName, f.folder].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </div>
                      <span className="hidden w-16 text-right text-[13px] tabular-nums text-muted-foreground sm:block">
                        {f.isLink ? t("Link") : formatBytes(f.size)}
                      </span>
                      <span className="hidden w-20 text-right text-[13px] text-muted-foreground lg:block">{formatShortDate(f.modified)}</span>
                      <span className="flex w-[86px] justify-center">
                        {f.status === "new" && <Pill>{t("neu")}</Pill>}
                        {f.status === "updated" && <Pill tone="warn">{t("geändert")}</Pill>}
                        {f.status === "synced" && <Pill tone="success">{t("geladen")}</Pill>}
                      </span>
                      <span className="flex gap-0.5" onClick={(e) => e.stopPropagation()}>
                        <Tooltip>
                          <TooltipTrigger
                            render={<Button variant="ghost" size="icon" className="size-10 rounded-[10px]" aria-label={f.isLink ? t("Link öffnen") : t("Vorschau")} onClick={() => onPreview(f)} />}
                          >
                            <Eye className="size-[18px]" />
                          </TooltipTrigger>
                          <TooltipContent>{f.isLink ? t("Link öffnen") : t("Vorschau")}</TooltipContent>
                        </Tooltip>
                        {f.status !== "synced" && (
                          <Tooltip>
                            <TooltipTrigger
                              render={<Button variant="ghost" size="icon" className="size-10 rounded-[10px]" aria-label={t("Herunterladen")} onClick={() => onDownload(f)} />}
                            >
                              <Download className="size-[18px]" />
                            </TooltipTrigger>
                            <TooltipContent>{t("Herunterladen")}</TooltipContent>
                          </Tooltip>
                        )}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        )
      })}
    </div>
  )
}
