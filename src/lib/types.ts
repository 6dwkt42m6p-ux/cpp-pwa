// Inhalt: Datenformen von Inhaltspaket und Lernstand.
// Regeln: Feldnamen sind das Dateiformat (wie im Python-Paketbau); nicht umbenennen.

export type Topic = 'grundlagen' | 'cpp' | 'architektur' | 'cuda' | 'adas' | 'interview'
export interface Lesson { id: string; title: string; topic: Topic; level: number; explanation: string; key_points: string[]
  automotive_analogy?: string; c_vs_cpp?: { c_code: string; cpp_code: string; cpp_modern?: string }; python?: { code?: string; note: string }
  runnable_example?: string | null; example_output?: string | null
  architecture_overview?: { cpu: string; gpu: string; when_gpu: string }; memory_hierarchy?: Record<string, string> }
export interface Chapter { id: string; chapter: number; label?: string; title: string; subtitle?: string; description?: string
  estimated_minutes?: number; topic: Topic; level: number; core?: boolean; lessons: Lesson[] }
export interface Exercise { id: string; chapter_id: string; lesson_id?: string; title: string; description: string; topic: Topic
  level: number; difficulty: number; runner?: 'gpp' | 'cuda_emu' | 'python'; starter_code: string; solution: string; hints: string[]
  expected_output?: string; expected_output_partial?: string; time_limit_min?: number; learning_goal?: string; python?: { starter_code: string; solution: string; hints: string[] } }
export interface Card { id: string; lesson_id?: string; front: string; back: string; topic: Topic; level: number }
export interface Profile { id: string; label: string; description: string; focus: Topic[]; weights: Record<Topic, number>; target_level: Record<Topic, number> }
export interface PlacementQuestion { id: string; topic: Topic; level: number; question: string; options: string[]; answer_index: number; explanation: string }
export interface Fall { id: string; title: string; profiles: string[]; prompt: string; guiding_questions: string[]; rubric: string[]; sample_answer: string }
export type Vorlage = 'themen' | 'frage' | 'review' | 'uebersetzung' | 'vorbereitung' | 'simulation' | 'fazit' | 'fall' | 'fall_leer' | 'lektion' | 'uebung'
export interface Prompts { rollen: Record<string, string>; themen: Partial<Record<Topic, string[]>>; hintergruende: string[]; beispielfragen: string[]
  vorlagen: Record<Vorlage, string> }
export interface Bundle { schema: 1; version: string; curriculum: Chapter[]; exercises: Exercise[]; cards: Card[]; cases: Fall[]
  profiles: Profile[]; placement: PlacementQuestion[]; concepts: { id: string; label: string }[]
  prompts?: Prompts; comparisons?: [c: string, cpp: string][] }

// updatedAt: ISO-Zeit in UTC; danach führt merge.ts je Eintrag zusammen.
export interface Progress { v: 1
  lessons: Record<string, { completed: boolean; last_accessed: string; updatedAt: string }>
  exercises: Record<string, { passed: boolean; marked: boolean; updatedAt: string }>   // marked = „Für den Mac vormerken“
  cards: Record<string, { box: number; due: string; updatedAt: string }>
  units: Record<string, { day: string; lesson_id: string | null; exercise_id: string | null; cards_count: number; completedAt: string }>
  concepts: Record<string, { checked: boolean; updatedAt: string }>
  placement: { levels: Partial<Record<Topic, number>>; updatedAt: string } | null
  settings: { profile_id: string; tellerrand_pct: number; updatedAt: string }
  lastCompletedLesson: string | null
  lastCompletedAt?: string                                                            // nur, wenn es vom updatedAt dieser Lektion abweicht
  openUnit: PackedUnit | null }                                                       // openUnit bleibt lokal
export interface PackedUnit { unit_id: string; card_ids: string[]; lesson_id: string | null; lesson_reason: string | null
  exercise_id: string | null; signature: [string, ...unknown[]] }
