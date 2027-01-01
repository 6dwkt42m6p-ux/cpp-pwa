// Inhalt: Tageseinheit halten, buchen und anzeigen helfen (Vorlage: _held_unit, settle_unit in ui_today.py).
// Einstieg: halteEinheit (Bereich „Heute“), bucheFertige (überall), planeEinheit.
// Regeln: rein; jede Funktion liefert ohne Wirkung denselben Lernstand zurück, sonst entstünden Speicherschleifen.

import type { Bundle, PackedUnit, Profile, Progress } from './types'
import { buildPath, find, isDone, markKnown, nextOpen, type Step } from './learningPath'
import {
  buildDailyUnit, DEFAULT_PROFILE_ID, knownLessonIds, packUnit, restoreUnit, unitDone, type CardStates, type DailyUnit,
} from './planner'
import { closeUnit, erledigteUebungen, setOpenUnit } from './progress'

/** Lokaler Kalendertag als JJJJ-MM-TT. */
export function tagVon(d: Date): string {
  const zwei = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`
}

/** Gespeichertes Profil, sonst das Standardprofil, sonst das erste des Pakets. */
export const profilFuer = (profiles: readonly Profile[], id: string): Profile | undefined =>
  profiles.find(p => p.id === id) ?? profiles.find(p => p.id === DEFAULT_PROFILE_ID) ?? profiles[0]

/** Die Einheit gilt, bis sich Tag (erstes Element), Profil, Anteil oder Einstufung ändern. */
const signatur = (today: string, profileId: string, p: Progress): PackedUnit['signature'] =>
  [today, profileId, p.settings.tellerrand_pct, Object.entries(p.placement?.levels ?? {}).sort(([a], [b]) => a.localeCompare(b))]

/** Die heutige Einheit; `neu` ist gesetzt, wenn sich die gespeicherte ändern muss (null = leeren). */
export function planeEinheit(p: Progress, bundle: Bundle, today: string): { unit: DailyUnit | null; neu?: PackedUnit | null } {
  const profile = profilFuer(bundle.profiles, p.settings.profile_id)
  if (!profile) return { unit: null }
  const sig = signatur(today, profile.id, p)
  const { curriculum, exercises, cards } = bundle
  // Ein späterer Tag gilt auch: er stammt aus einem Fenster nach Mitternacht oder einer anderen Zeitzone.
  const [tag, ...rest] = p.openUnit?.signature ?? ['']
  if (p.openUnit && String(tag) >= today && JSON.stringify(rest) === JSON.stringify(sig.slice(1))) {
    const unit = restoreUnit(p.openUnit, curriculum, exercises, cards)
    if (unit) return { unit }
  }
  const unit = buildDailyUnit(profile, curriculum, exercises, cards, p.lessons, erledigteUebungen(p), p.cards,
    p.placement?.levels ?? {}, Object.keys(p.units).length, today, p.settings.tellerrand_pct, p.lastCompletedLesson)
  if (!unit.empty) return { unit, neu: { ...packUnit(unit), signature: sig } }
  return p.openUnit ? { unit, neu: null } : { unit }
}

/** Offene Einheit buchen, sobald alle Teile erledigt sind; jede zählt nur einmal. */
export function bucheFertige(p: Progress, now: Date): Progress {
  const u = p.openUnit
  return u && !p.units[u.unit_id] && unitDone(u, p.cards, p.lessons, erledigteUebungen(p)) ? closeUnit(p, now) : p
}

/** Erst Fertiges buchen (auch von gestern), dann die gültige Einheit festhalten. */
export function halteEinheit(p: Progress, bundle: Bundle, today: string, now: Date): Progress {
  const gebucht = bucheFertige(p, now)
  const { neu } = planeEinheit(gebucht, bundle, today)
  return neu === undefined ? gebucht : setOpenUnit(gebucht, neu)
}

/** Noch nicht beantwortet oder wieder fällig. */
export const offeneKarten = <T extends { id: string }>(cards: readonly T[], states: CardStates, today: string): T[] =>
  cards.filter(c => !states[c.id] || states[c.id].due <= today)

/** Ziel von „Weiter mit …“: die heutige Lektion, sonst der nächste offene Schritt im Pfad. */
export function startSchritt(p: Progress, bundle: Bundle, lessonId: string | null): Step | null {
  const { curriculum, exercises } = bundle
  const path = markKnown(buildPath(curriculum, exercises), exercises, knownLessonIds(curriculum, p.placement?.levels ?? {}))
  const uebungen = erledigteUebungen(p)
  const geplant = lessonId ? find(path, 'lesson', lessonId) : null
  return geplant && !isDone(geplant, p.lessons, uebungen) ? geplant : nextOpen(path, p.lessons, uebungen)
}

/** Namen wie __foo__ außerhalb von Code wörtlich lassen; Markdown machte daraus Fettdruck. */
export const kartentext = (text: string): string =>
  text.split(/(```[\s\S]*?```|`[^`]*`)/).map((teil, i) => i % 2 ? teil : teil.replaceAll('__', '\\_\\_')).join('')
