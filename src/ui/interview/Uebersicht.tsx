// Inhalt: Übersicht „Interview“: Profil, Fragen, Simulation, Designfälle, Übungen mit Zeitlimit, am Mac STAR-Geschichten.

import { useState, type ReactNode } from 'react'
import { lokal } from '../../lib/lokal'
import type { Bundle, Exercise, Profile, Progress } from '../../lib/types'
import { liesStart } from '../../lib/zeitlimit'
import Icon from '../bausteine/Icon'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import { kapitelName } from '../lernen/pfad'
import { Standzeichen } from '../lernen/teile'

const INTERVIEW_KAPITEL = 'ch13'

interface Props {
  bundle: Bundle; profil: Profile; p: Progress; alle: boolean
  zeigeAlle: (an: boolean) => void; oeffne: (detail: string) => void; zumProfil: () => void
}

function Eintrag({ titel, unter, zeichen, onClick }: { titel: string; unter?: string; zeichen?: ReactNode; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick}>
        {zeichen}
        <span className="ct-interview-text"><span>{titel}</span>{unter && <span className="ct-schritt-art">{unter}</span>}</span>
        <Icon name="rechts" size={18} />
      </button>
    </li>
  )
}

export default function Uebersicht({ bundle, profil, p, alle, zeigeAlle, oeffne, zumProfil }: Props) {
  const [jetzt] = useState(() => Date.now())
  const passend = bundle.cases.filter((c) => c.profiles.includes(profil.id))
  const faelle = alle ? bundle.cases : passend
  const mitZeit = bundle.exercises.filter((e) => e.time_limit_min)
    .sort((a, b) => Number(a.chapter_id !== INTERVIEW_KAPITEL) - Number(b.chapter_id !== INTERVIEW_KAPITEL))

  const zeitzeile = (u: Exercise) => {
    const k = bundle.curriculum.find((c) => c.id === u.chapter_id)
    const stand = p.exercises[u.id]
    return [k && kapitelName(k), `${u.time_limit_min} min`,
      stand?.passed ? 'bestanden' : stand?.marked && 'für den Mac vorgemerkt',
      liesStart(u.id, jetzt) !== null && 'Uhr läuft'].filter(Boolean).join(' · ')
  }

  return (
    <>
      <div className="ct-interview-profil">
        <p className="ct-m">Profil: {profil.label}</p>
        <button type="button" className="ct-lernen-link" onClick={zumProfil}>Ändern</button>
      </div>
      <div className="ct-interview-karten">
        <Karte titel="Fragen">
          <p className="ct-m">Frage stellen, Code prüfen oder übersetzen lassen, auf ein Gespräch vorbereiten.</p>
          <Knopf onClick={() => oeffne('frage')}>Frage vorbereiten</Knopf>
        </Karte>
        <Karte titel="Simulation">
          <p className="ct-m">Claude spielt das Gespräch mit dir durch und zieht am Ende ein Fazit.</p>
          <Knopf onClick={() => oeffne('simulation')}>Simulation vorbereiten</Knopf>
        </Karte>
        {lokal && (
          <Karte titel="STAR-Geschichten">
            <p className="ct-m">Deine Beispiele für Verhaltensfragen. Sie liegen nur auf diesem Mac.</p>
            <Knopf onClick={() => oeffne('star')}>Geschichten öffnen</Knopf>
          </Karte>
        )}
      </div>
      <Karte titel="Designfälle">
        {faelle.length > 0
          ? <ol className="ct-schrittliste ct-interview-liste">{faelle.map((c) => <Eintrag key={c.id} titel={c.title} onClick={() => oeffne(`fall:${c.id}`)} />)}</ol>
          : <p className="ct-m">{bundle.cases.length ? 'Für dieses Profil gibt es noch keine Fälle.' : 'Im Inhaltspaket sind keine Designfälle.'}</p>}
        {passend.length < bundle.cases.length && (
          <label className="ct-interview-schalter">
            Alle zeigen<input type="checkbox" role="switch" checked={alle} onChange={(e) => zeigeAlle(e.target.checked)} />
          </label>
        )}
      </Karte>
      <Karte titel="Mit Zeitlimit">
        {mitZeit.length > 0 ? (
          <ol className="ct-schrittliste ct-interview-liste">
            {mitZeit.map((u) => (
              <Eintrag key={u.id} titel={u.title} unter={zeitzeile(u)} onClick={() => oeffne(`zeit:${u.id}`)}
                zeichen={<Standzeichen stand={p.exercises[u.id]?.passed ? 'fertig' : p.exercises[u.id]?.marked ? 'vorgemerkt' : 'offen'} />} />
            ))}
          </ol>
        ) : <p className="ct-m">Im Inhaltspaket sind keine Übungen mit Zeitlimit.</p>}
      </Karte>
    </>
  )
}
