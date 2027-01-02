// Inhalt: Was es nur am Mac gibt: Übung schreiben und ausführen, Musterlösung ausführen, Beispiel ändern, Liste „Vorgemerkt“, STAR-Geschichten (Star.tsx).
// Einstieg: über lazy.ts (Arbeit, Loesung, Beispiel, Vorgemerkt, Star).
// Regeln: ohne geladene Entwürfe kein Editor (sonst überschriebe der Starter-Code den Entwurf).

import { useCallback, useEffect, useRef, useState } from 'react'
import { ergebnis } from '../../lib/ergebnis'
import { lokal, type RunAnfrage, type RunAntwort, type RunSprache } from '../../lib/lokal'
import { passExercise } from '../../lib/progress'
import type { Bundle, Exercise, Progress } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import Rueckfrage from '../bausteine/Rueckfrage'
import Editor from './Editor'
import './mac.css'

export { default as Star } from './Star'

const SPEICHERN_NACH_MS = 500
const NAME: Record<RunSprache, string> = { cpp: 'C++', python: 'Python' }
const satz = (e: unknown) => e instanceof Error ? e.message : 'Das hat nicht geklappt.'

interface Lauf { antwort: RunAntwort; code: string }

function useLauf() {
  const [laeuft, setLaeuft] = useState(false)
  const [lauf, setLauf] = useState<Lauf | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const gesperrt = useRef(false) // ⌘↩ kommt schneller als das nächste Rendern

  const starte = useCallback(async (anfrage: RunAnfrage, danach?: (a: RunAntwort) => void) => {
    if (gesperrt.current) return
    gesperrt.current = true
    setLaeuft(true)
    setFehler(null)
    try {
      const antwort = await lokal!.fuehreAus(anfrage)
      setLauf({ antwort, code: anfrage.code })
      danach?.(antwort)
    } catch (e) {
      setLauf(null)
      setFehler(satz(e))
    } finally {
      gesperrt.current = false
      setLaeuft(false)
    }
  }, [])

  return { laeuft, lauf, fehler, starte }
}

function Ausgabe({ lauf, fehler, laeuft, code, lang, uebung }: {
  lauf: Lauf | null; fehler: string | null; laeuft: boolean; code: string; lang: RunSprache; uebung: boolean
}) {
  const e = !laeuft && lauf ? ergebnis(lauf.antwort, lang, uebung) : null
  const kasten = useRef<HTMLDivElement>(null)
  // ⌘↩ soll das Ergebnis zeigen, auch wenn es unter dem Fensterrand liegt.
  useEffect(() => { if (lauf || fehler) kasten.current?.scrollIntoView?.({ block: 'nearest' }) }, [lauf, fehler])
  // Die Warnung zur gekürzten Ausgabe steht davor, jede Bewertung dahinter.
  const vorn = lauf?.antwort.art === 'gekuerzt'
  const meldung = e?.meldung && <p className={`ct-meldung ct-meldung-${e.meldung.art}`}>{e.meldung.text}</p>
  return (
    <div ref={kasten} className="ct-ergebnis" aria-live="polite">
      {laeuft && <p className="ct-m">{lang === 'python' ? 'Führe Python aus …' : 'Kompiliere mit g++ …'}</p>}
      {fehler && <p className="ct-fehler" role="alert">{fehler}</p>}
      {e && lauf!.code !== code && <p className="ct-m">Ergebnis der letzten Ausführung, Code seitdem geändert.</p>}
      {vorn && meldung}
      {e?.bloecke.map((b) => (
        <div key={b.titel} className={`ct-block ct-block-${b.art}`}>
          <h3>{b.titel}</h3>
          <pre className="ct-ausgabe" tabIndex={0}>{b.text}</pre>
        </div>
      ))}
      {!vorn && meldung}
    </div>
  )
}

/** Code und Entwurf einer Übung in einer Sprache; speichert nach kurzer Pause, beim Verlassen und beim Verbergen. */
function useEntwurf(id: string, lang: RunSprache, starter: string) {
  const [code, setCode] = useState<string | null>(null) // null: noch nicht geladen
  const [ladeFehler, setLadeFehler] = useState<string | null>(null)
  const [speicherFehler, setSpeicherFehler] = useState<string | null>(null)
  const [versuch, setVersuch] = useState(0)
  const ausstehend = useRef<{ code: string } | null>(null)
  const uhr = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    let weg = false
    lokal!.entwuerfe().then(
      (alle) => { if (!weg) { setCode(alle[id]?.[lang] ?? starter); setSpeicherFehler(lokal!.ungesichert(id, lang)) } },
      (e) => { if (!weg) setLadeFehler(satz(e)) },
    )
    return () => { weg = true }
  }, [id, lang, starter, versuch])

  const sichere = useCallback((sofort = false) => {
    clearTimeout(uhr.current)
    const was = ausstehend.current
    if (!was) return
    ausstehend.current = null
    lokal!.speichereEntwurf(id, lang, was.code === starter ? null : was.code, sofort).then(
      () => setSpeicherFehler(null),
      (e) => { ausstehend.current ??= was; setSpeicherFehler(satz(e)) },
    )
  }, [id, lang, starter])

  useEffect(() => {
    const verbirg = () => sichere(true)
    const wechsel = () => { if (document.visibilityState === 'hidden') verbirg() }
    window.addEventListener('pagehide', verbirg, true) // vor sichereBeimVerlassen, damit Neues Altes ablöst
    document.addEventListener('visibilitychange', wechsel)
    return () => {
      window.removeEventListener('pagehide', verbirg, true)
      document.removeEventListener('visibilitychange', wechsel)
      sichere()
    }
  }, [sichere])

  const aendere = useCallback((neu: string) => {
    setCode(neu)
    ausstehend.current = { code: neu }
    clearTimeout(uhr.current)
    uhr.current = setTimeout(sichere, SPEICHERN_NACH_MS, false)
  }, [sichere])

  const [fassung, setFassung] = useState(0) // neuer Editor nach dem Zurücksetzen
  const zuruecksetzen = useCallback(() => { aendere(starter); sichere(); setFassung((n) => n + 1) }, [aendere, sichere, starter])
  const erneut = () => { setLadeFehler(null); setVersuch((v) => v + 1) }

  return { code, fassung, aendere, zuruecksetzen, sichere, ladeFehler, speicherFehler, erneut }
}

function Knoepfe({ text, laeuft, onAusfuehren, onZuruecksetzen }:
  { text: string; laeuft: boolean; onAusfuehren: () => void; onZuruecksetzen: () => void }) {
  return (
    <div className="ct-lauf-knoepfe">
      <Knopf onClick={onAusfuehren} disabled={laeuft}>{text}</Knopf>
      <Rueckfrage text="Zurücksetzen" frage="Deinen Code verwerfen und den Ausgangscode wiederherstellen?"
        ja="Ja, zurücksetzen" onJa={onZuruecksetzen} />
      <span className="ct-m">⌘↩ führt aus</span>
    </div>
  )
}

/** `onBestanden` bekommt den Zeitpunkt des Ausführens (ms), nicht den der Antwort. */
export function Arbeit({ uebung, lang, starter, update, onCode, onBestanden }: {
  uebung: Exercise; lang: RunSprache; starter: string; update: AppState['update']
  onCode?: (code: string) => void; onBestanden?: (gestartet: number) => void
}) {
  const { code, fassung, aendere, zuruecksetzen, sichere, ladeFehler, speicherFehler, erneut } = useEntwurf(uebung.id, lang, starter)
  const { laeuft, lauf, fehler, starte } = useLauf()
  useEffect(() => { if (code !== null) onCode?.(code) }, [code, onCode])

  function fuehreAus() {
    if (code === null) return
    const gestartet = Date.now()
    sichere()
    void starte({ code, lang, exercise_id: uebung.id }, (a) => {
      if (a.art !== 'ok' || !a.passed) return
      const now = new Date()
      update((p) => passExercise(p, uebung.id, now))
      onBestanden?.(gestartet)
    })
  }

  return (
    <Karte titel={`${NAME[lang]} Code`}>
      {ladeFehler ? (
        <>
          <p className="ct-fehler" role="alert">{ladeFehler}</p>
          <Knopf zweit onClick={erneut}>Erneut versuchen</Knopf>
        </>
      ) : code === null ? <p className="ct-m" role="status">Entwurf wird geladen …</p> : (
        <>
          <Editor key={fassung} label={`${NAME[lang]} Code`} sprache={lang} start={code} onAendern={aendere} onAusfuehren={fuehreAus} />
          {speicherFehler && <p className="ct-fehler" role="alert">Entwurf nicht gespeichert: {speicherFehler}</p>}
          <Knoepfe text={lang === 'python' ? 'Ausführen' : 'Kompilieren & Ausführen'} laeuft={laeuft}
            onAusfuehren={fuehreAus} onZuruecksetzen={zuruecksetzen} />
          <Ausgabe lauf={lauf} fehler={fehler} laeuft={laeuft} code={code} lang={lang} uebung />
        </>
      )}
    </Karte>
  )
}

/** Musterlösung ausführen: bucht nichts und berührt den Entwurf nicht. */
export function Loesung({ id, code, lang }: { id: string; code: string; lang: RunSprache }) {
  const { laeuft, lauf, fehler, starte } = useLauf()
  return (
    <>
      <Knopf zweit disabled={laeuft} onClick={() => void starte({ code, lang, exercise_id: id })}>Musterlösung ausführen</Knopf>
      <Ausgabe lauf={lauf} fehler={fehler} laeuft={laeuft} code={code} lang={lang} uebung={false} />
    </>
  )
}

/** Geänderte Beispiele bleiben bis zum Schließen der App, nur für die Sitzung. */
const beispiele = new Map<string, string>()

export function Beispiel({ id, original, lang }: { id: string; original: string; lang: RunSprache }) {
  const wo = `${id} ${lang} ${original}`
  const [code, setCode] = useState(() => beispiele.get(wo) ?? original)
  const { laeuft, lauf, fehler, starte } = useLauf()
  const [fassung, setFassung] = useState(0)

  function aendere(neu: string) {
    setCode(neu)
    beispiele.set(wo, neu)
  }

  function fuehreAus() {
    const emuliert = code.includes('__global__') || code.includes('<<<')
    void starte(lang === 'python' ? { code, lang } : { code, lang, runner: emuliert ? 'cuda_emu' : 'gpp' })
  }

  return (
    <>
      <Editor key={fassung} label={`${NAME[lang]} Beispiel`} sprache={lang} start={code} onAendern={aendere} onAusfuehren={fuehreAus} />
      <Knoepfe text="Ausführen" laeuft={laeuft} onAusfuehren={fuehreAus}
        onZuruecksetzen={() => { beispiele.delete(wo); setCode(original); setFassung((n) => n + 1) }} />
      <Ausgabe lauf={lauf} fehler={fehler} laeuft={laeuft} code={code} lang={lang} uebung={false} />
    </>
  )
}

export function Vorgemerkt({ bundle, progress, onWahl }: { bundle: Bundle; progress: Progress; onWahl: (id: string) => void }) {
  const offen = bundle.exercises.filter((e) => progress.exercises[e.id]?.marked && !progress.exercises[e.id].passed)
  if (!offen.length) return null
  return (
    <Karte titel="Vorgemerkt">
      <p className="ct-m">Am iPhone für den Mac vorgemerkt.</p>
      <ul className="ct-vorgemerkt-liste">
        {offen.map((u) => {
          const k = bundle.curriculum.find((c) => c.id === u.chapter_id)
          return (
            <li key={u.id}>
              <button type="button" onClick={() => onWahl(u.id)}>
                <span>{u.title}</span>
                {k && <span className="ct-m">{k.label || `K${k.chapter}`}: {k.title}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </Karte>
  )
}
