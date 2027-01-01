// Inhalt: Knopf, der einen Prompt kopiert; dazu Ansehen. Gelingt das Kopieren nicht, steht der Text zum Markieren da.
// Regeln: `baue` läuft erst beim Antippen und ohne await davor, sonst verweigert WebKit die Zwischenablage.

import { useState } from 'react'
import Knopf from './Knopf'

interface Props { baue: () => string; text?: string; zweit?: boolean }

export default function PromptKopieren({ baue, text = 'Prompt kopieren', zweit }: Props) {
  const [stand, setStand] = useState<'kopiert' | 'fehler' | null>(null)
  const [gezeigt, setGezeigt] = useState(false)
  const prompt = gezeigt ? baue() : ''

  async function kopiere() {
    setStand(null)
    try {
      await navigator.clipboard.writeText(baue())
      setStand('kopiert')
    } catch {
      setStand('fehler')
      setGezeigt(true)
    }
  }

  return (
    <div className="ct-prompt">
      <div className="ct-knoepfe">
        <Knopf zweit={zweit} onClick={kopiere}>{text}</Knopf>
        <Knopf zweit aria-expanded={gezeigt} onClick={() => setGezeigt(!gezeigt)}>{gezeigt ? 'Verbergen' : 'Ansehen'}</Knopf>
      </div>
      <p className="ct-m" role="status">
        {stand === 'kopiert' && 'Kopiert. Füge den Text in Claude ein.'}
        {stand === 'fehler' && 'Kopieren nicht möglich. Markiere den Text unten und kopiere ihn von Hand.'}
      </p>
      {gezeigt && <pre className="ct-prompt-text" tabIndex={0}>{prompt}</pre>}
    </div>
  )
}
