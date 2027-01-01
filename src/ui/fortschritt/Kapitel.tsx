// Inhalt: Stand je Kapitel; Antippen öffnet den Kapiteleinstieg unter „Lernen“.

import { chapterStats, type Step } from '../../lib/learningPath'
import type { Chapter, Progress } from '../../lib/types'
import Anteil from '../bausteine/Anteil'
import Karte from '../bausteine/Karte'
import { kapitelEinstieg, kapitelName } from '../lernen/pfad'
import { Standzeichen } from '../lernen/teile'

interface Props {
  curriculum: readonly Chapter[]
  pfad: readonly Step[]
  p: Progress
  oeffne: (s: Step) => void
}

const STAND = { fertig: 'fertig', angefangen: 'angefangen', offen: 'offen' } as const

export default function Kapitel({ curriculum, pfad, p, oeffne }: Props) {
  return (
    <Karte titel="Kapitel">
      <ul className="ct-liste">
        {curriculum.map(c => {
          const schritte = pfad.filter(s => s.chapter_id === c.id)
          const s = chapterStats(pfad, c.id, p.lessons, p.exercises)
          const fertig = s.lessons_done + s.exercises_done
          const von = s.lessons_total + s.exercises_total
          const stand = von > 0 && fertig === von ? STAND.fertig
            : fertig > 0 || c.lessons.some(l => p.lessons[l.id]) ? STAND.angefangen : STAND.offen
          const eingestuft = schritte.every(x => x.kind !== 'lesson' || x.known)
          return (
            <li key={c.id}>
              <button type="button" className="ct-fortschritt-kapitel" disabled={!schritte.length}
                onClick={() => oeffne(kapitelEinstieg(pfad, c.id, p))}>
                <Standzeichen stand={stand} />
                <span className="ct-fortschritt-text">
                  <span><span className="ct-fortschritt-nummer">{kapitelName(c)}</span> {c.title}</span>
                  <Anteil name={`Stand ${c.title}`} teile={[
                    { name: 'geschafft', wert: fertig, farbe: 'ct-f-gut' },
                    { name: 'offen', wert: von - fertig, farbe: 'ct-f-offen' },
                  ]} />
                  <span className="ct-m">
                    <span className="ct-nur-vorlesen">{stand}: </span>
                    {s.lessons_done}/{s.lessons_total} Lektionen · {s.exercises_done}/{s.exercises_total} Übungen
                    {eingestuft && ' · eingestuft'}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Karte>
  )
}
