import { useMemo, useState } from "react"
import { Download, FolderOpen, TriangleAlert } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api"
import { useDownloads } from "@/lib/downloads"
import { courseCount, fileCount, formatBytes } from "@/lib/format"
import { t } from "@/lib/i18n"
import { downloadPrefs } from "@/lib/prefs"
import type { FlatFile } from "@/lib/types"

const LARGE_BYTES = 2 * 1024 ** 3

/** Optionen vor dem Start. Der Download selbst läuft danach im Hintergrund (Seite „Downloads“). */
export function DownloadDialog({
  files,
  accountId,
  onClose,
  onQueued,
}: {
  files: FlatFile[]
  accountId: string
  onClose: () => void
  onQueued: () => void
}) {
  const { enqueue } = useDownloads()
  const courseIds = useMemo(() => [...new Set(files.map((f) => f.courseId))], [files])
  const [initial] = useState(() => {
    const single = courseIds.length === 1 ? downloadPrefs.forCourse(accountId, courseIds[0]) : null
    return { prefs: single ?? downloadPrefs.global(), remembered: single !== null }
  })
  const [dest, setDest] = useState<string | null>(initial.prefs.dest)
  const [courseFolder, setCourseFolder] = useState(initial.prefs.courseFolder)
  const [sectionFolder, setSectionFolder] = useState(initial.prefs.sectionFolder)

  const totalSize = useMemo(() => files.reduce((s, f) => s + f.size, 0), [files])
  const label = courseIds.length === 1 ? files[0].courseName : courseCount(courseIds.length)

  async function pick() {
    const dir = await api.pickFolder()
    if (dir) setDest(dir)
  }

  function start() {
    if (!dest) return
    downloadPrefs.save(accountId, courseIds, { dest, courseFolder, sectionFolder })
    enqueue({ accountId, label, files, dest, courseFolder, sectionFolder })
    onQueued()
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-[20px] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-extrabold">{t("Dateien herunterladen")}</DialogTitle>
          <DialogDescription>
            {fileCount(files.length)} · {formatBytes(totalSize)} · {label}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>{t("Zielordner")}</Label>
            <button
              onClick={pick}
              className="flex min-h-12 items-center gap-3 rounded-xl border border-dashed px-3.5 py-3 text-left text-sm transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <FolderOpen className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate font-medium">{dest ?? t("Ordner auswählen…")}</span>
            </button>
            {courseIds.length === 1 && (
              <p className="text-xs text-muted-foreground">
                {initial.remembered ? t("Gemerkter Ordner für diesen Kurs.") : t("Wird für diesen Kurs gemerkt.")} {t("Beim nächsten Mal ist er schon vorausgewählt.")}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2.5">
            <Label className="cursor-pointer gap-2.5">
              <Checkbox checked={courseFolder} onCheckedChange={setCourseFolder} /> {t("Ordner pro Kurs anlegen")}
            </Label>
            <Label className="cursor-pointer gap-2.5">
              <Checkbox checked={sectionFolder} onCheckedChange={setSectionFolder} /> {t("Unterordner pro Abschnitt")}
            </Label>
            <p className="text-xs text-muted-foreground">{t("Vorhandene Dateien gleicher Größe werden übersprungen, geänderte Dateien ersetzt.")}</p>
          </div>
          {totalSize > LARGE_BYTES && (
            <Alert>
              <TriangleAlert />
              <AlertDescription>{t("Das sind {size}. Der Download kann dauern und braucht entsprechend Speicherplatz.", { size: formatBytes(totalSize) })}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" className="h-11 rounded-xl px-4" onClick={onClose}>
            {t("Abbrechen")}
          </Button>
          <Button className="h-11 gap-2 rounded-xl px-4 font-semibold" onClick={start} disabled={!dest}>
            <Download /> {t("Herunterladen")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
