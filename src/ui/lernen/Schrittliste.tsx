// Inhalt: Schritte eines Kapitels als antippbare Liste mit Stand.

import type { Step } from '../../lib/learningPath'
import type { Progress } from '../../lib/types'
import { detailVon, schrittStand, type Stand } from './pfad'
import { Standzeichen } from './teile'

const ART = { lesson: 'Lektion', exercise: 'Übung', summary: 'Abschluss' }

function standText(s: Step, stand: Stand): string {
  if (stand === 'fertig') return s.kind === 'exercise' ? 'bestanden' : 'abgeschlossen'
  if (stand === 'vorgemerkt') return 'für den Mac vorgemerkt'
  return stand === 'offen' ? 'offen' : stand
}

interface Props { schritte: readonly Step[]; p: Progress; aktuell?: Step; oeffne: (s: Step) => void }

export default function Schrittliste({ schritte, p, aktuell, oeffne }: Props) {
  return (
    <ol className="ct-schrittliste">
      {schritte.map((s) => {
        const stand = schrittStand(s, p)
        return (
          <li key={detailVon(s)}>
            <button type="button" aria-current={aktuell && detailVon(aktuell) === detailVon(s) ? 'step' : undefined}
              className={s.kind === 'exercise' ? 'ct-uebung' : undefined} onClick={() => oeffne(s)}>
              {s.kind === 'summary' ? <span className="ct-stand" aria-hidden="true">Σ</span> : <Standzeichen stand={stand} />}
              <span>
                <span className="ct-schritt-titel">{s.title}</span>
                {s.kind !== 'summary' && (
                  <span className={`ct-schritt-art${stand === 'vorgemerkt' ? ' ct-vorgemerkt' : ''}`}>
                    {ART[s.kind]} · {standText(s, stand)}
                  </span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
