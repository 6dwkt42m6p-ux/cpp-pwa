// Inhalt: Lernstand im localStorage, abgestimmt zwischen Fenstern, mit Sicherungen, Export und Import.
// Einstieg: oeffneLernstand(); die Oberfläche nutzt es über useAppState.
// Regeln: vor jedem Schreiben wird neu gelesen und die Änderung auf den gespeicherten Stand angewandt. Unlesbares wird erst
//   verschoben, dann ersetzt. Was sich nicht speichern lässt, bleibt in `offen` und wird bei jeder Gelegenheit nachgeholt.

import type { Progress } from './types'
import { emptyProgress, parseProgress } from './progress'

export const PROGRESS_KEY = 'cpp_progress'
export const DEFEKT = 'cpp_progress_defekt_'
export const VOR_IMPORT = 'cpp_progress_vor_import_'

export type Aenderung = (p: Progress) => Progress
/** voll: nicht gespeichert · defekt_blockiert: Beschädigtes ließ sich nicht sichern · ungueltig: Änderung verworfen */
export type SpeicherProblem = 'voll' | 'defekt_blockiert' | 'ungueltig'
export interface Sicherung { key: string; art: 'defekt' | 'vor_import'; zeit: string | null }
export interface LernstandAnsicht { progress: Progress; problem: SpeicherProblem | null; sicherungen: Sicherung[] }

/** Legt `roh` unter neuem Schlüssel ab und liest zur Probe zurück; null, wenn das scheitert. */
function sichere(praefix: string, roh: string): string | null {
  try {
    const basis = praefix + new Date().toISOString()
    let key = basis
    for (let n = 2; localStorage.getItem(key) !== null; n++) key = `${basis}_${n}`
    localStorage.setItem(key, roh)
    return localStorage.getItem(key) === roh ? key : null
  } catch { return null }
}

function listeSicherungen(blockiert: boolean): Sicherung[] {
  try {
    const finde = (praefix: string, art: Sicherung['art']) => Object.keys(localStorage).filter(k => k.startsWith(praefix))
      .map(key => ({ key, art, zeit: key.slice(praefix.length).split('_')[0] }))
    return [
      ...(blockiert ? [{ key: PROGRESS_KEY, art: 'defekt' as const, zeit: null }] : []),
      ...[...finde(DEFEKT, 'defekt'), ...finde(VOR_IMPORT, 'vor_import')].sort((a, b) => b.zeit.localeCompare(a.zeit)),
    ]
  } catch { return [] }
}

/** Prüft eine Importdatei; wirft mit einem Satz für die Oberfläche. */
export function pruefeImport(text: string): Progress {
  let v: unknown
  try { v = (JSON.parse(text) as { v?: unknown } | null)?.v } catch { throw new Error('Die Datei ist kein Lernstand.') }
  if (typeof v === 'number' && v > 1) throw new Error('Die Datei stammt aus einer neueren Fassung der App. Aktualisiere zuerst die App.')
  try { return parseProgress(text) } catch (e) {
    throw new Error(`Die Datei ist kein vollständiger Lernstand (${(e as Error).message}).`, { cause: e })
  }
}

export function oeffneLernstand() {
  let gut = emptyProgress()               // zuletzt lesbar Gespeichertes
  let gutRoh: string | null = null
  let offen: Aenderung[] = []             // noch nicht gespeichert
  let problem: SpeicherProblem | null = null
  const hoerer = new Set<() => void>()

  /** Holt den gespeicherten Stand nach `gut`. Fehlt er plötzlich oder ist er beschädigt, gilt der letzte gute weiter. */
  function lies(): { roh: string | null; sperre: SpeicherProblem | null } {
    let roh: string | null
    try { roh = localStorage.getItem(PROGRESS_KEY) } catch { return { roh: null, sperre: 'voll' } }
    if (roh === null || roh === gutRoh) return { roh, sperre: null }
    try {
      gut = parseProgress(roh)
      gutRoh = roh
      return { roh, sperre: null }
    } catch {
      if (!sichere(DEFEKT, roh)) return { roh, sperre: 'defekt_blockiert' }
      localStorage.removeItem(PROGRESS_KEY)
      return { roh: null, sperre: null }
    }
  }

  const erst = lies()
  problem = erst.sperre
  let stand: LernstandAnsicht = { progress: gut, problem, sicherungen: listeSicherungen(problem === 'defekt_blockiert') }

  function zeige(progress: Progress) {
    const sicherungen = listeSicherungen(problem === 'defekt_blockiert')
    const gleich = sicherungen.map(s => s.key).join() === stand.sicherungen.map(s => s.key).join()
    if (progress === stand.progress && problem === stand.problem && gleich) return
    stand = { progress, problem, sicherungen }
    hoerer.forEach(f => f())
  }

  function speichere(aenderungen: Aenderung[]) {
    const { roh, sperre } = lies()
    let neu: Progress, text: string
    try {
      neu = aenderungen.reduce((p, f) => f(p), gut)
      if (neu === gut && (roh !== null || gutRoh === null) && !sperre) {
        offen = []; problem = null; zeige(gut)
        return
      }
      text = JSON.stringify(neu)
      neu = parseProgress(text) // nie etwas ablegen, das sich nicht wieder lesen lässt
    } catch (e) {
      console.error('Änderung am Lernstand verworfen', e)
      problem = 'ungueltig'; zeige(stand.progress)
      return
    }
    offen = aenderungen
    problem = sperre
    if (!sperre) {
      try {
        localStorage.setItem(PROGRESS_KEY, text)
        gut = neu; gutRoh = text; offen = []
      } catch { problem = 'voll' }
    }
    zeige(neu)
  }

  const erneutSpeichern = () => speichere(offen)
  const beiEreignis = (e: StorageEvent) => { if (e.key === null || e.key.startsWith(PROGRESS_KEY)) erneutSpeichern() }

  return {
    stand: () => stand,
    subscribe(f: () => void) {
      if (!hoerer.size) window.addEventListener('storage', beiEreignis)
      hoerer.add(f)
      return () => {
        hoerer.delete(f)
        if (!hoerer.size) window.removeEventListener('storage', beiEreignis)
      }
    },
    update: (f: Aenderung) => speichere([...offen, f]),
    erneutSpeichern,

    /** Die offene Einheit gehört zu diesem Gerät und fehlt im Export. */
    exportText: () => JSON.stringify({ ...stand.progress, openUnit: null }),

    /** Ersetzt den Stand; der alte liegt danach als Sicherung vor. Wirft mit einem Satz und ändert dann nichts. */
    importiere(text: string) {
      pruefeImport(text)
      erneutSpeichern()
      if (problem === 'defekt_blockiert') throw new Error('Der Speicher ist voll. Der beschädigte Lernstand ließ sich nicht sichern.')
      const sicherung = gutRoh === null && !offen.length ? null : sichere(VOR_IMPORT, JSON.stringify(stand.progress))
      if (!sicherung && (gutRoh !== null || offen.length)) throw new Error('Der Speicher ist voll. Der bisherige Stand ließ sich nicht sichern.')
      try { localStorage.setItem(PROGRESS_KEY, text) } catch {
        if (sicherung) localStorage.removeItem(sicherung)
        throw new Error('Der Speicher ist voll. Der bisherige Stand gilt weiter.')
      }
      offen = []
      erneutSpeichern()
    },

    liesSicherung: (key: string) => localStorage.getItem(key),
    loescheSicherung(key: string) {
      localStorage.removeItem(key)
      erneutSpeichern()
    },
  }
}

export type Lernstand = ReturnType<typeof oeffneLernstand>
