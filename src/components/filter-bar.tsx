import { Search, X } from "lucide-react"
import { Card } from "@/components/page"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Kbd } from "@/components/ui/kbd"
import { KIND_LABELS, SORT_LABELS } from "@/lib/format"
import type { FileKind, SortKey } from "@/lib/types"
import { cn } from "cn"

const chip = "h-9 rounded-full border px-3.5 text-[13px] font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50"

export function FilterBar({
  inputRef,
  query,
  onQuery,
  placeholder,
  kinds,
  availableKinds,
  onKinds,
  onlyNew,
  onlyNewLocked,
  onOnlyNew,
  sort,
  onSort,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>
  query: string
  onQuery: (v: string) => void
  placeholder: string
  kinds: FileKind[]
  availableKinds: FileKind[]
  onKinds: (k: FileKind[]) => void
  onlyNew: boolean
  onlyNewLocked: boolean
  onOnlyNew: (v: boolean) => void
  sort: SortKey
  onSort: (s: SortKey) => void
}) {
  return (
    <Card className="flex flex-wrap items-center gap-2.5 px-3 py-2.5">
      <label className="flex h-11 min-w-52 flex-[1_1_220px] items-center gap-2 rounded-[10px] bg-muted px-3 text-muted-foreground">
        <Search className="size-[18px] shrink-0" />
        <span className="sr-only">Dateien durchsuchen</span>
        <input
          ref={inputRef}
          type="search"
          placeholder={placeholder}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className="min-w-0 flex-1 select-text border-0 bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button type="button" aria-label="Suche leeren" onClick={() => onQuery("")}>
            <X className="size-4" />
          </button>
        ) : (
          <Kbd>/</Kbd>
        )}
      </label>
      <div role="group" aria-label="Dateityp" className="flex flex-wrap gap-1.5">
        <button
          type="button"
          aria-pressed={kinds.length === 0}
          onClick={() => onKinds([])}
          className={cn(chip, kinds.length === 0 ? "border-foreground bg-foreground text-background" : "bg-card text-foreground/80 hover:bg-muted")}
        >
          Alle
        </button>
        {availableKinds.map((k) => {
          const on = kinds.includes(k)
          return (
            <button
              key={k}
              type="button"
              aria-pressed={on}
              onClick={() => onKinds(on ? kinds.filter((x) => x !== k) : [...kinds, k])}
              className={cn(chip, on ? "border-foreground bg-foreground text-background" : "bg-card text-foreground/80 hover:bg-muted")}
            >
              {KIND_LABELS[k]}
            </button>
          )
        })}
      </div>
      <label className={cn("flex h-11 items-center gap-2 px-2 text-[13px] font-semibold", onlyNewLocked ? "opacity-60" : "cursor-pointer")}>
        <Checkbox checked={onlyNew} disabled={onlyNewLocked} onCheckedChange={(v) => onOnlyNew(v)} />
        Nur Neues
      </label>
      <label className="flex items-center gap-2 text-[13px] font-semibold">
        Sortierung
        <Select value={sort} onValueChange={(v) => onSort(v as SortKey)} items={SORT_LABELS}>
          <SelectTrigger className="h-10 w-48 rounded-[10px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
              <SelectItem key={k} value={k}>
                {SORT_LABELS[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
    </Card>
  )
}
