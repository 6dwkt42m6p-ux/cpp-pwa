// Inhalt: Kapitelabschluss: Zahlen, Kernpunkte, Offenes und Sprung ins nächste Kapitel (wie ui_learn.py).

import { chapterStats, neighbours, type Step } from '../../lib/learningPath'
import type { Chapter, Progress } from '../../lib/types'
import Karte from '../bausteine/Karte'
import Kennzahl from '../bausteine/Kennzahl'
import { kapitelEinstieg, kapitelName, naechsterOffene, naechstesKapitel, vorgemerkte } from './pfad'
import Schrittliste from './Schrittliste'
import { Fuss, Kurz, Weiter } from './teile'

interface Props {
  kapitel: Chapter; curriculum: readonly Chapter[]; schritt: Step; pfad: readonly Step[]; p: Progress; oeffne: (s: Step) => void
}

export default function Abschluss({ kapitel, curriculum, schritt, pfad, p, oeffne }: Props) {
  const stats = chapterStats(pfad, kapitel.id, p.lessons, p.exercises)
  const imKapitel = vorgemerkte(stats.open_steps, p)
  const offen = stats.open_steps.filter((s) => !s.known)
  const zurueck = neighbours(pfad, schritt)[0]
  const danach = naechsterOffene(pfad, p, schritt)
  const kommendes = naechstesKapitel(curriculum, pfad, kapitel.id)
  const wartend = vorgemerkte(pfad, p)
  const mitPunkten = kapitel.lessons.filter((l) => l.key_points.length > 0)
  return (
    <>
      <div className="ct-zahlen">
        <Karte><Kennzahl wert={`${stats.lessons_done}/${stats.lessons_total}`} name="Lektionen" /></Karte>
        <Karte>
          <Kennzahl wert={`${stats.exercises_done}/${stats.exercises_total}`} name="Übungen"
            zusatz={imKapitel ? `${imKapitel} vorgemerkt` : undefined} />
        </Karte>
      </div>
      {!kommendes && !danach && (
        <p className="ct-hinweis">
          {wartend
            ? `Alles durchgearbeitet. ${wartend === 1 ? '1 Übung wartet' : `${wartend} Übungen warten`} am Mac.`
            : 'Glückwunsch: Alle Lektionen und Übungen sind geschafft.'}
        </p>
      )}
      {mitPunkten.length > 0 && (
        <Karte titel="Kernpunkte">
          {mitPunkten.map((l) => (
            <div key={l.id}>
              <h3>{l.title}</h3>
              <ul className="ct-kernpunkte">{l.key_points.map((k, i) => <li key={i}><Kurz text={k} /></li>)}</ul>
            </div>
          ))}
        </Karte>
      )}
      {offen.length < stats.open_steps.length && (
        <p className="ct-m">Laut Einstufung bekannte Lektionen und ihre Übungen sind hier nicht als offen aufgeführt.</p>
      )}
      {offen.length > 0 && (
        <Karte titel="Noch offen"><Schrittliste schritte={offen} p={p} oeffne={oeffne} /></Karte>
      )}
      <Fuss zurueck={zurueck} oeffne={oeffne}>
        {kommendes
          ? <Weiter text={`${kapitelName(kommendes)}: ${kommendes.title} starten`}
              onClick={() => oeffne(kapitelEinstieg(pfad, kommendes.id, p))} />
          : danach && <Weiter onClick={() => oeffne(danach)} />}
      </Fuss>
    </>
  )
}
