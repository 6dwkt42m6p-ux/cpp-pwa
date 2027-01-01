// Inhalt: Kapitelübersicht mit „Weiter lernen“, Stand je Kapitel und aufklappbaren Schritten.

import { chapterStats, type Step } from '../../lib/learningPath'
import type { Chapter, Progress } from '../../lib/types'
import Anteil from '../bausteine/Anteil'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import { kapitelName, naechsterOffene, vorgemerkte } from './pfad'
import Schrittliste from './Schrittliste'

interface Props {
  curriculum: readonly Chapter[]
  pfad: readonly Step[]
  p: Progress
  offen: string | null
  klappe: (id: string | null) => void
  oeffne: (s: Step) => void
}

export default function Uebersicht({ curriculum, pfad, p, offen, klappe, oeffne }: Props) {
  const weiter = naechsterOffene(pfad, p)
  const kapitel = curriculum.find((c) => c.id === weiter?.chapter_id)
  const wartend = vorgemerkte(pfad, p)
  return (
    <>
      {weiter && kapitel ? (
        <Karte>
          <div>
            <div className="ct-m">Weiter lernen · {kapitelName(kapitel)}: {kapitel.title}</div>
            <h2>{weiter.title}</h2>
          </div>
          <Knopf onClick={() => oeffne(weiter)}>{weiter.kind === 'lesson' ? 'Lektion öffnen' : 'Übung öffnen'}</Knopf>
        </Karte>
      ) : (
        <Karte titel="Alles durchgearbeitet">
          <p className="ct-m">{wartend
            ? `${wartend === 1 ? '1 Übung wartet' : `${wartend} Übungen warten`} am Mac.`
            : 'Alle Lektionen und Übungen sind geschafft.'}</p>
        </Karte>
      )}
      {curriculum.map((c) => {
        const s = chapterStats(pfad, c.id, p.lessons, p.exercises)
        const schritte = pfad.filter((x) => x.chapter_id === c.id)
        const vor = vorgemerkte(schritte, p)
        const auf = offen === c.id
        const fertig = s.lessons_done + s.exercises_done
        return (
          <section key={c.id} className="ct-karte ct-kapitel">
            <h2>
              <button type="button" aria-expanded={auf} onClick={() => klappe(auf ? null : c.id)}>
                <span className="ct-kapitel-name">{kapitelName(c)}</span>
                <span className="ct-kapitel-text">
                  <span>{c.title}</span>
                  <span className="ct-m">
                    {s.lessons_done} von {s.lessons_total} Lektionen
                    {s.exercises_total > 0 && ` · ${s.exercises_done} von ${s.exercises_total} Übungen`}
                    {vor > 0 && <span className="ct-vorgemerkt"> · {vor} vorgemerkt</span>}
                  </span>
                </span>
              </button>
            </h2>
            <Anteil name={`Stand ${c.title}`} teile={[
              { name: 'geschafft', wert: fertig, farbe: 'ct-f-gut' },
              { name: 'vorgemerkt', wert: vor, farbe: 'ct-f-acc' },
              { name: 'offen', wert: s.lessons_total + s.exercises_total - fertig - vor, farbe: 'ct-f-offen' },
            ]} />
            {auf && (
              <>
                {(c.subtitle || c.description || c.estimated_minutes) && (
                  <p className="ct-m">
                    {[c.subtitle, c.description, c.estimated_minutes && `etwa ${c.estimated_minutes} min`].filter(Boolean).join(' · ')}
                  </p>
                )}
                <Schrittliste schritte={schritte} p={p} oeffne={oeffne} />
              </>
            )}
          </section>
        )
      })}
    </>
  )
}
