// Inhalt: Übung: Aufgabe, Tipps einzeln, Lösung nach Rückfrage. Am iPhone Starter-Code und Vormerken, am Mac Editor (ui/mac).
// Regeln: Am iPhone wird kein Code ausgeführt und nichts als bestanden gebucht.

import { Suspense, useCallback, useRef, useState } from 'react'
import { neighbours, nextStep, type Step } from '../../lib/learningPath'
import { lokal } from '../../lib/lokal'
import { markExercise } from '../../lib/progress'
import { uebungPrompt } from '../../lib/prompts'
import type { Exercise, Progress, Prompts } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import ClaudeFragen from '../bausteine/ClaudeFragen'
import Code from '../bausteine/Code'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import Rueckfrage from '../bausteine/Rueckfrage'
import Segment from '../bausteine/Segment'
import { MacArbeit, MacLoesung } from '../mac/lazy'
import { Fuss, Lerntext, Weiter } from './teile'
import { schrittStand } from './pfad'

const STUFE: Record<number, string> = { 1: 'Leicht', 2: 'Mittel', 3: 'Schwer' }
const SPRACHE_KEY = 'cpp_code_sprache'

type Sprache = 'cpp' | 'python'

function gemerkteSprache(): Sprache {
  try { return localStorage.getItem(SPRACHE_KEY) === 'python' ? 'python' : 'cpp' } catch { return 'cpp' }
}

interface Props {
  uebung: Exercise; kapitel: string; schritt: Step; pfad: readonly Step[]; p: Progress
  update: AppState['update']; oeffne: (s: Step) => void; mitZeit: () => void; prompts?: Prompts
}

export default function Uebung({ uebung, kapitel, schritt, pfad, p, update, oeffne, mitZeit, prompts }: Props) {
  const [wahl, setWahl] = useState(gemerkteSprache)
  const [tipps, setTipps] = useState(0)
  const [loesung, setLoesung] = useState(false)
  const sprache: Sprache = uebung.runner === 'python' || (uebung.python && wahl === 'python') ? 'python' : 'cpp'
  const variante = sprache === 'python' && uebung.python ? uebung.python : uebung
  // Am Mac meldet der Editor jeden Stand; sonst gilt der Starter-Code.
  const eigener = useRef<{ fuer: string; code: string } | null>(null)
  const merkeCode = useCallback((code: string) => { eigener.current = { fuer: variante.starter_code, code } }, [variante.starter_code])
  const stand = schrittStand(schritt, p)
  const zurueck = neighbours(pfad, schritt)[0]
  const danach = nextStep(pfad, schritt)!

  function waehle(s: Sprache) {
    setWahl(s)
    try { localStorage.setItem(SPRACHE_KEY, s) } catch { /* nur eine Vorliebe */ }
  }

  function merke(an: boolean) {
    const now = new Date()
    update((x) => markExercise(x, uebung.id, an, now))
    if (an) oeffne(danach)
  }

  const anzahl = variante.hints.length

  const aufgabe = (
    <Karte>
      <p className="ct-m">
        {[STUFE[uebung.difficulty], `Kapitel ${kapitel}`, uebung.learning_goal && `Ziel: ${uebung.learning_goal}`].filter(Boolean).join(' · ')}
      </p>
      <Lerntext text={uebung.description} />
      {uebung.runner === 'cuda_emu' && (
        <p className="ct-notiz">Läuft in CPU-Emulation — Konzepte & Korrektheit ja, echte Parallelität/Performance nein.</p>
      )}
      {!lokal && <p className="ct-notiz">Schreiben und Ausführen geht am Mac.</p>}
      {uebung.time_limit_min && (
        <button type="button" className="ct-lernen-link" onClick={mitZeit}>Mit Zeitlimit üben ({uebung.time_limit_min} min)</button>
      )}
    </Karte>
  )
  const sprachwahl = uebung.python && (
    <Segment label="Sprache" wert={sprache} onWahl={waehle}
      optionen={[{ wert: 'cpp', text: 'C++' }, { wert: 'python', text: 'Python' }]} />
  )
  const hilfen = (
    <>
      <ClaudeFragen key={sprache} prompts={prompts} hinweis={`Der Prompt enthält Aufgabe und ${lokal ? 'deinen Code' : 'Starter-Code'}, nicht die Lösung.`}
        baue={(x, hintergrund, frage) => uebungPrompt(x, uebung, hintergrund, frage,
          eigener.current?.fuer === variante.starter_code ? eigener.current.code : variante.starter_code, sprache)} />
      {anzahl > 0 && (
        <Karte titel="Tipps">
          {variante.hints.slice(0, tipps).map((tipp, i) => (
            <div key={i} className="ct-tipp"><span className="ct-m">Tipp {i + 1}</span><Lerntext text={tipp} /></div>
          ))}
          {tipps < anzahl && (
            <Knopf zweit onClick={() => setTipps(tipps + 1)}>
              {tipps === 0 ? 'Tipp anzeigen' : 'Nächster Tipp'} ({tipps + 1} von {anzahl})
            </Knopf>
          )}
        </Karte>
      )}
      <Karte titel="Lösung">
        {loesung || stand === 'fertig'
          ? <>
              <Code code={variante.solution} sprache={sprache} />
              {lokal && (
                <Suspense fallback={null}>
                  <MacLoesung key={sprache} id={uebung.id} code={variante.solution} lang={sprache} />
                </Suspense>
              )}
            </>
          : <Rueckfrage text="Lösung anzeigen" frage="Erst selbst überlegen lohnt sich. Lösung trotzdem zeigen?"
              ja="Lösung zeigen" onJa={() => setLoesung(true)} />}
      </Karte>
    </>
  )

  return (
    <>
      {lokal ? (
        <div className="ct-uebung-mac">
          <div className="ct-uebung-spalte">{aufgabe}{sprachwahl}{hilfen}</div>
          <div className="ct-uebung-spalte ct-uebung-editor">
            <Suspense fallback={<Karte><p role="status">Editor wird geladen …</p></Karte>}>
              <MacArbeit key={`${sprache} ${variante.starter_code}`} uebung={uebung} lang={sprache} starter={variante.starter_code} update={update} onCode={merkeCode} />
            </Suspense>
          </div>
        </div>
      ) : (
        <>
          {aufgabe}
          {sprachwahl}
          <Karte titel="Starter-Code">
            <Code code={variante.starter_code} sprache={sprache} />
          </Karte>
          {hilfen}
        </>
      )}
      <Fuss zurueck={zurueck} oeffne={oeffne} mehr={
        <>
          {stand === 'fertig' && <p className="ct-marke-stand ct-gut">✓ Bestanden</p>}
          {stand === 'vorgemerkt' && (
            <>
              <p className="ct-marke-stand ct-vorgemerkt">Für den Mac vorgemerkt</p>
              <button type="button" className="ct-lernen-link" onClick={() => merke(false)}>Vormerkung zurücknehmen</button>
            </>
          )}
          <p className="ct-m">Als Nächstes: {danach.title}</p>
          {stand !== 'fertig' && (lokal || stand !== 'vorgemerkt') && (
            <button type="button" className="ct-lernen-link" onClick={() => oeffne(danach)}>Überspringen</button>
          )}
        </>
      }>
        {lokal ? stand === 'fertig' && <Weiter onClick={() => oeffne(danach)} />
          : stand === 'fertig' || stand === 'vorgemerkt'
            ? <Weiter onClick={() => oeffne(danach)} />
            : <Weiter text="Für den Mac vormerken & weiter" onClick={() => merke(true)} />}
      </Fuss>
    </>
  )
}
