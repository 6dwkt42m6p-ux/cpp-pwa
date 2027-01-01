// Inhalt: Konzept-Checkliste zur Selbsteinschätzung; die Haken gehen in den Lernstand und damit in den Abgleich.

import { setConcept } from '../../lib/progress'
import type { Bundle } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import Anteil from '../bausteine/Anteil'
import Karte from '../bausteine/Karte'
import { Kurz } from '../lernen/teile'

export default function Konzepte({ app, konzepte }: { app: AppState; konzepte: Bundle['concepts'] }) {
  if (!konzepte.length) return null
  const sicher = (id: string) => app.progress.concepts[id]?.checked ?? false
  const n = konzepte.filter(k => sicher(k.id)).length

  function setze(id: string, an: boolean) {
    const now = new Date()
    app.update(p => setConcept(p, id, an, now))
  }

  return (
    <Karte titel="Konzept-Checkliste">
      <p className="ct-m">Selbst einschätzen: {n}/{konzepte.length} Konzepte sicher</p>
      <Anteil name="Sichere Konzepte" teile={[
        { name: 'sicher', wert: n, farbe: 'ct-f-gut' },
        { name: 'offen', wert: konzepte.length - n, farbe: 'ct-f-offen' },
      ]} />
      <div className="ct-konzepte">
        {konzepte.map(k => (
          <label key={k.id}>
            <input type="checkbox" checked={sicher(k.id)} onChange={e => setze(k.id, e.target.checked)} />
            <span><Kurz text={k.label} /></span>
          </label>
        ))}
      </div>
    </Karte>
  )
}
