// Inhalt: Frage an Claude vorbereiten: Art, Frage, Code, Beispielfragen, fertiger Prompt zum Kopieren.

import { useState } from 'react'
import { fragePrompt, ladeHintergrund, type FrageArt } from '../../lib/prompts'
import type { Profile, Prompts } from '../../lib/types'
import Karte from '../bausteine/Karte'
import PromptKopieren from '../bausteine/PromptKopieren'
import Segment from '../bausteine/Segment'
import Textfeld from '../bausteine/Textfeld'

const ARTEN: readonly { wert: FrageArt; text: string }[] = [
  { wert: 'frage', text: 'Frage' }, { wert: 'review', text: 'Code prüfen' },
  { wert: 'uebersetzung', text: 'C nach C++' }, { wert: 'vorbereitung', text: 'Vorbereitung' },
]
const MIT_CODE: readonly FrageArt[] = ['review', 'uebersetzung']

export default function Fragen({ prompts, profil }: { prompts: Prompts; profil: Profile }) {
  const [art, setArt] = useState<FrageArt>('frage')
  const [frage, setFrage] = useState('')
  const [code, setCode] = useState('')
  const mitCode = MIT_CODE.includes(art)
  const codefeld = <Textfeld label={art === 'uebersetzung' ? 'Dein C-Code' : mitCode ? 'Dein Code' : 'Code (freiwillig)'} code rows={mitCode ? 8 : 4} wert={code} onWert={setCode} />
  const fragefeld = <Textfeld label={mitCode ? 'Frage dazu (freiwillig)' : 'Deine Frage'} wert={frage} onWert={setFrage} />

  return (
    <>
      <div className="ct-interview-art"><Segment label="Art" optionen={ARTEN} wert={art} onWahl={setArt} /></div>
      <Karte>
        {mitCode ? <>{codefeld}{fragefeld}</> : <>{fragefeld}{codefeld}</>}
        <PromptKopieren key={art} baue={() => fragePrompt(prompts, art, profil, ladeHintergrund(prompts), frage, code)} />
      </Karte>
      {!mitCode && prompts.beispielfragen.length > 0 && (
        <Karte titel="Beispielfragen">
          <p className="ct-m">Antippen übernimmt die Frage ins Feld oben.</p>
          <ul className="ct-schrittliste">
            {prompts.beispielfragen.map((b) => (
              <li key={b}><button type="button" aria-pressed={b === frage} onClick={() => setFrage(b)}><span>{b}</span></button></li>
            ))}
          </ul>
        </Karte>
      )}
    </>
  )
}
