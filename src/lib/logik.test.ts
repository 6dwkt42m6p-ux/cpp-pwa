// Inhalt: Vergleich von planner.ts und learningPath.ts mit den Ergebnissen der Python-Vorlage.
// Regeln: fixtures/logik.json nie von Hand ändern, sondern mit CppLearning/tools/gen_logic_fixtures.py erzeugen.
import { describe, expect, test } from 'vitest'
import fixtures from './fixtures/logik.json'
import * as lp from './learningPath'
import * as planner from './planner'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

/** Eingaben einfrieren: jede Änderung durch eine Funktion wirft. */
function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze)
    Object.freeze(value)
  }
  return value
}

const data = freeze(fixtures as Any)

function expand(value: Any): Any {
  if (Array.isArray(value)) return value.map(expand)
  if (!value || typeof value !== 'object') return value
  if ('@' in value) return data.pool[value['@']]
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, expand(v)]))
}

const profile = (id: string) => data.profiles.find((p: Any) => p.id === id)
const content = (name: string) => data.contents[name]
const path = (name: string) => data.paths[name]

const run: Record<string, (i: Any) => unknown> = {
  get_profile: (i) => planner.getProfile(data.profiles, i.profile_id),
  answer_card: (i) => planner.answerCard(i.card_state, i.known, i.today),
  due_cards: (i) => planner.dueCards(content(i.c).cards, i.card_states, i.lesson_progress,
    new Set<string>(i.known_lessons), i.today, i.limit),
  evaluate_placement: (i) => planner.evaluatePlacement(i.empty_questions ? [] : data.questions, i.answers),
  known_lesson_ids: (i) => planner.knownLessonIds(content(i.c).curriculum, i.placement),
  placement_overview: (i) => planner.placementOverview(content(i.c).curriculum, i.placement),
  tellerrand_due: (i) => planner.tellerrandDue(i.units_done, i.tellerrand_pct),
  build_daily_unit: (i) => {
    const c = content(i.c)
    return planner.buildDailyUnit(profile(i.profile_id), c.curriculum, c.exercises, c.cards, i.lesson_progress,
      i.exercise_progress, i.card_states, i.placement, i.units_done, i.today, i.tellerrand_pct ?? undefined,
      i.last_completed)
  },
  pack_unit: (i) => planner.packUnit(expand(i.unit)),
  restore_unit: (i) => planner.restoreUnit(i.packed, content(i.c).curriculum, content(i.c).exercises, content(i.c).cards),
  unit_done: (i) => planner.unitDone(i.packed, i.card_states, i.lesson_progress, i.exercise_progress),
  skill_matrix: (i) => {
    const c = content(i.c)
    return planner.skillMatrix(profile(i.profile_id), c.curriculum, c.exercises, c.cards, i.lesson_progress,
      i.exercise_progress, i.card_states, i.placement)
  },
  build_path: (i) => lp.buildPath(content(i.c).curriculum, content(i.c).exercises),
  mark_known: (i) => lp.markKnown(path(i.path), content(i.c).exercises, new Set<string>(i.known)),
  is_done: (i) => i.steps.map(([kind, id]: [string, string]) =>
    lp.isDone(path(i.path).find((s: Any) => s.kind === kind && s.id === id), i.lesson_progress, i.exercise_progress)),
  find: (i) => lp.find(path(i.path), i.kind, i.step_id),
  neighbours: (i) => lp.neighbours(path(i.path), i.step),
  next_step: (i) => lp.nextStep(path(i.path), i.step),
  next_open: (i) => lp.nextOpen(path(i.path), i.lesson_progress, i.exercise_progress, i.after),
  chapter_stats: (i) => lp.chapterStats(path(i.path), i.chapter_id, i.lesson_progress, i.exercise_progress),
}

describe('Gleichheit mit der Python-Vorlage', () => {
  test('jede Funktion der Fixtures hat einen Aufruf', () => {
    expect(Object.keys(run).sort()).toEqual(Object.keys(data.cases).sort())
    expect(data.cases.build_daily_unit.length).toBeGreaterThanOrEqual(200)
  })

  test.each(Object.keys(data.cases))('%s', (name) => {
    data.cases[name].forEach((c: Any, index: number) => {
      let result = run[name](c.in)
      // Mengen liegen als nach Codepunkten sortierte Liste in den Fixtures.
      if (result instanceof Set) result = [...result].sort(byCodePoints)
      expect(result, `${name} Fall ${index}`).toStrictEqual(expand(c.out))
    })
  })
})

function byCodePoints(a: string, b: string): number {
  const x = Array.from(a, (z) => z.codePointAt(0)!), y = Array.from(b, (z) => z.codePointAt(0)!)
  const i = x.findIndex((z, n) => z !== y[n])
  return i < 0 ? x.length - y.length : x[i] - (y[i] ?? -1)
}
