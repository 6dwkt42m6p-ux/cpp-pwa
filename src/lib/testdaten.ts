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
  prompts: {
    rollen: { p_a: 'Rolle A' }, themen: { cpp: ['Thema C: eins', 'Thema D'], adas: ['Thema E'] },
    hintergruende: ['Hintergrund 1', 'Hintergrund 2'], beispielfragen: ['Beispielfrage 1', 'Beispielfrage 2'],
    vorlagen: {
      themen: 'ZUERST {{schwerpunkt}} DANN {{ergaenzend}}', frage: 'FRAGE {{hintergrund}}', review: 'REVIEW {{hintergrund}}',
      uebersetzung: 'UEBERSETZUNG {{hintergrund}}', vorbereitung: 'VORBEREITUNG {{rolle}} {{hintergrund}} {{themen}}',
      simulation: 'SIMULATION {{rolle}} {{hintergrund}} {{themen}} Start: {{einstieg}}', fazit: 'FAZIT {{rolle}}',
      fall: 'FALL {{rolle}} {{titel}} {{aufgabe}} {{rubrik}} Entwurf: {{entwurf}}', fall_leer: '(leer)',
      lektion: 'LEKTION {{hintergrund}} {{titel}} {{inhalt}}', uebung: 'UEBUNG {{hintergrund}} {{titel}} {{aufgabe}} Code: {{code}}',
    },
  },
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

export interface FernDatei { text: string; sha: string }
/** GitHub im Kleinen: progress.json mit sha, alles andere geht an `sonst`. `stoere` darf vor (`vor`) oder nach dem Ausführen eingreifen. */
export function stubGithub(sonst: (url: string, o?: RequestInit) => Promise<Response> = async () => antwort('', 404)) {
  const g = {
    datei: null as FernDatei | null,
    abrufe: [] as string[],
    stoere: null as ((art: string, wann: 'vor' | 'nach') => Response | void | Promise<Response | void>) | null,
    setze(text: string) { g.datei = { text, sha: `s${++nr}` } },
  }
  let nr = 0
  vi.stubGlobal('fetch', async (url: string, o: RequestInit = {}) => {
    if (!url.endsWith('/progress.json')) return sonst(url, o)
    const art = o.method ?? 'GET'
    g.abrufe.push(art)
    const vor = await g.stoere?.(art, 'vor')
    if (vor) return vor
    let r: Response
    if (art === 'GET') {
      r = g.datei ? antwort({ encoding: 'base64', sha: g.datei.sha,
        content: Buffer.from(g.datei.text).toString('base64').replace(/(.{60})/g, '$1\n') }) : antwort('{}', 404)
    } else {
      const { sha, content } = JSON.parse(o.body as string) as { sha?: string; content: string }
      if (g.datei && !sha) r = antwort({ message: 'Invalid request. "sha" wasn\'t supplied.' }, 422)
      else if (sha !== g.datei?.sha) r = antwort({ message: 'does not match' }, 409)
      else { g.setze(Buffer.from(content, 'base64').toString()); r = antwort({ content: { sha: g.datei!.sha } }) }
    }
    return await g.stoere?.(art, 'nach') ?? r
  })
  return g
}
