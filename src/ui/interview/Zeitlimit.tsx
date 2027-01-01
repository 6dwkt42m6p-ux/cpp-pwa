// Inhalt: Übung mit Zeitlimit: Die Aufgabe erscheint mit dem Start; am Mac mit Editor, am iPhone mit Starter-Code und Vormerken.
// Regeln: Überziehen ist erlaubt. Ob es gereicht hat, entscheidet der Zeitpunkt des Ausführens, nicht das Ende des Kompilierens.

import { Suspense, useState } from 'react'
import { lokal } from '../../lib/lokal'
import { markExercise } from '../../lib/progress'
import type { Exercise, Progress } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import { liesStart, loescheStart, merkeStart, restSekunden } from '../../lib/zeitlimit'
import Code from '../bausteine/Code'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import { Lerntext } from '../lernen/teile'
import { MacArbeit } from '../mac/lazy'
import Uhr from './Uhr'

interface Props { uebung: Exercise; minuten: number; p: Progress; update: AppState['update'] }

export default function Zeitlimit({ uebung, minuten, p, update }: Props) {
  const [start, setStart] = useState(() => liesStart(uebung.id, Date.now()))
  const [gemerkt, setGemerkt] = useState(true)
  const [bestanden, setBestanden] = useState<{ start: number; rest: number } | null>(null)
  const stand = p.exercises[uebung.id]
  const sprache = uebung.runner === 'python' ? 'python' : 'cpp'

  if (start === null) {
    return (
      <Karte>
        <p>Du hast <strong>{minuten} Minuten</strong>. Die Aufgabe erscheint mit dem Start.</p>
        <p className="ct-m">Die Uhr läuft weiter, auch wenn du die App schließt. Nach Ablauf darfst du weiterarbeiten.</p>
        {stand?.passed && <p className="ct-marke-stand ct-gut">✓ Schon einmal bestanden</p>}
        <Knopf onClick={() => {
          const now = Date.now()
          setGemerkt(merkeStart(uebung.id, now))
          setStart(now)
        }}>Start</Knopf>
      </Karte>
    )
  }

  function setzeZurueck() {
    loescheStart(uebung.id, Date.now())
    setStart(null)
    setBestanden(null)
  }

  // Mit dem Bestehen endet der Versuch; spätere Läufe ändern sein Ergebnis nicht mehr.
  function bestehe(gestartet: number) {
    setBestanden((alt) => alt?.start === start ? alt : { start: start!, rest: restSekunden(start!, minuten, gestartet) })
    if (liesStart(uebung.id, Date.now()) === start) loescheStart(uebung.id, Date.now())
  }

  const merke = (an: boolean) => {
    const now = new Date()
    update((x) => markExercise(x, uebung.id, an, now))
  }

  const aufgabe = (
    <Karte titel="Aufgabe">
      <Lerntext text={uebung.description} />
      {uebung.runner === 'cuda_emu' && (
        <p className="ct-notiz">Läuft in CPU-Emulation: Konzepte und Korrektheit ja, echte Parallelität und Performance nein.</p>
      )}
      {!lokal && <p className="ct-notiz">Schreiben und Ausführen geht am Mac.</p>}
    </Karte>
  )

  return (
    <>
      <Uhr key={start} start={start} minuten={minuten} bestanden={bestanden?.start === start ? bestanden.rest : null} onZuruecksetzen={setzeZurueck} />
      {!gemerkt && <p className="ct-fehler" role="alert">Der Start ließ sich nicht speichern. Die Uhr gilt nur, solange diese Ansicht offen ist.</p>}
      {lokal ? (
        <div className="ct-uebung-mac">
          <div className="ct-uebung-spalte">{aufgabe}</div>
          <div className="ct-uebung-spalte ct-uebung-editor">
            <Suspense fallback={<Karte><p role="status">Editor wird geladen …</p></Karte>}>
              <MacArbeit uebung={uebung} lang={sprache} starter={uebung.starter_code} update={update} onBestanden={bestehe} />
            </Suspense>
          </div>
        </div>
      ) : (
        <>
          {aufgabe}
          <Karte titel="Starter-Code"><Code code={uebung.starter_code} sprache={sprache} /></Karte>
          {stand?.passed ? <p className="ct-marke-stand ct-gut">✓ Bestanden</p>
            : stand?.marked ? (
              <div className="ct-interview-profil">
                <p className="ct-marke-stand ct-vorgemerkt">Für den Mac vorgemerkt</p>
                <button type="button" className="ct-lernen-link" onClick={() => merke(false)}>Vormerkung zurücknehmen</button>
              </div>
            ) : <Knopf onClick={() => merke(true)}>Für den Mac vormerken</Knopf>}
        </>
      )}
    </>
  )
}
