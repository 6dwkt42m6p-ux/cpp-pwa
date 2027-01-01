// Inhalt: Bereich „Profil“: Schwerpunkt, Einstufung, Darstellung, Inhalte mit Token, Abgleich, Lernstand.
// Regeln: ohne Inhaltspaket fehlen Schwerpunkt und Einstufung.

import { useEffect, useRef, useState } from 'react'
import Karte from '../bausteine/Karte'
import Segment from '../bausteine/Segment'
import { evaluatePlacement } from '../../lib/planner'
import { setPlacement } from '../../lib/progress'
import AbgleichKarte from './AbgleichKarte'
import ClaudeKarte from './ClaudeKarte'
import EinstufungKarte from './EinstufungKarte'
import Einstufungstest from './Einstufungstest'
import InhalteKarte from './InhalteKarte'
import LernstandKarte from './LernstandKarte'
import SchwerpunktKarte from './SchwerpunktKarte'
import type { BereichProps } from '../shell/types'
import './profil.css'

const WAHL = [
  { wert: 'dunkel', text: 'Dunkel' },
  { wert: 'hell', text: 'Hell' },
  { wert: 'auto', text: 'Automatisch' },
] as const

function gespeichert(offen: number): string {
  if (!offen) return 'Einstufung gespeichert.'
  const rest = offen === 1 ? 'Eine Frage war unbeantwortet und zählt' : `${offen} Fragen waren unbeantwortet und zählen`
  return `Einstufung gespeichert. ${rest} als nicht gewusst.`
}

export default function Profil({ app, gehe, darstellung, waehleDarstellung }: BereichProps) {
  const [test, setTest] = useState(false)
  const [meldung, setMeldung] = useState<string | null>(null)
  const oben = useRef<HTMLDivElement>(null)
  const ergebnis = useRef<HTMLDivElement>(null)
  const vorher = useRef(test)
  const { bundle } = app

  // Test beginnt oben; danach steht der Startpunkt im Bild.
  useEffect(() => {
    if (vorher.current === test) return
    vorher.current = test
    const ziel = test ? oben.current : ergebnis.current
    ziel?.scrollIntoView?.({ block: 'start' })
  }, [test])

  if (test && bundle) {
    const auswerten = (antworten: Record<string, number>) => {
      const now = new Date()
      const levels = evaluatePlacement(bundle.placement, antworten)
      app.update(p => setPlacement(p, levels, now))
      setMeldung(gespeichert(bundle.placement.length - Object.keys(antworten).length))
      setTest(false)
    }
    return (
      <div ref={oben} className="ct-stapel">
        <Einstufungstest fragen={bundle.placement} onAuswerten={auswerten} onAbbrechen={() => setTest(false)} />
      </div>
    )
  }

  return (
    <>
      {bundle && <SchwerpunktKarte app={app} profiles={bundle.profiles} />}
      {bundle && (
        <div ref={ergebnis} className="ct-stapel">
          <EinstufungKarte app={app} bundle={bundle} gehe={gehe} meldung={meldung}
            onStarten={() => { setMeldung(null); setTest(true) }} />
        </div>
      )}
      <Karte titel="Darstellung">
        <Segment label="Darstellung" optionen={WAHL} wert={darstellung} onWahl={waehleDarstellung} />
      </Karte>
      {bundle?.prompts && <ClaudeKarte prompts={bundle.prompts} />}
      <InhalteKarte app={app} />
      <AbgleichKarte app={app} />
      <LernstandKarte app={app} />
    </>
  )
}
