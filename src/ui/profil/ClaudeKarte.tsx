// Inhalt: Hintergrund, den die Prompts für Claude nennen; gilt nur auf diesem Gerät.

import { useState } from 'react'
import Karte from '../bausteine/Karte'
import { ladeHintergrund, merkeHintergrund } from '../../lib/prompts'
import type { Prompts } from '../../lib/types'

export default function ClaudeKarte({ prompts }: { prompts: Prompts }) {
  const [wahl, setWahl] = useState(() => ladeHintergrund(prompts))
  return (
    <Karte titel="Fragen an Claude">
      <select className="ct-auswahl" aria-label="Dein Hintergrund" value={wahl}
        onChange={e => { setWahl(e.target.value); merkeHintergrund(e.target.value) }}>
        {prompts.hintergruende.map(h => <option key={h} value={h}>{h}</option>)}
      </select>
      <p className="ct-m">Steht als dein Hintergrund in den Prompts. Gilt auf diesem Gerät.</p>
    </Karte>
  )
}
