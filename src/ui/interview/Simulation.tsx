// Inhalt: Interview-Simulation: Start-Prompt und Anfrage für das Fazit zum Kopieren. Den Verlauf führt Claude.

import { fazitPrompt, ladeHintergrund, simulationPrompt } from '../../lib/prompts'
import type { Profile, Prompts } from '../../lib/types'
import Karte from '../bausteine/Karte'
import PromptKopieren from '../bausteine/PromptKopieren'

export default function Simulation({ prompts, profil }: { prompts: Prompts; profil: Profile }) {
  return (
    <>
      <Karte titel="1. Gespräch starten">
        <p className="ct-m">Öffne in Claude einen neuen Chat und füge den Start-Prompt ein. Antworte dann dort auf jede Frage.</p>
        <PromptKopieren text="Start-Prompt kopieren" baue={() => simulationPrompt(prompts, profil, ladeHintergrund(prompts))} />
      </Karte>
      <Karte titel="2. Fazit holen">
        <p className="ct-m">Füge die Anfrage am Ende in denselben Chat ein.</p>
        <PromptKopieren zweit text="Fazit-Anfrage kopieren" baue={() => fazitPrompt(prompts, profil)} />
      </Karte>
    </>
  )
}
