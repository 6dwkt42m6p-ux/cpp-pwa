// Inhalt: Bereich „Profil“, vorerst nur die Darstellung.

import Karte from '../bausteine/Karte'
import Segment from '../bausteine/Segment'
import type { BereichProps } from '../shell/types'

const WAHL = [
  { wert: 'dunkel', text: 'Dunkel' },
  { wert: 'hell', text: 'Hell' },
  { wert: 'auto', text: 'Automatisch' },
] as const

export default function Profil({ darstellung, waehleDarstellung }: BereichProps) {
  return (
    <Karte titel="Darstellung">
      <Segment label="Darstellung" optionen={WAHL} wert={darstellung} onWahl={waehleDarstellung} />
    </Karte>
  )
}
