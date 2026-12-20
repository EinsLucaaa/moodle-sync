import { AlertCircle, AlertTriangle, ChevronRight, Eye, EyeOff, MoreHorizontal, Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Pill } from "@/components/page"
import { courseAbbr, courseTone, fileCount, formatBytes } from "@/lib/format"
import { t } from "@/lib/i18n"
import type { Course } from "@/lib/types"
import { cn } from "cn"

export interface CourseInfo {
  files: number
  size: number
  newCount: number
  ids: string[]
}

export function CourseBadge({ course, className }: { course: Course; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl text-[13px] font-extrabold", courseTone(course.id), className)}
    >
      {courseAbbr(course)}
    </span>
  )
}

function CourseCard({
  course,
  info,
  selectedCount,
  favorite,
  hidden,
  onOpen,
  onToggleSelect,
  onToggleFav,
  onToggleHidden,
}: {
  course: Course
  info: CourseInfo
  selectedCount: number
  favorite: boolean
  hidden: boolean
  onOpen: () => void
  onToggleSelect: (on: boolean) => void
  onToggleFav: () => void
  onToggleHidden: () => void
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
      className={cn(
        "group relative flex cursor-pointer flex-col gap-4 rounded-[18px] border bg-card p-4 text-left outline-none transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50",
        selectedCount > 0 && "border-primary/50 ring-1 ring-primary/30",
        hidden && "opacity-60",
      )}
    >
      <div className="flex items-start gap-3">
        <CourseBadge course={course} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px] font-bold leading-snug">{course.fullname}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{course.shortname}</p>
        </div>
        <div className="-mr-1 flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleFav}
            className={cn(!favorite && "opacity-0 group-hover:opacity-100 focus-visible:opacity-100")}
            aria-label={favorite ? t("Aus Favoriten entfernen") : t("Zu Favoriten")}
            aria-pressed={favorite}
          >
            <Star className={cn(favorite && "fill-amber-500 text-amber-500")} />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon-sm" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100" aria-label={t("Mehr")} />}
            >
              <MoreHorizontal />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onToggleHidden}>
                {hidden ? <Eye /> : <EyeOff />} {hidden ? t("Einblenden") : t("Ausblenden")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {course.progress != null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.min(100, course.progress)}%` }} />
        </div>
      )}

      <div className="mt-auto flex items-center gap-2 text-[13px] text-muted-foreground">
        {course.error ? (
          <span className="flex items-center gap-1.5 font-medium text-destructive">
            <AlertCircle className="size-4" /> {course.error}
          </span>
        ) : (
          <>
            <span>
              {fileCount(info.files)} · {formatBytes(info.size)}
            </span>
            {course.warning && (
              <span title={course.warning} className="text-amber-600">
                <AlertTriangle className="size-4" />
              </span>
            )}
            {info.newCount > 0 && <Pill>{t("{n} neu", { n: info.newCount })}</Pill>}
            {info.ids.length > 0 && (
              <span className="ml-auto flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                {selectedCount > 0 && <span>{t("{n} gewählt", { n: selectedCount })}</span>}
                <Checkbox
                  checked={selectedCount === info.ids.length}
                  indeterminate={selectedCount > 0 && selectedCount < info.ids.length}
                  onCheckedChange={onToggleSelect}
                  aria-label={t("Ganzen Kurs auswählen")}
                />
              </span>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export function CourseGrid({
  courses,
  hiddenCourses,
  info,
  selected,
  favs,
  onOpen,
  onToggle,
  onToggleFav,
  onToggleHidden,
}: {
  courses: Course[]
  hiddenCourses: Course[]
  info: Map<number, CourseInfo>
  selected: Set<string>
  favs: Set<number>
  onOpen: (id: number) => void
  onToggle: (ids: string[], on: boolean) => void
  onToggleFav: (id: number) => void
  onToggleHidden: (id: number) => void
}) {
  const card = (c: Course, hidden: boolean) => {
    const i = info.get(c.id) ?? { files: 0, size: 0, newCount: 0, ids: [] }
    return (
      <CourseCard
        key={c.id}
        course={c}
        info={i}
        selectedCount={i.ids.filter((id) => selected.has(id)).length}
        favorite={favs.has(c.id)}
        hidden={hidden}
        onOpen={() => onOpen(c.id)}
        onToggleSelect={(on) => onToggle(i.ids, on)}
        onToggleFav={() => onToggleFav(c.id)}
        onToggleHidden={() => onToggleHidden(c.id)}
      />
    )
  }
  const grid = "grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4"
  return (
    <div>
      <div className={grid}>{courses.map((c) => card(c, false))}</div>
      {hiddenCourses.length > 0 && (
        <Collapsible className="mt-8">
          <CollapsibleTrigger className="group flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
            <ChevronRight className="size-4 transition-transform group-data-[panel-open]:rotate-90" />
            {t("Ausgeblendet ({n})", { n: hiddenCourses.length })}
          </CollapsibleTrigger>
          <CollapsibleContent className={cn(grid, "pt-4")}>{hiddenCourses.map((c) => card(c, true))}</CollapsibleContent>
        </Collapsible>
      )}
    </div>
  )
}
