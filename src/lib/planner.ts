// Inhalt: Lernplanung (Leitner, Einstufung, Tageseinheit, Skill-Matrix), Übertragung von CppLearning/planner.py.
// Regeln: Python ist Referenz; Änderungen dort zuerst, dann Fixtures neu erzeugen (logik.test.ts vergleicht exakt).
// Rein: kein Speicher, kein Zufall, `today` (JJJJ-MM-TT) ist Parameter, Eingaben bleiben unverändert.
// Mengen sind immer Set<string>. Ergebnisfelder heißen wie in Python.
import type { Card, Chapter, Exercise, Lesson, PackedUnit, PlacementQuestion, Profile, Topic } from './types'

export const TOPICS: readonly Topic[] = ['grundlagen', 'cpp', 'architektur', 'cuda', 'adas', 'interview']
export const DEFAULT_PROFILE_ID = 'adas_embedded'
export const DEFAULT_TELLERRAND_PCT = 20
export const MAX_TELLERRAND_PCT = 50
export const BOX_INTERVALS: Readonly<Record<number, number>> = { 1: 1, 2: 3, 3: 7, 4: 16, 5: 35 }
export const SAFE_BOX = 3
export const CARDS_PER_UNIT = 12
const MAX_BOX = 5

export type LessonProgress = Readonly<Record<string, { completed?: boolean; last_accessed?: string | null }>>
export type ExerciseProgress = Readonly<Record<string, { passed?: boolean }>>
export interface CardState { box: number; due: string }
export type CardStates = Readonly<Record<string, CardState>>
export type Placement = Readonly<Partial<Record<Topic, number>>>
export type PathLesson = Lesson & { chapter_id: string; core: boolean }
export type LessonReason = 'grundlagen' | 'kern' | 'schwerpunkt' | 'tellerrand' | 'ueber_ziel'
export interface DailyUnit { unit_id: string; cards: Card[]; lesson: PathLesson | null; lesson_reason: string | null
  exercise: Exercise | null; empty: boolean }
export type UnitIds = Omit<PackedUnit, 'signature'>
export interface PlacementRow { topic: Topic; known: number; total: number; chapter: Chapter | null }
export interface SkillRow { topic: Topic; target_level: number; weight: number; focus: boolean
  lessons_done: number; lessons_known: number; lessons_total: number; exercises_passed: number; exercises_total: number
  cards_safe: number; cards_total: number; done: number; required: number }

/** Eigener Eintrag oder undefined (nie etwas vom Prototyp). */
function own<T>(record: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined
}

/** Stringvergleich wie Python: nach Codepunkten, nicht nach UTF-16-Einheiten oder Sprache. */
function compare(a: string, b: string): number {
  const x = Array.from(a), y = Array.from(b)
  for (let i = 0; i < x.length && i < y.length; i++) {
    const d = x[i].codePointAt(0)! - y[i].codePointAt(0)!
    if (d) return d
  }
  return x.length - y.length
}

/** int(round(x)) aus Python: bei genau ,5 zur geraden Zahl. */
function roundHalfEven(x: number): number {
  const low = Math.floor(x), rest = x - low
  if (rest !== 0.5) return rest > 0.5 ? low + 1 : low
  return low % 2 === 0 ? low : low + 1
}

/** Kalenderrechnung in UTC, damit Zeitzone und Zeitumstellung keine Rolle spielen. */
function addDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Profil mit dieser ID; unbekannt oder leer -> DEFAULT_PROFILE_ID. */
export function getProfile(profiles: readonly Profile[], profileId: string | null | undefined): Profile {
  const byId = new Map(profiles.map((p) => [p.id, p]))
  const found = byId.get(profileId ?? '') ?? byId.get(DEFAULT_PROFILE_ID)
  if (!found) throw new Error(`Profil ${DEFAULT_PROFILE_ID} fehlt`)
  return found
}

function doneIds(progress: LessonProgress): Set<string> {
  return new Set(Object.keys(progress).filter((id) => progress[id].completed))
}

function passedIds(progress: ExerciseProgress): Set<string> {
  return new Set(Object.keys(progress).filter((id) => progress[id].passed))
}

/** Alle Lektionen in Inhaltsreihenfolge, als Kopie mit chapter_id und core. */
function allLessons(curriculum: readonly Chapter[]): PathLesson[] {
  return curriculum.flatMap((chapter) =>
    (chapter.lessons ?? []).map((lesson) => ({ ...lesson, chapter_id: chapter.id, core: Boolean(chapter.core) })))
}

// ── Karten ───────────────────────────────────────────────────────────────────

/** Neuer Leitner-Stand: gewusst -> nächstes Fach (höchstens 5), sonst Fach 1; ohne Stand = Fach 1. */
export function answerCard(cardState: CardState | null | undefined, known: boolean, today: string): CardState {
  const box = known ? Math.min((cardState?.box ?? 1) + 1, MAX_BOX) : 1
  return { box, due: addDays(today, BOX_INTERVALS[box]) }
}

/**
 * Heute fällige Karten, höchstens `limit` (undefined/null = alle).
 * Erst beantwortete mit due <= today (älteste zuerst), dann neue in Inhaltsreihenfolge; neu nur,
 * wenn die Lektion abgeschlossen oder in knownLessons ist.
 */
export function dueCards(cards: readonly Card[], cardStates: CardStates, lessonProgress: LessonProgress,
  knownLessons: ReadonlySet<string>, today: string, limit?: number | null): Card[] {
  const unlocked = new Set([...doneIds(lessonProgress), ...knownLessons])
  const review: { card: Card; due: string }[] = []
  const fresh: Card[] = []
  for (const card of cards) {
    const state = own(cardStates, card.id)
    if (!state) {
      if (card.lesson_id !== undefined && unlocked.has(card.lesson_id)) fresh.push(card)
    } else if (state.due <= today) {
      review.push({ card, due: state.due })
    }
  }
  review.sort((a, b) => compare(a.due, b.due))
  return [...review.map((r) => r.card), ...fresh].slice(0, limit ?? undefined)
}

// ── Einstufung ───────────────────────────────────────────────────────────────

/** Bekanntes Level je Thema: ab 2/3 richtig, lückenlos ab Level 1; 0 = nichts. */
export function evaluatePlacement(questions: readonly PlacementQuestion[],
  answers: Readonly<Record<string, number>>): Record<Topic, number> {
  const result = {} as Record<Topic, number>
  for (const topic of TOPICS) {
    let level = 0
    for (;;) {
      const asked = questions.filter((q) => q.topic === topic && q.level === level + 1)
      const right = asked.filter((q) => own(answers, q.id) === q.answer_index).length
      if (!asked.length || 3 * right < 2 * asked.length) break
      level++
    }
    result[topic] = level
  }
  return result
}

/** IDs der Lektionen, deren Level laut Einstufung schon bekannt ist. */
export function knownLessonIds(curriculum: readonly Chapter[], placement: Placement): Set<string> {
  return new Set(allLessons(curriculum).filter((l) => l.level <= (placement[l.topic] ?? 0)).map((l) => l.id))
}

/** Je Thema (ohne interview): bekannte und alle Lektionen, Kapitel der ersten nicht bekannten. */
export function placementOverview(curriculum: readonly Chapter[], placement: Placement): PlacementRow[] {
  const known = knownLessonIds(curriculum, placement)
  return TOPICS.filter((t) => t !== 'interview').map((topic) => {
    const mine = curriculum.flatMap((chapter) =>
      chapter.lessons.filter((l) => l.topic === topic).map((l) => ({ id: l.id, chapter })))
    return { topic, known: mine.filter((m) => known.has(m.id)).length, total: mine.length,
      chapter: mine.find((m) => !known.has(m.id))?.chapter ?? null }
  })
}

// ── Tageseinheit ─────────────────────────────────────────────────────────────

/** floor((n+1)*b) > floor(n*b), mit b in Prozent. */
export function tellerrandDue(unitsDone: number, tellerrandPct: number): boolean {
  const pct = roundHalfEven(tellerrandPct)
  return Math.floor(((unitsDone + 1) * pct) / 100) > Math.floor((unitsDone * pct) / 100)
}

function pickLesson(profile: Profile, lessons: readonly PathLesson[], covered: ReadonlySet<string>,
  unitsDone: number, tellerrandPct: number): [PathLesson | null, LessonReason | null] {
  const open = lessons.filter((l) => !covered.has(l.id))
  if (!open.length) return [null, null]
  // Grundlagen gehen immer vor: alles andere setzt sie voraus
  const basics = open.find((l) => l.topic === 'grundlagen')
  if (basics) return [basics, 'grundlagen']
  const target = profile.target_level
  const within = open.filter((l) => l.level <= target[l.topic])
  const outside = tellerrandDue(unitsDone, tellerrandPct)
  const core = open.filter((l) => l.core)
  // Kern und Schwerpunkt wechseln sich ab; Tellerrand-Einheiten zählen dabei nicht mit
  const ownUnits = unitsDone - Math.floor((unitsDone * roundHalfEven(tellerrandPct)) / 100)
  if (core.length && (!within.length || (!outside && ownUnits % 2 === 0))) return [core[0], 'kern']
  let pool = within.length ? within : open
  const focus = new Set<Topic>(profile.focus)
  const side = pool.filter((l) => !focus.has(l.topic) === outside)
  if (side.length) pool = side
  if (core.length) {
    // Interview-Niveau erst nach dem Kern; das Thema der nächsten Kern-Lektion hat schon eigene Einheiten
    pool = pool.filter((l) => l.level < 3 && l.topic !== core[0].topic)
    if (!pool.length) return [core[0], 'kern']
  }

  /** Gewicht mal offener Anteil als Bruch [Zähler, Nenner]. */
  const score = (topic: Topic): [number, number] => {
    const total = lessons.filter((l) => l.topic === topic && (!within.length || l.level <= target[topic]))
    const stillOpen = total.filter((l) => !covered.has(l.id)).length
    return [(profile.weights[topic] ?? 0) * stillOpen, total.length]
  }

  // Nur echt größer gewinnt -> bei Gleichstand die Reihenfolge aus TOPICS
  const topics = new Set(pool.map((l) => l.topic))
  const best = TOPICS.filter((t) => topics.has(t)).reduce((a, b) => {
    const [an, ad] = score(a), [bn, bd] = score(b)
    return bn * ad > an * bd ? b : a
  })
  const lesson = pool.filter((l) => l.topic === best).reduce((a, b) => (b.level < a.level ? b : a))
  if (!within.length) return [lesson, 'ueber_ziel']
  return [lesson, focus.has(best) ? 'schwerpunkt' : 'tellerrand']
}

/** Offene Übung zu einer schon behandelten oder der heutigen Lektion, sonst null. */
function pickExercise(profile: Profile, exercises: readonly Exercise[], passed: ReadonlySet<string>,
  lessonProgress: LessonProgress, known: ReadonlySet<string>, lesson: PathLesson | null,
  lastCompleted: string | null | undefined): Exercise | null {
  const done = doneIds(lessonProgress)
  // Neueste zuerst; bei gleichem Zeitstempel bleibt die Reihenfolge des Lernstands (Python: zufällig)
  const recent = [...done].sort((a, b) =>
    compare(lessonProgress[b].last_accessed || '', lessonProgress[a].last_accessed || ''))
  if (lastCompleted && done.has(lastCompleted)) recent.unshift(lastCompleted)
  const order = [...recent, ...(lesson ? [lesson.id] : []), ...[...known].filter((id) => !done.has(id)).sort(compare)]
  const rank = new Map<string, number>()
  for (const id of order) if (!rank.has(id)) rank.set(id, rank.size)
  const target = profile.target_level
  const key = (e: Exercise): [number, number] => [Number(e.level > target[e.topic]), rank.get(e.lesson_id!)!]
  const candidates = exercises.filter((e) => !passed.has(e.id) && e.lesson_id !== undefined && rank.has(e.lesson_id))
  if (!candidates.length) return null
  return candidates.reduce((a, b) => {
    const [ao, ar] = key(a), [bo, br] = key(b)
    return bo < ao || (bo === ao && br < ar) ? b : a
  })
}

/** Die heutige Lerneinheit; unit_id = "JJJJ-MM-TT-<unitsDone+1>". */
export function buildDailyUnit(profile: Profile, curriculum: readonly Chapter[], exercises: readonly Exercise[],
  cards: readonly Card[], lessonProgress: LessonProgress, exerciseProgress: ExerciseProgress, cardStates: CardStates,
  placement: Placement, unitsDone: number, today: string, tellerrandPct: number = DEFAULT_TELLERRAND_PCT,
  lastCompleted: string | null = null): DailyUnit {
  const known = knownLessonIds(curriculum, placement)
  const covered = new Set([...known, ...doneIds(lessonProgress)])
  const [lesson, reason] = pickLesson(profile, allLessons(curriculum), covered, unitsDone, tellerrandPct)
  const exercise = pickExercise(profile, exercises, passedIds(exerciseProgress), lessonProgress, known, lesson,
    lastCompleted)
  const due = dueCards(cards, cardStates, lessonProgress, known, today, CARDS_PER_UNIT)
  return { unit_id: `${today}-${unitsDone + 1}`, cards: due, lesson, lesson_reason: reason, exercise,
    empty: !(due.length || lesson || exercise) }
}

// ── Offene Einheit ───────────────────────────────────────────────────────────

/** Einheit als speicherbares Objekt: nur IDs. `signature` ergänzt der Aufrufer. */
export function packUnit(unit: DailyUnit): UnitIds {
  return { unit_id: unit.unit_id, card_ids: unit.cards.map((c) => c.id), lesson_id: unit.lesson?.id ?? null,
    lesson_reason: unit.lesson_reason, exercise_id: unit.exercise?.id ?? null }
}

/** Gegenstück zu packUnit(); null, wenn Lektion, Übung oder eine Karte nicht mehr existiert. */
export function restoreUnit(packed: UnitIds, curriculum: readonly Chapter[], exercises: readonly Exercise[],
  cards: readonly Card[]): DailyUnit | null {
  const lessons = new Map(allLessons(curriculum).map((l) => [l.id, l]))
  const byExercise = new Map(exercises.map((e) => [e.id, e]))
  const byCard = new Map(cards.map((c) => [c.id, c]))
  const { lesson_id: lessonId, exercise_id: exerciseId } = packed
  if ((lessonId && !lessons.has(lessonId)) || (exerciseId && !byExercise.has(exerciseId))
    || packed.card_ids.some((id) => !byCard.has(id))) return null
  const mine = packed.card_ids.map((id) => byCard.get(id)!)
  const lesson = lessons.get(lessonId ?? '') ?? null
  const exercise = byExercise.get(exerciseId ?? '') ?? null
  return { unit_id: packed.unit_id, cards: mine, lesson, lesson_reason: packed.lesson_reason, exercise,
    empty: !(mine.length || lesson || exercise) }
}

/**
 * Alle vorhandenen Teile erledigt; eine leere Einheit nie. signature[0] ist der Tag der Einheit:
 * eine Karte ist beantwortet, sobald sie erst nach diesem Tag wieder fällig wird.
 */
export function unitDone(packed: PackedUnit, cardStates: CardStates, lessonProgress: LessonProgress,
  exerciseProgress: ExerciseProgress): boolean {
  const { card_ids: cardIds, lesson_id: lessonId, exercise_id: exerciseId } = packed
  if (!(cardIds.length || lessonId || exerciseId)) return false
  const day = packed.signature[0]
  return cardIds.every((id) => compare(own(cardStates, id)?.due ?? '', day) > 0)
    && (!lessonId || doneIds(lessonProgress).has(lessonId))
    && (!exerciseId || passedIds(exerciseProgress).has(exerciseId))
}

// ── Skill-Matrix ─────────────────────────────────────────────────────────────

/** Stand je Thema (TOPICS-Reihenfolge), gezählt bis zum Ziellevel des Profils. */
export function skillMatrix(profile: Profile, curriculum: readonly Chapter[], exercises: readonly Exercise[],
  cards: readonly Card[], lessonProgress: LessonProgress, exerciseProgress: ExerciseProgress,
  cardStates: CardStates, placement: Placement): SkillRow[] {
  const completed = doneIds(lessonProgress)
  const known = knownLessonIds(curriculum, placement)
  const passed = passedIds(exerciseProgress)
  const lessons = allLessons(curriculum)
  return TOPICS.map((topic) => {
    const target = profile.target_level[topic]
    const ids = (items: readonly { id: string; topic: Topic; level: number }[]) =>
      items.filter((i) => i.topic === topic && i.level <= target).map((i) => i.id)
    const mine = ids(lessons), ex = ids(exercises), ka = ids(cards)
    const lessonsDone = mine.filter((i) => completed.has(i)).length
    const lessonsKnown = mine.filter((i) => known.has(i) && !completed.has(i)).length
    const exercisesPassed = ex.filter((i) => passed.has(i)).length
    return {
      topic, target_level: target, weight: profile.weights[topic] ?? 0, focus: profile.focus.includes(topic),
      lessons_done: lessonsDone, lessons_known: lessonsKnown, lessons_total: mine.length,
      exercises_passed: exercisesPassed, exercises_total: ex.length,
      cards_safe: ka.filter((i) => (own(cardStates, i)?.box ?? 0) >= SAFE_BOX).length, cards_total: ka.length,
      done: lessonsDone + lessonsKnown + exercisesPassed, required: mine.length + ex.length,
    }
  })
}
