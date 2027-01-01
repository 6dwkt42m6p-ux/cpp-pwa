// Inhalt: Designfall: Aufgabe, eigener Entwurf (bleibt auf dem Gerät), Leitfragen und Rubrik, Musterantwort, „Claude fragen“.
// Regeln: Leitfragen und Musterantwort erst nach Antippen; die Musterantwort kommt nie in den Prompt.

import { useState } from 'react'
import { ladeEntwurf, speichereEntwurf } from '../../lib/faelle'
import { fallPrompt } from '../../lib/prompts'
import type { Fall, Profile, Prompts } from '../../lib/types'
import ClaudeFragen from '../bausteine/ClaudeFragen'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import Textfeld from '../bausteine/Textfeld'
import { Kurz, Lerntext } from '../lernen/teile'

const Punkte = ({ texte }: { texte: readonly string[] }) => (
  <ul className="ct-kernpunkte">{texte.map((t, i) => <li key={i}><Kurz text={t} /></li>)}</ul>
)

export default function Designfall({ fall, profil, prompts }: { fall: Fall; profil: Profile; prompts?: Prompts }) {
  const [entwurf, setEntwurf] = useState(() => ladeEntwurf(fall.id))
  const [gespeichert, setGespeichert] = useState(true)
  const [leitfragen, setLeitfragen] = useState(false)
  const [muster, setMuster] = useState(false)

  function aendere(text: string) {
    setEntwurf(text)
    setGespeichert(speichereEntwurf(fall.id, text))
  }

  return (
    <>
      <Karte><Lerntext text={fall.prompt} /></Karte>
      <Karte>
        <Textfeld label="Dein Entwurf" rows={10} wert={entwurf} onWert={aendere} />
        {gespeichert
          ? <p className="ct-m">Der Entwurf bleibt auf diesem Gerät.</p>
          : <p className="ct-fehler" role="alert">Der Entwurf ließ sich nicht speichern, der Speicher ist voll oder gesperrt. Kopiere ihn, bevor du diese Ansicht verlässt.</p>}
      </Karte>
      <div className="ct-knoepfe">
        <Knopf zweit aria-expanded={leitfragen} onClick={() => setLeitfragen(!leitfragen)}>Leitfragen und Rubrik</Knopf>
        <Knopf zweit aria-expanded={muster} onClick={() => setMuster(!muster)}>Musterantwort</Knopf>
      </div>
      {leitfragen && (
        <Karte titel="Leitfragen">
          <Punkte texte={fall.guiding_questions} />
          <h3>Rubrik</h3>
          <Punkte texte={fall.rubric} />
        </Karte>
      )}
      {muster && <Karte titel="Musterantwort"><Lerntext text={fall.sample_answer} /></Karte>}
      <ClaudeFragen prompts={prompts} hinweis="Der Prompt enthält Aufgabe, Rubrik und deinen Entwurf, nicht die Musterantwort."
        baue={(x, _hintergrund, frage) => fallPrompt(x, profil, fall, entwurf, frage)} />
    </>
  )
}
