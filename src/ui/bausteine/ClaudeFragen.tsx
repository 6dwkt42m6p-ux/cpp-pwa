// Inhalt: Knopf „Claude fragen“; aufgeklappt Frage eingeben und den fertigen Prompt kopieren.
// Regeln: nichts wird verschickt, nur kopiert. Ohne Vorlagen im Paket (ältere Fassung) erscheint nichts.

import { useState } from 'react'
import { ladeHintergrund } from '../../lib/prompts'
import type { Prompts } from '../../lib/types'
import Karte from './Karte'
import Knopf from './Knopf'
import PromptKopieren from './PromptKopieren'
import Textfeld from './Textfeld'

interface Props { prompts?: Prompts; hinweis: string; baue: (x: Prompts, hintergrund: string, frage: string) => string }

export default function ClaudeFragen({ prompts, hinweis, baue }: Props) {
  const [offen, setOffen] = useState(false)
  const [frage, setFrage] = useState('')
  if (!prompts) return null
  if (!offen) return <Knopf zweit className="ct-claude" onClick={() => setOffen(true)}>Claude fragen</Knopf>
  return (
    <Karte titel="Claude fragen">
      <p className="ct-m">{hinweis}</p>
      <Textfeld label="Deine Frage" wert={frage} onWert={setFrage} />
      <PromptKopieren baue={() => baue(prompts, ladeHintergrund(prompts), frage)} />
      <button type="button" className="ct-lernen-link" onClick={() => setOffen(false)}>Schließen</button>
    </Karte>
  )
}
