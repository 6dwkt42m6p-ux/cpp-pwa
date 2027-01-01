// Inhalt: künstliches Paket mit Designfällen und Zeitlimit-Übungen, nur für die Tests des Bereichs „Interview“.

import type { Bundle, Fall } from '../../lib/types'
import { paket } from '../../lib/testdaten'
import { lernpaket } from '../lernen/testpaket'

const fall = (id: string, profiles: string[]): Fall => ({
  id, title: `Fall ${id}`, profiles, prompt: `Aufgabe ${id}`, guiding_questions: [`Leitfrage ${id}`], rubric: [`Kriterium ${id}`],
  sample_answer: `MUSTER ${id}`,
})

export function interviewpaket(): Bundle {
  const b = lernpaket()
  const [vorlage] = b.exercises
  const mitZeit = (id: string, chapter_id: string) =>
    ({ ...vorlage, id, chapter_id, title: `Übung ${id}`, description: `Aufgabe ${id}`, starter_code: `int ${id};`, python: undefined, time_limit_min: 15 })
  return {
    ...b,
    curriculum: [...b.curriculum, { ...b.curriculum[2], id: 'ch13', chapter: 13, lessons: [] }],
    exercises: [...b.exercises, mitZeit('z1', 'k1'), mitZeit('z13', 'ch13')],
    profiles: [...paket().profiles, { ...paket().profiles[0], id: 'p_b', label: 'Profil B' }],
    cases: [fall('f1', ['p_a']), fall('f2', ['p_b'])],
  }
}
