// Inhalt: Abgleich des Lernstands mit einer Gegenstelle, samt Auslösern, Wartezeiten und Zustand für die Oberfläche.
// Einstieg: baueAbgleich(); je Gegenstelle einer. starte() meldet die Auslöser an und liefert das Ende.
// Regeln: lesen, prüfen, zusammenführen, lokal übernehmen, nur bei Unterschied schreiben. Scheitert Lesen oder Prüfen, wird nie
//   geschrieben. Lokal geht alles durch lernstand.update, damit mehrere Fenster sich nicht überschreiben.

import { GegenstellenFehler, type Gegenstelle, type GegenstellenFehlerArt } from './gegenstelle'
import { kanon, mergeProgress } from './merge'
import { emptyProgress, parseProgress } from './progress'
import type { Lernstand } from './progressStore'
import type { Progress } from './types'

const MAX_VERSUCHE = 5
/** Rückkehr meldet sich oft doppelt (sichtbar und Fokus). */
const RUECKKEHR_PAUSE_MS = 5_000

export interface AbgleichStand {
  laeuft: boolean
  /** ISO-Zeit des letzten gelungenen Abgleichs, auch aus früheren Starts. */
  zuletzt: string | null
  /** Hier gibt es Änderungen, die dort noch fehlen. */
  ausstehend: boolean
  fehler: GegenstellenFehler | null
}

/** Ohne Zutun wird es nicht besser; nur dann stört ein Hinweis außerhalb des Profils. */
const HANDELN: GegenstellenFehlerArt[] = ['ohneToken', 'token', 'zugriff', 'nurLesen', 'format', 'version']
export const zuTun = (f: GegenstellenFehler | null): boolean => f !== null && HANDELN.includes(f.art)

interface Optionen {
  /** Teil des Speicherschlüssels. */
  name: string
  gegenstelle: Gegenstelle
  lernstand: Pick<Lernstand, 'stand' | 'subscribe' | 'update' | 'erneutSpeichern'>
  /** Wartezeit nach der letzten Änderung. */
  ruheMs: number
  /** Abstand nach dem ersten Fehler; verdoppelt sich bis zum Höchstwert. */
  fehlerMs: number
  fehlerMaxMs: number
  mac?: boolean
}

const ohneEinheit = (p: Progress): Progress => ({ ...p, openUnit: null })

/** Kurzer Abdruck des Übertragenen (FNV-1a, zwei Bahnen): erkennt nach einem Neustart, ob etwas aussteht. */
function abdruck(p: Progress): string {
  const text = kanon(ohneEinheit(p))
  let a = 0x811c9dc5, b = 0x9e3779b9
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193)
    b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b)
  }
  return `${text.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`
}

export function baueAbgleich({ name, gegenstelle, lernstand, ruheMs, fehlerMs, fehlerMaxMs, mac = false }: Optionen) {
  const SPEICHER = `cpp_abgleich_${name}`
  const hoerer = new Set<() => void>()
  let gemerkt: { zeit: string; abdruck: string } | null = null // gilt auch, wenn der Speicher voll ist
  let lauf = 0                                                 // ein beendeter Lauf darf nichts mehr ändern
  let aktuell: Promise<void> | null = null
  let uhr: ReturnType<typeof setTimeout> | undefined
  let fehlerZahl = 0
  let gesperrtBis = 0                                          // performance.now(): unabhängig von der Uhr des Geräts
  let begonnen = -Infinity

  function liesGemerkt() {
    try {
      const x = JSON.parse(localStorage.getItem(SPEICHER) ?? 'null') as typeof gemerkt
      return typeof x?.abdruck === 'string' && !Number.isNaN(Date.parse(x.zeit)) ? x : null
    } catch { return null }
  }
  function stehtAus(): boolean {
    const p = lernstand.stand().progress
    const jetzt = abdruck(p)
    return jetzt !== gemerkt?.abdruck && jetzt !== liesGemerkt()?.abdruck && kanon(ohneEinheit(p)) !== kanon(emptyProgress())
  }

  let stand: AbgleichStand = { laeuft: false, zuletzt: liesGemerkt()?.zeit ?? null, ausstehend: stehtAus(), fehler: null }
  function melde(neu: Partial<AbgleichStand>) {
    const naechster = { ...stand, ...neu }
    if (kanon({ ...naechster, fehler: null }) === kanon({ ...stand, fehler: null }) && naechster.fehler === stand.fehler) return
    stand = naechster
    hoerer.forEach(f => f())
  }

  function pruefe(text: string): Progress {
    try {
      const v = (JSON.parse(text) as { v?: unknown } | null)?.v
      if (typeof v === 'number' && v > 1) throw new GegenstellenFehler('version', { mac })
      return parseProgress(text)
    } catch (cause) { throw cause instanceof GegenstellenFehler ? cause : new GegenstellenFehler('format', { mac, cause }) }
  }

  /** Liefert den lokalen Stand, in dem alles von dort schon enthalten ist. */
  function uebernimm(fern: Progress): Progress {
    lernstand.erneutSpeichern() // liest neu: ein anderes Fenster kann weiter sein
    const vorher = lernstand.stand().progress
    if (mergeProgress(vorher, fern) !== vorher) lernstand.update(p => mergeProgress(p, fern))
    return lernstand.stand().progress
  }

  /** Liefert den lokalen Stand, der jetzt dort steht; null, wenn der Lauf beendet wurde. */
  async function gleicheAb(nr: number): Promise<Progress | null> {
    for (let versuch = 1; ; versuch++) {
      const gelesen = await gegenstelle.lies()
      if (nr !== lauf) return null
      const fern = gelesen ? pruefe(gelesen.text) : emptyProgress()
      const lokal = uebernimm(fern)
      const ziel = mergeProgress(fern, lokal)
      if (ziel === fern) return lokal
      try {
        await gegenstelle.schreibe(JSON.stringify(ohneEinheit(ziel)), gelesen?.marke ?? null)
        return lokal
      } catch (e) {
        if (!(e instanceof GegenstellenFehler && e.art === 'geaendert') || versuch === MAX_VERSUCHE) throw e
      }
      // Ungleiche Pausen, sonst stoßen zwei Geräte immer wieder zusammen.
      await new Promise(f => setTimeout(f, versuch * 200 * (.5 + Math.random())))
      if (nr !== lauf) return null
    }
  }

  function plane(ms: number) {
    clearTimeout(uhr)
    uhr = setTimeout(() => { void laufe() }, Math.max(ms, gesperrtBis - performance.now()))
  }

  async function arbeite(nr: number) {
    try {
      const gesendet = await gleicheAb(nr)
      if (nr !== lauf || !gesendet) return
      gemerkt = { zeit: new Date().toISOString(), abdruck: abdruck(gesendet) }
      try { localStorage.setItem(SPEICHER, JSON.stringify(gemerkt)) } catch { /* nur für die Anzeige nach dem Neustart */ }
      fehlerZahl = 0
      gesperrtBis = 0
      clearTimeout(uhr)
      const ausstehend = stehtAus() // während des Laufs geändert
      if (ausstehend) plane(document.visibilityState === 'hidden' ? 0 : ruheMs)
      melde({ zuletzt: gemerkt.zeit, ausstehend, fehler: null })
    } catch (e) {
      if (nr !== lauf) return
      const fehler = e instanceof GegenstellenFehler ? e : new GegenstellenFehler('server', { mac, cause: e })
      const pause = Math.max(fehler.wartenMs, Math.min(fehlerMs * 2 ** fehlerZahl++, fehlerMaxMs))
      gesperrtBis = performance.now() + pause
      clearTimeout(uhr)
      // Hilft nur Handeln, wartet die App auf den nächsten Anlass statt von selbst weiterzufragen.
      if (!zuTun(fehler)) plane(pause)
      melde({ fehler, ausstehend: stehtAus() })
    }
  }

  function laufe(): Promise<void> {
    if (aktuell) return aktuell
    clearTimeout(uhr)
    begonnen = performance.now()
    const nr = lauf
    melde({ laeuft: true })
    const dieser = arbeite(nr).finally(() => {
      if (aktuell !== dieser) return
      aktuell = null
      melde({ laeuft: false })
    })
    aktuell = dieser
    return dieser
  }

  /** Sofort, es sei denn, nach einem Fehler gilt noch die Wartezeit. */
  const anstoss = () => { if (gesperrtBis > performance.now()) plane(0); else void laufe() }

  function beiAenderung() {
    const ausstehend = stehtAus()
    melde({ ausstehend })
    if (ausstehend) plane(ruheMs)
  }
  function rueckkehr() {
    if (performance.now() - begonnen >= RUECKKEHR_PAUSE_MS || stehtAus()) anstoss()
  }
  const beiSichtbarkeit = () => {
    if (document.visibilityState !== 'hidden') rueckkehr()
    else if (stehtAus()) anstoss()
  }
  const wiederOnline = () => {
    if (stand.fehler?.art === 'offline' || stand.fehler?.art === 'zeit') { gesperrtBis = 0; fehlerZahl = 0 }
    anstoss()
  }

  return {
    stand: () => stand,
    subscribe(f: () => void) { hoerer.add(f); return () => { hoerer.delete(f) } },
    /** Auf Wunsch des Nutzers: ohne Wartezeit. */
    jetzt: laufe,
    /** Beginnt frisch, auch nach einem neuen Token. */
    starte() {
      const nr = ++lauf
      fehlerZahl = 0
      gesperrtBis = 0
      const ab = lernstand.subscribe(beiAenderung)
      document.addEventListener('visibilitychange', beiSichtbarkeit)
      window.addEventListener('focus', rueckkehr)
      window.addEventListener('online', wiederOnline)
      melde({ fehler: null, ausstehend: stehtAus() })
      void laufe()
      return () => {
        if (nr === lauf) lauf++
        aktuell = null
        clearTimeout(uhr)
        ab()
        document.removeEventListener('visibilitychange', beiSichtbarkeit)
        window.removeEventListener('focus', rueckkehr)
        window.removeEventListener('online', wiederOnline)
        melde({ laeuft: false })
      }
    },
  }
}

export type Abgleich = ReturnType<typeof baueAbgleich>
