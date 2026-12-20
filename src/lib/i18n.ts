import { EN } from "./en"
import { getSettings, useSettings } from "./settings"

export type Lang = "de" | "en"

export function currentLang(): Lang {
  const l = getSettings().language
  if (l !== "auto") return l
  return typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("de") ? "de" : "en"
}

/** BCP-47-Tag für Datums- und Zahlenformate. */
export const locale = () => (currentLang() === "de" ? "de-DE" : "en-GB")

/**
 * Übersetzt einen deutschen Text. Der deutsche Text ist zugleich der Schlüssel;
 * fehlt die englische Fassung, bleibt es deutsch. Platzhalter: `{name}`.
 */
export function t(de: string, vars?: Record<string, string | number>): string {
  const text = currentLang() === "en" ? (EN[de] ?? de) : de
  return vars ? text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : text
}

/** Hook, der bei Sprachwechsel neu rendert. */
export function useLang(): Lang {
  useSettings()
  return currentLang()
}
