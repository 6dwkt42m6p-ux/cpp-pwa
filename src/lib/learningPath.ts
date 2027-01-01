// Inhalt: Lernpfad (Reihenfolge, nächster offener Schritt, Kapitelstand), Übertragung von CppLearning/learning_path.py.
// Regeln: Python ist Referenz; rein, Eingaben bleiben unverändert. Mengen sind immer Set<string>.
// Bei `summary` ist `id` die Kapitel-ID, `parts` nennt die [kind, id] des Kapitels.
import type { ExerciseProgress, LessonProgress } from './planner'
import type { Chapter, Exercise } from './types'

export const SUMMARY_TITLE = 'Kapitelabschluss'

export type StepKind = 'lesson' | 'exercise' | 'summary'
export type StepKey = [StepKind, string]
export interface Step { kind: StepKind; id: string; chapter_id: string; title: string; parts?: StepKey[]; known?: boolean }
export interface ChapterStats { lessons_done: number; lessons_total: number; exercises_done: number
  exercises_total: number; open_steps: Step[] }

const same = (a: Step, b: Step) => a.kind === b.kind && a.id === b.id

/** Je Kapitel: Lektion, ihre Übungen, …, Übungen ohne Lektion im Kapitel, Abschluss. */
export function buildPath(curriculum: readonly Chapter[], exercises: readonly Exercise[]): Step[] {
  const path: Step[] = []
  for (const chapter of curriculum) {
    const cid = chapter.id
    const lessons = chapter.lessons ?? []
    const lessonIds = new Set(lessons.map((l) => l.id))
    const byLesson = new Map<string | null, Step[]>()
    for (const ex of exercises) {
      if (ex.chapter_id !== cid) continue
      const key = ex.lesson_id !== undefined && lessonIds.has(ex.lesson_id) ? ex.lesson_id : null
      const list = byLesson.get(key) ?? []
      list.push({ kind: 'exercise', id: ex.id, chapter_id: cid, title: ex.title })
      byLesson.set(key, list)
    }
    const steps: Step[] = []
    for (const lesson of lessons) {
      steps.push({ kind: 'lesson', id: lesson.id, chapter_id: cid, title: lesson.title })
      steps.push(...(byLesson.get(lesson.id) ?? []))
    }
    steps.push(...(byLesson.get(null) ?? []))
    path.push(...steps, { kind: 'summary', id: cid, chapter_id: cid, title: SUMMARY_TITLE,
      parts: steps.map((s): StepKey => [s.kind, s.id]) })
  }
  return path
}

/** Kopie des Pfads mit `known` an eingestuften Lektionen und ihren Übungen. */
export function markKnown(path: readonly Step[], exercises: readonly Exercise[], known: ReadonlySet<string>): Step[] {
  const knownExercises = new Set(exercises
    .filter((e) => e.lesson_id !== undefined && known.has(e.lesson_id)).map((e) => e.id))
  return path.map((s) =>
    (s.kind === 'lesson' && known.has(s.id)) || (s.kind === 'exercise' && knownExercises.has(s.id))
      ? { ...s, known: true } : s)
}

function done([kind, id]: StepKey, lessonProgress: LessonProgress, exerciseProgress: ExerciseProgress): boolean {
  if (kind === 'lesson') return Object.hasOwn(lessonProgress, id) && Boolean(lessonProgress[id].completed)
  return Object.hasOwn(exerciseProgress, id) && Boolean(exerciseProgress[id].passed)
}

/** Lektion abgeschlossen, Übung bestanden; Abschluss: alle Schritte des Kapitels fertig. */
export function isDone(step: Step, lessonProgress: LessonProgress, exerciseProgress: ExerciseProgress): boolean {
  const parts: StepKey[] = step.kind === 'summary' ? step.parts! : [[step.kind, step.id]]
  return parts.every((part) => done(part, lessonProgress, exerciseProgress))
}

/** Schritt oder null. */
export function find(path: readonly Step[], kind: string, stepId: string): Step | null {
  return path.find((s) => s.kind === kind && s.id === stepId) ?? null
}

/** [vorher, nachher] in reiner Reihenfolge; null an den Enden und bei unbekanntem Schritt. */
export function neighbours(path: readonly Step[], step: Step): [Step | null, Step | null] {
  const i = path.findIndex((other) => same(other, step))
  return i < 0 ? [null, null] : [path[i - 1] ?? null, path[i + 1] ?? null]
}

/** Schritt für „Weiter“: überspringt Eingestuftes, außer man steht selbst auf Eingestuftem. */
export function nextStep(path: readonly Step[], step: Step): Step | null {
  let following = neighbours(path, step)[1]
  while (following?.known && !step.known) following = neighbours(path, following)[1]
  return following
}

/**
 * Nächster offener Schritt hinter `after`, sonst der erste offene; ohne `summary`, null wenn fertig.
 * Eingestuftes (markKnown) kommt erst, wenn sonst nichts mehr offen ist.
 */
export function nextOpen(path: readonly Step[], lessonProgress: LessonProgress, exerciseProgress: ExerciseProgress,
  after: Step | null = null): Step | null {
  const start = after ? path.findIndex((s) => same(s, after)) + 1 : 0
  const stillOpen = [...path.slice(start), ...path.slice(0, start)]
    .filter((s) => s.kind !== 'summary' && !isDone(s, lessonProgress, exerciseProgress))
  return stillOpen.find((s) => !s.known) ?? stillOpen[0] ?? null
}

/** Zähler je Art; open_steps sind die offenen Schritte in Pfadreihenfolge. */
export function chapterStats(path: readonly Step[], chapterId: string, lessonProgress: LessonProgress,
  exerciseProgress: ExerciseProgress): ChapterStats {
  const stats: ChapterStats = { lessons_done: 0, lessons_total: 0, exercises_done: 0, exercises_total: 0, open_steps: [] }
  for (const step of path) {
    if (step.chapter_id !== chapterId || step.kind === 'summary') continue
    const finished = isDone(step, lessonProgress, exerciseProgress)
    stats[`${step.kind}s_total`] += 1
    stats[`${step.kind}s_done`] += Number(finished)
    if (!finished) stats.open_steps.push(step)
  }
  return stats
}
