// Inhalt: Haftende Uhr einer Übung mit Zeitlimit; nach dem Bestehen steht sie.
// Regeln: role="timer" wird nicht im Sekundentakt vorgelesen; angesagt werden nur Ablauf und Ergebnis.

import { useEffect, useState } from 'react'
import { anzeige, restSekunden } from '../../lib/zeitlimit'
import Rueckfrage from '../bausteine/Rueckfrage'

interface Props {
  start: number; minuten: number; onZuruecksetzen: () => void
  /** Restsekunden beim Bestehen (negativ: über der Zeit); null, solange die Uhr läuft. */
  bestanden: number | null
}

export default function Uhr({ start, minuten, bestanden, onZuruecksetzen }: Props) {
  const [jetzt, setJetzt] = useState(() => Date.now())
  const steht = bestanden !== null
  useEffect(() => {
    if (steht) return
    const takt = setInterval(() => setJetzt(Date.now()), 1000)
    return () => clearInterval(takt)
  }, [steht])

  const { zeit, ueber } = anzeige(bestanden ?? restSekunden(start, minuten, jetzt))
  const ansage = !steht ? ueber && 'Zeit abgelaufen. Du kannst weiterarbeiten.'
    : ueber ? 'Bestanden, aber über der Zeit.' : 'In der Zeit bestanden.'

  return (
    <section className={`ct-karte ct-uhr${ueber ? ' ct-uhr-ueber' : steht ? ' ct-uhr-gut' : ''}`} aria-label="Zeit">
      <div className="ct-uhr-zeile">
        <div className="ct-uhr-zeit" role="timer">
          <span className="ct-n">{zeit}</span>{' '}
          <span className="ct-m">{ueber ? `über der Zeit (${minuten} min)` : `${steht ? 'übrig' : 'Restzeit'} von ${minuten} min`}</span>
        </div>
        {steht
          ? <button type="button" className="ct-lernen-link" onClick={onZuruecksetzen}>Neuer Versuch</button>
          : <Rueckfrage text="Neu beginnen" frage="Die Uhr zurücksetzen und von vorn beginnen?" ja="Ja, neu beginnen" onJa={onZuruecksetzen} />}
      </div>
      <p className="ct-uhr-ansage" role="status">{ansage}</p>
    </section>
  )
}
