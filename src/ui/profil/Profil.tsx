// Inhalt: Bereich „Profil“: Darstellung, Inhalte mit Token, Lernstand.

import Karte from '../bausteine/Karte'
import Segment from '../bausteine/Segment'
import InhalteKarte from './InhalteKarte'
import LernstandKarte from './LernstandKarte'
import type { BereichProps } from '../shell/types'

const WAHL = [
  { wert: 'dunkel', text: 'Dunkel' },
  { wert: 'hell', text: 'Hell' },
  { wert: 'auto', text: 'Automatisch' },
] as const

export default function Profil({ app, darstellung, waehleDarstellung }: BereichProps) {
  return (
    <>
      <Karte titel="Darstellung">
        <Segment label="Darstellung" optionen={WAHL} wert={darstellung} onWahl={waehleDarstellung} />
      </Karte>
      <InhalteKarte app={app} />
      <LernstandKarte app={app} />
    </>
  )
}
