// Inhalt: künstlicher Lernpfad mit drei Kapiteln, nur für die Tests des Bereichs „Lernen“.

import { paket } from '../../lib/testdaten'
import type { Bundle, Chapter, Exercise, Lesson } from '../../lib/types'

const lektion = (id: string, level: number, mehr: Partial<Lesson> = {}): Lesson =>
  ({ id, title: `Lektion ${id}`, topic: 'cpp', level, explanation: `Erklärung ${id}`, key_points: [`Punkt ${id}`], ...mehr })

const kapitel = (chapter: number, lessons: Lesson[], mehr: Partial<Chapter> = {}): Chapter =>
  ({ id: `k${chapter}`, chapter, title: `Kapitel ${chapter}`, topic: 'cpp', level: 1, lessons, ...mehr })

const uebung = (id: string, k: string, l: string, mehr: Partial<Exercise> = {}): Exercise =>
  ({ id, chapter_id: k, lesson_id: l, title: `Übung ${id}`, description: `Aufgabe ${id}`, topic: 'cpp', level: 1,
    difficulty: 2, starter_code: 'int start;', solution: 'int loesung;', hints: ['Erster Tipp', 'Zweiter Tipp'], ...mehr })

export const lernpaket = (): Bundle => ({
  ...paket(),
  curriculum: [
    kapitel(1, [
      lektion('a', 1, {
        automotive_analogy: 'Wie ein Beispiel', c_vs_cpp: { c_code: 'int c;', cpp_code: 'auto cpp{1};', cpp_modern: 'auto neu{2};' },
        python: { code: 'py = 1', note: 'Hinweis zu Python' }, runnable_example: 'int main() {}', example_output: 'AUSGABE-A',
      }),
      lektion('b', 2),
    ]),
    kapitel(2, [lektion('c', 1)], { label: 'X2' }),
    kapitel(3, [lektion('d', 2)]),
  ],
  exercises: [
    uebung('u1', 'k1', 'a', { learning_goal: 'Ziel u1', python: { starter_code: 'start_py', solution: 'loesung_py', hints: ['Python-Tipp'] } }),
    uebung('u2', 'k3', 'd'),
  ],
})
