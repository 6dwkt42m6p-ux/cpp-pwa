// Inhalt: Knopf, der erst nach einer Rückfrage an Ort und Stelle handelt.

import { useState } from 'react'
import Knopf from './Knopf'

interface Props { text: string; frage: string; ja: string; onJa: () => void }

export default function Rueckfrage({ text, frage, ja, onJa }: Props) {
  const [offen, setOffen] = useState(false)
  if (!offen) return <Knopf zweit onClick={() => setOffen(true)}>{text}</Knopf>
  return (
    <div className="ct-rueckfrage" role="group" aria-label={frage}>
      <p>{frage}</p>
      <div className="ct-knoepfe">
        <Knopf onClick={() => { setOffen(false); onJa() }}>{ja}</Knopf>
        <Knopf zweit onClick={() => setOffen(false)}>Abbrechen</Knopf>
      </div>
    </div>
  )
}
