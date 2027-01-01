// Inhalt: Der Einstufungstest; unbeantwortet zählt als falsch, ganz leer wird nicht ausgewertet.

import { useState, type FormEvent } from 'react'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import type { PlacementQuestion } from '../../lib/types'

interface Props {
  fragen: PlacementQuestion[]
  onAuswerten: (antworten: Record<string, number>) => void
  onAbbrechen: () => void
}

export default function Einstufungstest({ fragen, onAuswerten, onAbbrechen }: Props) {
  const [antworten, setAntworten] = useState<Record<string, number>>({})
  const [leer, setLeer] = useState(false)

  function absenden(e: FormEvent) {
    e.preventDefault()
    if (Object.keys(antworten).length) onAuswerten(antworten)
    else setLeer(true)
  }

  return (
    <form className="ct-test" onSubmit={absenden}>
      <Karte titel="Einstufungstest">
        <p className="ct-m">Unbeantwortet zählt als falsch. Ein neuer Durchlauf ersetzt das Ergebnis.</p>
        <Knopf zweit onClick={onAbbrechen}>Abbrechen</Knopf>
      </Karte>
      {fragen.map((q, nr) => (
        <fieldset key={q.id} className="ct-karte">
          <legend className="ct-nur-vorlesen">Frage {nr + 1}</legend>
          <p className="ct-m" aria-hidden="true">Frage {nr + 1} von {fragen.length}</p>
          <p className="ct-frage">{q.question}</p>
          {q.options.map((option, i) => (
            <label key={i} className="ct-option">
              <input type="radio" name={q.id} checked={antworten[q.id] === i}
                onChange={() => { setLeer(false); setAntworten(a => ({ ...a, [q.id]: i })) }} />
              <span>{option}</span>
            </label>
          ))}
        </fieldset>
      ))}
      {leer && <p className="ct-hinweis" role="alert">Keine Frage beantwortet, nichts gespeichert.</p>}
      <Knopf type="submit">Auswerten</Knopf>
    </form>
  )
}
