// Inhalt: Lernserie = Tage in Folge mit Aktivität (Vorlage: get_streak in database.py, dazu die Einheiten).
// Einstieg: serie.
// Regeln: rein, `today` ist Parameter; Zeitpunkte zählen am lokalen Tag. Ohne Eintrag heute beginnt die Serie gestern.

import { tagVon } from './einheit'
import type { Progress } from './types'

// Mittags rechnen: die Sommerzeit verschiebt Mitternacht, nie den Kalendertag um 12 Uhr.
function vortag(tag: string): string {
  const [j, m, t] = tag.split('-').map(Number)
  return tagVon(new Date(j, m - 1, t - 1, 12))
}

export function serie(p: Progress, today: string): number {
  const zeiten = [
    ...Object.values(p.lessons).map(l => l.last_accessed),
    ...Object.values(p.exercises).filter(e => e.passed).map(e => e.updatedAt),
  ]
  const tage = new Set(Object.values(p.units).map(u => u.day))
  for (const zeit of zeiten) tage.add(tagVon(new Date(zeit)))

  let tag = tage.has(today) ? today : vortag(today)
  let n = 0
  for (; tage.has(tag); tag = vortag(tag)) n++
  return n
}
