// Inhalt: Skill-Matrix je Thema; breit als Tabelle, schmal je Thema ein Block mit Balken.

import { SAFE_BOX, skillMatrix, type SkillRow } from '../../lib/planner'
import type { Bundle, Profile, Progress } from '../../lib/types'
import Anteil from '../bausteine/Anteil'
import Karte from '../bausteine/Karte'
import { THEMA } from '../heute/texte'
import { AB_BREIT, useMedia } from '../shell/useMedia'

const anteil = (r: SkillRow) => r.required ? Math.round(r.done / r.required * 100) : 0
const lektionen = (r: SkillRow) => `${r.lessons_done + r.lessons_known}/${r.lessons_total}`

function Thema({ r }: { r: SkillRow }) {
  return (
    <>
      <span className="ct-thema-name">{THEMA[r.topic]}</span>
      {r.focus && <span className="ct-schwerpunkt">★ Schwerpunkt</span>}
    </>
  )
}

function Balken({ r }: { r: SkillRow }) {
  return (
    <Anteil name={`Stand ${THEMA[r.topic]}`} teile={[
      { name: 'geschafft', wert: r.done, farbe: 'ct-f-gut' },
      { name: 'offen', wert: r.required - r.done, farbe: 'ct-f-offen' },
    ]} />
  )
}

export default function Matrix({ bundle, profil, p }: { bundle: Bundle; profil: Profile; p: Progress }) {
  const breit = useMedia(AB_BREIT)
  const zeilen = skillMatrix(profil, bundle.curriculum, bundle.exercises, bundle.cards, p.lessons, p.exercises,
    p.cards, p.placement?.levels ?? {})
  return (
    <Karte titel="Skill-Matrix">
      <p className="ct-m">Lektionen und Übungen bis zum Ziellevel deines Profils; Karten gelten ab Fach {SAFE_BOX} als sicher.</p>
      {breit ? (
        <div className="ct-matrix" tabIndex={0}>
          <table>
            <thead>
              <tr>{['Thema', 'Gewicht', 'Ziel­level', 'Stand', 'Lektionen', 'davon ein­gestuft', 'Übungen', 'Karten sicher']
                .map(k => <th key={k} scope="col">{k}</th>)}</tr>
            </thead>
            <tbody>
              {zeilen.map(r => (
                <tr key={r.topic}>
                  <th scope="row"><Thema r={r} /></th>
                  <td>{r.weight} %</td>
                  <td>{r.target_level}</td>
                  <td className="ct-matrix-stand"><Balken r={r} />{anteil(r)} %</td>
                  <td>{lektionen(r)}</td>
                  <td>{r.lessons_known}</td>
                  <td>{r.exercises_passed}/{r.exercises_total}</td>
                  <td>{r.cards_safe}/{r.cards_total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="ct-liste">
          {zeilen.map(r => (
            <li key={r.topic} className="ct-thema">
              <div className="ct-thema-kopf">
                <span><Thema r={r} /></span>
                <strong>{anteil(r)} %</strong>
              </div>
              <Balken r={r} />
              <div className="ct-m">Gewicht {r.weight} % · Ziellevel {r.target_level}</div>
              <div className="ct-m">
                Lektionen {lektionen(r)} (davon eingestuft {r.lessons_known}) · Übungen {r.exercises_passed}/{r.exercises_total}
                {' · '}Karten sicher {r.cards_safe}/{r.cards_total}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Karte>
  )
}
