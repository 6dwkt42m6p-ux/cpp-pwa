// Inhalt: Stand der Einstufung in Klartext („Dein Startpunkt“) und Start des Tests.

import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import { bucheFertige, planeEinheit, startSchritt } from '../../lib/einheit'
import { placementOverview, type PlacementRow } from '../../lib/planner'
import type { Bundle } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import type { BereichProps } from '../shell/types'
import { THEMA } from '../heute/texte'
import { useHeute } from '../heute/useHeute'

interface Props { app: AppState; bundle: Bundle; gehe: BereichProps['gehe']; meldung: string | null; onStarten: () => void }

const lektionen = (n: number) => n === 1 ? '1 Lektion wird' : `${n} Lektionen werden`

function Zeile({ zeichen, thema, children }: { zeichen: '✓' | '◐' | '○'; thema: string; children: string }) {
  return (
    <li>
      <span className={zeichen === '✓' ? 'ct-zeichen ct-zeichen-gut' : 'ct-zeichen'} aria-hidden="true">{zeichen}</span>
      <span><b>{thema}:</b> {children}</span>
    </li>
  )
}

function Startpunkt({ rows }: { rows: PlacementRow[] }) {
  const neu = rows.filter(r => !r.known).map(r => THEMA[r.topic])
  return (
    <ul className="ct-startpunkt">
      {rows.filter(r => !r.chapter).map(r => (
        <Zeile key={r.topic} zeichen="✓" thema={THEMA[r.topic]}>{`sitzt, ${lektionen(r.total)} übersprungen`}</Zeile>
      ))}
      {rows.filter(r => r.chapter && r.known).map(r => (
        <Zeile key={r.topic} zeichen="◐" thema={THEMA[r.topic]}>
          {`${r.known} von ${r.total} Lektionen sitzen, weiter mit „${r.chapter!.title}“`}
        </Zeile>
      ))}
      {neu.length > 0 && <Zeile zeichen="○" thema={neu.join(', ')}>von Anfang an</Zeile>}
    </ul>
  )
}

export default function EinstufungKarte({ app, bundle, gehe, meldung, onStarten }: Props) {
  const today = useHeute()
  const { progress } = app
  const anzahl = bundle.placement.length
  const { placement } = progress
  const { unit } = planeEinheit(bucheFertige(progress, new Date(0)), bundle, today)
  const ziel = placement && startSchritt(progress, bundle, unit?.lesson?.id ?? null)
  const kapitel = ziel && bundle.curriculum.find(k => k.id === ziel.chapter_id)

  return (
    <Karte titel={placement ? 'Dein Startpunkt' : 'Einstufung'}>
      {meldung && <p className="ct-m" role="status">{meldung}</p>}
      {placement
        ? <Startpunkt rows={placementOverview(bundle.curriculum, placement.levels).filter(r => r.total > 0)} />
        : <p className="ct-m">Noch nicht eingestuft. Der Test überspringt im Plan, was du schon kannst.</p>}
      {ziel && kapitel && (
        <Knopf onClick={() => gehe({ bereich: 'lernen', detail: `${ziel.kind}:${ziel.id}` })}>Weiter mit „{kapitel.title}“</Knopf>
      )}
      {anzahl > 0 && (
        <Knopf zweit onClick={onStarten}>Einstufungstest {placement ? 'wiederholen' : 'starten'} ({anzahl} Fragen)</Knopf>
      )}
    </Karte>
  )
}
