// Inhalt: zwei Lernstände zusammenführen, je Eintrag statt je Datei.
// Einstieg: mergeProgress(a, b).
// Regeln: kommutativ, assoziativ und idempotent, sonst schrieben sich Geräte endlos gegenseitig um. Je Eintrag gewinnt das jüngste
//   updatedAt, bei Gleichstand die feste Ordnung von kanon(). Ausnahme ist openUnit: es gehört zum Gerät und kommt immer aus `a`.

import type { Progress } from './types'
import { letzteZeit, mitLetzter } from './progress'

/** JSON mit sortierten Feldern: gleicher Inhalt ergibt gleichen Text. */
export function kanon(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(kanon).join()}]`
  if (typeof x !== 'object' || x === null) return JSON.stringify(x)
  const felder = Object.entries(x).filter(([, wert]) => wert !== undefined).sort(([a], [b]) => a < b ? -1 : 1)
  return `{${felder.map(([k, wert]) => `${JSON.stringify(k)}:${kanon(wert)}`).join()}}`
}

const hoechster = <T>(a: T, b: T): T => kanon(b) > kanon(a) ? b : a
const juenger = <T extends { updatedAt: string }>(a: T, b: T): T =>
  a.updatedAt === b.updatedAt ? hoechster(a, b) : a.updatedAt > b.updatedAt ? a : b

type Verzeichnis<T> = Record<string, T>

/** Alle Einträge beider Seiten. Auch einzelne laufen durch `fuege`, damit das Ergebnis nicht von der Seite abhängt. */
function vereine<T>(a: Verzeichnis<T>, b: Verzeichnis<T>, fuege: (a: T, b: T) => T): Verzeichnis<T> {
  return Object.fromEntries(Object.keys({ ...a, ...b }).map(k => {
    const x = Object.hasOwn(a, k) ? a[k] : b[k]
    return [k, fuege(x, Object.hasOwn(b, k) ? b[k] : x)]
  }))
}

type Lektion = Progress['lessons'][string]
type Uebung = Progress['exercises'][string]

function lektion(a: Lektion, b: Lektion): Lektion {
  const last_accessed = a.last_accessed > b.last_accessed ? a.last_accessed : b.last_accessed
  return juenger({ ...a, last_accessed }, { ...b, last_accessed })
}

/** `marked` entscheidet erst nach allen anderen Feldern: ein Zwischenergebnis mit passed hat es schon gelöscht. */
function uebung(a: Uebung, b: Uebung): Uebung {
  const passed = a.passed || b.passed
  const [x, y] = [{ ...a, passed, marked: false }, { ...b, passed, marked: false }]
  const gleich = kanon(x) === kanon(y)
  const marked = gleich ? a.marked || b.marked : juenger(x, y) === x ? a.marked : b.marked
  return { ...juenger(x, y), marked: marked && !passed }
}

/** Liefert `a` selbst, wenn `b` nichts beiträgt. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const [za, zb] = [letzteZeit(a), letzteZeit(b)]
  const vonA = za === zb ? (a.lastCompletedLesson ?? '') >= (b.lastCompletedLesson ?? '') : za > zb
  const neu = mitLetzter({
    ...vereine<unknown>({ ...a }, { ...b }, hoechster) as unknown as Progress, // Felder, die diese Fassung nicht kennt
    lessons: vereine(a.lessons, b.lessons, lektion),
    exercises: vereine(a.exercises, b.exercises, uebung),
    cards: vereine(a.cards, b.cards, juenger),
    concepts: vereine(a.concepts, b.concepts, juenger),
    units: vereine(a.units, b.units, (x, y) =>
      x.completedAt === y.completedAt ? hoechster(x, y) : x.completedAt > y.completedAt ? x : y),
    placement: a.placement && b.placement ? juenger(a.placement, b.placement) : a.placement ?? b.placement,
    settings: juenger(a.settings, b.settings),
    openUnit: a.openUnit,
  }, vonA ? a.lastCompletedLesson : b.lastCompletedLesson, vonA ? za : zb)
  return kanon(neu) === kanon(a) ? a : neu
}
