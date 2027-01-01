// Inhalt: Inhaltspaket aus dem privaten Repo holen, prüfen und in IndexedDB ablegen; Token verwalten.
// Einstieg: loadCached, fetchBundle; Fehler sind PaketFehler mit Ursache und deutschem Satz.
// Regeln: Am Mac (lib/lokal.ts) kommt das Paket ohne Token vom lokalen Server. Sonst: das Token steht nur im Authorization-Kopf, nie in URL, Log oder Meldung. Abgelegt wird erst nach bestandener Prüfung.

import type { Bundle, Vorlage } from './types'
import { legeAb, liesWert } from './ablage'
import { lokal } from './lokal'
import { TOPICS } from './planner'
import { bool, eins, kennung, liste, nullbar, objekt, optional, text, verzeichnis, zahl, ganz } from './pruefen'

const QUELLE = 'https://api.github.com/repos/6dwkt42m6p-ux/cpp-data/contents/content.json'
const ABLAGE = 'content.json'
const TOKEN_KEY = 'cpp_token'
const ZEITGRENZE_MS = 45_000

const SATZ = {
  offline: 'Keine Verbindung zu GitHub. Prüfe deine Internetverbindung und versuche es noch einmal.',
  zeit: 'Das Laden hat zu lange gedauert. Versuche es mit besserer Verbindung noch einmal.',
  token: 'GitHub lehnt das Token ab. Es ist falsch kopiert, abgelaufen oder gelöscht. Lege ein neues an.',
  zugriff: 'Das Token hat keinen Zugriff auf die Inhalte. Wähle beim Anlegen das Repo cpp-data und bei „Contents“ die Stufe „Read and write“.',
  limit: 'GitHub nimmt gerade keine weiteren Abrufe an. Versuche es in einer Stunde noch einmal.',
  server: 'GitHub antwortet gerade mit einem Fehler. Versuche es später noch einmal.',
  format: 'Das geladene Inhaltspaket ist beschädigt oder unvollständig. Es wurde nicht übernommen.',
  lokal: 'Der lokale Server liefert die Inhalte nicht. Schließe die App ganz und öffne sie wieder.',
  version: 'Das Inhaltspaket braucht eine neuere Fassung der App. Schließe die App ganz und öffne sie wieder.',
} as const
export type PaketFehlerArt = keyof typeof SATZ

export class PaketFehler extends Error {
  readonly art: PaketFehlerArt
  /** `cause` nennt bei „format“ die Stelle im Paket, nie den Inhalt. */
  constructor(art: PaketFehlerArt, cause?: unknown) {
    super(SATZ[art], { cause })
    this.name = 'PaketFehler'
    this.art = art
  }
}

const VORLAGEN: readonly Vorlage[] = ['themen', 'frage', 'review', 'uebersetzung', 'vorbereitung', 'simulation', 'fazit', 'fall', 'fall_leer',
  'lektion', 'uebung']
const thema = eins(...TOPICS)
const jeThema = objekt(Object.fromEntries(TOPICS.map(t => [t, zahl])))
const PAKET = objekt({
  schema: eins(1), version: kennung,
  curriculum: liste(objekt({
    id: kennung, chapter: zahl, label: optional(text), title: text, subtitle: optional(text), description: optional(text),
    estimated_minutes: optional(zahl), topic: thema, level: zahl, core: optional(bool),
    lessons: liste(objekt({
      id: kennung, title: text, topic: thema, level: zahl, explanation: text, key_points: liste(text),
      automotive_analogy: optional(text), c_vs_cpp: optional(objekt({ c_code: text, cpp_code: text, cpp_modern: optional(text) })),
      python: optional(objekt({ code: optional(text), note: text })),
      runnable_example: optional(nullbar(text)), example_output: optional(nullbar(text)),
      architecture_overview: optional(objekt({ cpu: text, gpu: text, when_gpu: text })), memory_hierarchy: optional(verzeichnis(text)),
    })),
  })),
  exercises: liste(objekt({
    id: kennung, chapter_id: kennung, lesson_id: optional(text), title: text, description: text, topic: thema, level: zahl,
    difficulty: zahl, runner: optional(eins('gpp', 'cuda_emu', 'python')), starter_code: text, solution: text, hints: liste(text),
    expected_output: optional(text), expected_output_partial: optional(text), time_limit_min: optional(zahl), learning_goal: optional(text),
    python: optional(objekt({ starter_code: text, solution: text, hints: liste(text) })),
  })),
  cards: liste(objekt({ id: kennung, lesson_id: optional(text), front: text, back: text, topic: thema, level: zahl })),
  cases: liste(objekt({
    id: kennung, title: text, profiles: liste(text), prompt: text, guiding_questions: liste(text), rubric: liste(text), sample_answer: text,
  })),
  profiles: liste(objekt({ id: kennung, label: text, description: text, focus: liste(thema), weights: jeThema, target_level: jeThema })),
  placement: liste(objekt({
    id: kennung, topic: thema, level: zahl, question: text, options: liste(text), answer_index: ganz(0), explanation: text,
  })),
  concepts: liste(objekt({ id: kennung, label: text })),
  prompts: optional(objekt({
    rollen: verzeichnis(text), themen: verzeichnis(liste(text)), hintergruende: liste(text), beispielfragen: liste(text),
    vorlagen: objekt(Object.fromEntries(VORLAGEN.map(v => [v, text]))),
  })),
  comparisons: optional(liste(liste(text))),
})

function pruefePaket(roh: string): Bundle {
  let x: unknown
  try { x = JSON.parse(roh) } catch { throw new PaketFehler('format') }
  const schema = (x as { schema?: unknown } | null)?.schema
  if (typeof schema === 'number' && schema !== 1) throw new PaketFehler('version')
  try { PAKET(x, 'Paket') } catch (e) { throw new PaketFehler('format', e) }
  return x as Bundle
}

async function liesAblage(): Promise<{ bundle: Bundle; etag: string | null } | null> {
  try {
    const wert = await liesWert(ABLAGE) as { roh: string; etag: string | null } | undefined
    return wert ? { bundle: pruefePaket(wert.roh), etag: wert.etag } : null
  } catch { return null /* fehlend, unlesbar oder gesperrt: das Paket lässt sich neu laden */ }
}

export const loadCached = async (): Promise<Bundle | null> => (await liesAblage())?.bundle ?? null

function netzfehler(e: unknown): PaketFehler {
  const name = (e as { name?: string } | null)?.name
  return new PaketFehler(name === 'TimeoutError' || name === 'AbortError' ? 'zeit' : 'offline')
}

function statusFehler(r: Response): PaketFehler {
  if (r.status === 401) return new PaketFehler('token')
  if (r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0')) return new PaketFehler('limit')
  // Ein privates Repo ohne Zugriff meldet GitHub als 404.
  return new PaketFehler(r.status === 403 || r.status === 404 ? 'zugriff' : 'server')
}

/** Neueste Fassung; unverändert (304) kommt sie aus der Ablage. `nichtGespeichert` meldet, dass sie offline fehlen wird. */
export async function fetchBundle(token: string, nichtGespeichert?: () => void): Promise<Bundle> {
  const alt = await liesAblage()
  const headers: Record<string, string> = lokal ? lokal.kopf()
    : { Accept: 'application/vnd.github.raw+json', Authorization: `Bearer ${token}` }
  if (alt?.etag) headers['If-None-Match'] = alt.etag
  let r: Response, roh: string
  try {
    // no-store: private Inhalte nicht zusätzlich im HTTP-Cache, und 304 kommt bis hierher durch.
    r = await fetch(lokal ? '/api/content' : QUELLE, { headers, cache: 'no-store', signal: AbortSignal.timeout(ZEITGRENZE_MS) })
    if (r.status === 304 && alt) return alt.bundle
    if (!r.ok) throw statusFehler(r)
    roh = await r.text()
  } catch (e) {
    if (lokal) throw new PaketFehler('lokal')
    throw e instanceof PaketFehler ? e : netzfehler(e)
  }

  const bundle = pruefePaket(roh)
  try { await legeAb(ABLAGE, { roh, etag: r.headers.get('etag') }) } catch { nichtGespeichert?.() }
  return bundle
}

/** Am Mac kommt das Paket nicht von GitHub; dort zeigt erst diese Frage, ob das Token taugt. */
export async function pruefeToken(token: string): Promise<void> {
  let r: Response
  try {
    r = await fetch(QUELLE, { method: 'HEAD', headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(ZEITGRENZE_MS) })
  } catch (e) { throw netzfehler(e) }
  if (!r.ok) throw statusFehler(r)
}

const saubererToken = (token: string) => token.replace(/\s+/g, '')

/** Hinweis, wenn das Eingefügte kein Fine-grained Token sein kann, sonst null. */
export function tokenProblem(token: string): string | null {
  const t = saubererToken(token)
  if (!t) return 'Füge zuerst das Token ein.'
  if (t.startsWith('ghp_')) return 'Das ist ein klassisches Token mit zu vielen Rechten. Lege ein „Fine-grained token“ an.'
  return /^github_pat_\w+$/.test(t) ? null : 'Das sieht nicht wie das Token aus. Es beginnt mit github_pat_ und enthält keine Sonderzeichen.'
}

export function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
}
/** Wirft, wenn der Speicher voll oder gesperrt ist. */
export function setToken(token: string): void { localStorage.setItem(TOKEN_KEY, saubererToken(token)) }
export function clearToken(): void { localStorage.removeItem(TOKEN_KEY) }
