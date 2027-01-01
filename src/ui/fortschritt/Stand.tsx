// Inhalt: Gesamtstand mit Kennzahlen und der nächste offene Schritt.

import { tagVon } from '../../lib/einheit'
import type { Step } from '../../lib/learningPath'
import { serie } from '../../lib/serie'
import type { Chapter, Progress } from '../../lib/types'
import Karte from '../bausteine/Karte'
import Kennzahl from '../bausteine/Kennzahl'
import Knopf from '../bausteine/Knopf'
import { kapitelName, naechsterOffene, vorgemerkte } from '../lernen/pfad'

interface Props {
  curriculum: readonly Chapter[]
  pfad: readonly Step[]
  p: Progress
  schwerpunkt: string | undefined
  oeffne: (s: Step) => void
}

export default function Stand({ curriculum, pfad, p, schwerpunkt, oeffne }: Props) {
  const zaehle = (art: Step['kind'], fertig: (id: string) => boolean | undefined) => {
    const alle = pfad.filter(s => s.kind === art)
    return { n: alle.filter(s => fertig(s.id)).length, von: alle.length }
  }
  const lektionen = zaehle('lesson', id => p.lessons[id]?.completed)
  const uebungen = zaehle('exercise', id => p.exercises[id]?.passed)
  const von = lektionen.von + uebungen.von
  const prozent = von ? Math.round((lektionen.n + uebungen.n) / von * 100) : 0
  const tage = serie(p, tagVon(new Date()))

  const weiter = naechsterOffene(pfad, p)
  const kapitel = curriculum.find(c => c.id === weiter?.chapter_id)
  const wartend = vorgemerkte(pfad, p)
  return (
    <>
      <Karte titel="Gesamtfortschritt">
        <div>
          <div className="ct-n ct-gesamt">{prozent} %</div>
          {schwerpunkt && <div className="ct-m">Schwerpunkt {schwerpunkt}</div>}
        </div>
        <div className="ct-zahlenreihe">
          <Kennzahl wert={String(tage)} name={tage === 1 ? 'Tag Serie' : 'Tage Serie'} />
          <Kennzahl wert={`${lektionen.n}/${lektionen.von}`} name="Lektionen" />
          <Kennzahl wert={`${uebungen.n}/${uebungen.von}`} name="Übungen" />
          <Kennzahl wert={String(Object.keys(p.units).length)} name="Einheiten" />
        </div>
      </Karte>
      <Karte titel="Nächster Schritt">
        {weiter && kapitel ? (
          <>
            <p className="ct-umbruch">{kapitelName(kapitel)}: {kapitel.title} · <strong>{weiter.title}</strong></p>
            <Knopf onClick={() => oeffne(weiter)}>Weitermachen</Knopf>
          </>
        ) : (
          <p>{wartend
            ? `${wartend === 1 ? '1 Übung wartet' : `${wartend} Übungen warten`} am Mac.`
            : 'Alle Lektionen und Übungen sind geschafft.'}</p>
        )}
      </Karte>
    </>
  )
}
