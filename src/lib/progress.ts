// Inhalt: Lernstand als reine Funktionen; jede Änderung liefert ein neues Objekt, ohne Wirkung dasselbe.
// Einstieg: emptyProgress, parseProgress; gespeichert wird in progressStore.ts.
// Regeln: `now` ist ein Date, `today` ein lokales JJJJ-MM-TT. Vorlage der Semantik: database.py, ui_today.py.

import type { PackedUnit, Progress, Topic } from './types'
import { answerCard as kartenregel, DEFAULT_PROFILE_ID, DEFAULT_TELLERRAND_PCT, MAX_TELLERRAND_PCT, TOPICS } from './planner'
import { bool, eins, ganz, kennung, liste, nullbar, objekt, optional, tag, text, verzeichnis, zeitpunkt, type Pruefer } from './pruefen'

/** „Nie geändert“: verliert beim späteren Zusammenführen gegen jede echte Änderung. */
const NIE = new Date(0).toISOString()

/** Zeitstempel einer Änderung: nie vor dem bisherigen, sonst verlöre sie nach einer vorgehenden Uhr beim Abgleich. */
export const stempel = (now: Date, bisher = NIE): string => new Date(Math.max(now.getTime(), Date.parse(bisher) + 1)).toISOString()

/** Wann lastCompletedLesson gesetzt wurde; '' ohne. lastCompletedAt steht nur da, wenn es vom Eintrag der Lektion abweicht. */
export const letzteZeit = (p: Progress): string => p.lastCompletedLesson === null ? ''
  : p.lastCompletedAt ?? p.lessons[p.lastCompletedLesson]?.updatedAt ?? NIE

export const mitLetzter = (p: Progress, id: string | null, zeit: string): Progress => ({
  ...p, lastCompletedLesson: id, lastCompletedAt: id === null || zeit === (p.lessons[id]?.updatedAt ?? NIE) ? undefined : zeit,
})

/** Signatur von planner.answerCard; `known` = gewusst. */
export type Kartenregel = (state: { box: number; due: string } | null, known: boolean, today: string) => { box: number; due: string }

export const emptyProgress = (): Progress => ({
  v: 1, lessons: {}, exercises: {}, cards: {}, units: {}, concepts: {}, placement: null,
  settings: { profile_id: DEFAULT_PROFILE_ID, tellerrand_pct: DEFAULT_TELLERRAND_PCT, updatedAt: NIE },
  lastCompletedLesson: null, openUnit: null,
})

const signatur: Pruefer = (x, wo) => { liste(() => {})(x, wo); tag((x as unknown[])[0], `${wo}[0]`) }

const FORM = objekt({
  v: eins(1),
  lessons: verzeichnis(objekt({ completed: bool, last_accessed: zeitpunkt, updatedAt: zeitpunkt })),
  exercises: verzeichnis(objekt({ passed: bool, marked: bool, updatedAt: zeitpunkt })),
  cards: verzeichnis(objekt({ box: ganz(1, 5), due: tag, updatedAt: zeitpunkt })),
  units: verzeichnis(objekt({
    day: tag, lesson_id: nullbar(text), exercise_id: nullbar(text), cards_count: ganz(0), completedAt: zeitpunkt,
  })),
  concepts: verzeichnis(objekt({ checked: bool, updatedAt: zeitpunkt })),
  placement: nullbar(objekt({ levels: verzeichnis(ganz(0), eins(...TOPICS)), updatedAt: zeitpunkt })),
  settings: objekt({ profile_id: kennung, tellerrand_pct: ganz(0, MAX_TELLERRAND_PCT), updatedAt: zeitpunkt }),
  lastCompletedLesson: nullbar(text), lastCompletedAt: optional(zeitpunkt),
  openUnit: nullbar(objekt({
    unit_id: kennung, card_ids: liste(text), lesson_id: nullbar(text), lesson_reason: nullbar(text),
    exercise_id: nullbar(text), signature: signatur,
  })),
})

/** null = noch nichts gespeichert. Alles andere muss vollständig stimmen, sonst wirft es. */
export function parseProgress(raw: string | null): Progress {
  if (raw === null) return emptyProgress()
  const x: unknown = JSON.parse(raw)
  FORM(x, 'Lernstand')
  return x as Progress
}

export function completeLesson(p: Progress, id: string, now: Date): Progress {
  const t = stempel(now, p.lessons[id]?.updatedAt)
  const neu = { ...p, lessons: { ...p.lessons, [id]: { completed: true, last_accessed: t, updatedAt: t } } }
  const davor = letzteZeit(p)
  return mitLetzter(neu, id, davor < t ? t : stempel(now, davor))
}

/** Haken zurücknehmen; lastCompletedLesson bleibt wie in der Vorlage stehen. */
export function reopenLesson(p: Progress, id: string, now: Date): Progress {
  if (!p.lessons[id]) return p
  const t = stempel(now, p.lessons[id].updatedAt)
  const neu = { ...p, lessons: { ...p.lessons, [id]: { completed: false, last_accessed: t, updatedAt: t } } }
  return p.lastCompletedLesson === id ? mitLetzter(neu, id, letzteZeit(p)) : neu
}

/** updatedAt bleibt: bloßes Ansehen darf beim Zusammenführen keinen Haken von einem anderen Gerät schlagen. */
export function visitLesson(p: Progress, id: string, now: Date): Progress {
  const alt = p.lessons[id] ?? { completed: false, updatedAt: NIE }
  return { ...p, lessons: { ...p.lessons, [id]: { ...alt, last_accessed: now.toISOString() } } }
}

/** Bestandenes bleibt bestanden und wird nicht vorgemerkt. */
export function markExercise(p: Progress, id: string, marked: boolean, now: Date): Progress {
  const alt = p.exercises[id]
  const passed = alt?.passed ?? false
  return { ...p, exercises: { ...p.exercises, [id]: { passed, marked: marked && !passed, updatedAt: stempel(now, alt?.updatedAt) } } }
}

/** Übung am Mac bestanden; die Vormerkung entfällt. */
export function passExercise(p: Progress, id: string, now: Date): Progress {
  const alt = p.exercises[id]
  if (alt?.passed && !alt.marked) return p
  return { ...p, exercises: { ...p.exercises, [id]: { passed: true, marked: false, updatedAt: stempel(now, alt?.updatedAt) } } }
}

/** Eine heute schon beantwortete Karte bleibt unverändert. */
export function answerCard(p: Progress, id: string, known: boolean, today: string, now: Date,
  regel: Kartenregel = kartenregel): Progress {
  const alt = p.cards[id] ?? null
  if (alt && alt.due > today) return p
  const { box, due } = regel(alt, known, today)
  return { ...p, cards: { ...p.cards, [id]: { box, due, updatedAt: stempel(now, alt?.updatedAt) } } }
}

export function setConcept(p: Progress, id: string, checked: boolean, now: Date): Progress {
  return { ...p, concepts: { ...p.concepts, [id]: { checked, updatedAt: stempel(now, p.concepts[id]?.updatedAt) } } }
}

/** Ersetzt die ganze Einstufung. */
export function setPlacement(p: Progress, levels: Partial<Record<Topic, number>>, now: Date): Progress {
  return { ...p, placement: { levels, updatedAt: stempel(now, p.placement?.updatedAt) } }
}

export function setSettings(p: Progress, patch: Partial<Pick<Progress['settings'], 'profile_id' | 'tellerrand_pct'>>, now: Date): Progress {
  const neu = { ...p.settings, ...patch, updatedAt: stempel(now, p.settings.updatedAt) }
  const pct = Number.isFinite(neu.tellerrand_pct) ? neu.tellerrand_pct : p.settings.tellerrand_pct
  return { ...p, settings: { ...neu, tellerrand_pct: Math.max(0, Math.min(MAX_TELLERRAND_PCT, Math.round(pct))) } }
}

export const setOpenUnit = (p: Progress, unit: PackedUnit | null): Progress => ({ ...p, openUnit: unit })

/** Offene Einheit genau einmal buchen; ob sie erledigt ist, prüft der Aufrufer. openUnit bleibt bis „Nächste Einheit“. */
export function closeUnit(p: Progress, now: Date): Progress {
  const u = p.openUnit
  if (!u || p.units[u.unit_id] || (!u.card_ids.length && !u.lesson_id && !u.exercise_id)) return p
  return { ...p, units: { ...p.units, [u.unit_id]: {
    day: u.signature[0], lesson_id: u.lesson_id, exercise_id: u.exercise_id,
    cards_count: u.card_ids.length, completedAt: now.toISOString(),
  } } }
}

/** Für Planung: Vorgemerktes blockiert nicht. Zähler bekommen stattdessen p.exercises. */
export const erledigteUebungen = (p: Progress): Record<string, { passed: boolean }> =>
  Object.fromEntries(Object.entries(p.exercises).map(([id, e]) => [id, { passed: e.passed || e.marked }]))
