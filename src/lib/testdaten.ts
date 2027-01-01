// Inhalt: künstliches Inhaltspaket und Ersatz für IndexedDB, nur für Tests.

import { vi } from 'vitest'
import type { Bundle, Topic } from './types'

const jeThema = (n: number) =>
  Object.fromEntries((['grundlagen', 'cpp', 'architektur', 'cuda', 'adas', 'interview'] as Topic[]).map(t => [t, n])) as Record<Topic, number>

export const paket = (version = 'f1'): Bundle => ({
  schema: 1, version,
  curriculum: [{ id: 'k_a', chapter: 1, title: 'Kapitel A', topic: 'grundlagen', level: 1, lessons: [
    { id: 'l_a1', title: 'Lektion A1', topic: 'grundlagen', level: 1, explanation: 'Text A1', key_points: ['Punkt A1'], example_output: null },
  ] }],
  exercises: [{ id: 'u_a1', chapter_id: 'k_a', lesson_id: 'l_a1', title: 'Übung A1', description: 'Aufgabe A1', topic: 'grundlagen', level: 1,
    difficulty: 1, starter_code: 'int main() {}', solution: 'int main() { return 0; }', hints: [] }],
  cards: [{ id: 'c_a1', lesson_id: 'l_a1', front: 'Frage A1', back: 'Antwort A1', topic: 'grundlagen', level: 1 }],
  cases: [],
  profiles: [{ id: 'p_a', label: 'Profil A', description: 'Künstlich', focus: ['cpp'], weights: jeThema(1), target_level: jeThema(2) }],
  placement: [{ id: 'q_a1', topic: 'cpp', level: 1, question: 'Frage?', options: ['a', 'b'], answer_index: 0, explanation: 'Darum' }],
  concepts: [{ id: 'b_a', label: 'Begriff A' }],
})

export const TEST_TOKEN = 'github_pat_KUENSTLICH'

/** Ersatz für IndexedDB (jsdom hat keins); mit `voll` bricht jedes Schreiben ab. Rückgabe: der Inhalt. */
export function stubAblage({ voll = false } = {}) {
  const inhalt = new Map<string, unknown>()
  const spaeter = (f: () => void) => { queueMicrotask(f) }
  const db = {
    close() {},
    createObjectStore() {},
    transaction() {
      const t: Record<string, unknown> = { error: null }
      const ende = (art: 'oncomplete' | 'onabort') => spaeter(() => (t[art] as () => void)())
      t.objectStore = () => ({
        get: (k: string) => { ende('oncomplete'); return { result: structuredClone(inhalt.get(k)) } },
        put: (wert: unknown, k: string) => {
          if (voll) { t.error = new DOMException('voll', 'QuotaExceededError'); ende('onabort') }
          else { inhalt.set(k, structuredClone(wert)); ende('oncomplete') }
          return { result: k }
        },
      })
      return t
    },
  }
  vi.stubGlobal('indexedDB', { open() {
    const anfrage = { result: db, onsuccess: () => {} }
    spaeter(() => anfrage.onsuccess())
    return anfrage
  } })
  return inhalt
}

export const antwort = (inhalt: unknown, status = 200, kopf: Record<string, string> = {}) =>
  new Response(status === 304 ? null : typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt), { status, headers: kopf })
