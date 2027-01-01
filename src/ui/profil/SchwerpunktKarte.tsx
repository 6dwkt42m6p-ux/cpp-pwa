// Inhalt: Schwerpunkt-Profil und Tellerrand-Anteil der Tageseinheit.

import { useId } from 'react'
import Karte from '../bausteine/Karte'
import { profilFuer } from '../../lib/einheit'
import { MAX_TELLERRAND_PCT } from '../../lib/planner'
import { setSettings } from '../../lib/progress'
import type { Progress, Profile } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'

export default function SchwerpunktKarte({ app, profiles }: { app: AppState; profiles: Profile[] }) {
  const id = useId()
  const { settings } = app.progress
  const profil = profilFuer(profiles, settings.profile_id)
  if (!profil) return null

  function setze(patch: Partial<Pick<Progress['settings'], 'profile_id' | 'tellerrand_pct'>>) {
    const now = new Date()
    app.update(p => setSettings(p, patch, now))
  }

  return (
    <Karte titel="Schwerpunkt">
      <select className="ct-auswahl" aria-label="Schwerpunkt-Profil" value={profil.id} onChange={e => setze({ profile_id: e.target.value })}>
        {profiles.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
      <p className="ct-m">{profil.description}</p>
      <div className="ct-regler">
        <label htmlFor={id}>Tellerrand-Anteil</label>
        <output htmlFor={id}>{settings.tellerrand_pct} %</output>
        <input id={id} type="range" min={0} max={MAX_TELLERRAND_PCT} step={1} value={settings.tellerrand_pct}
          onChange={e => setze({ tellerrand_pct: Number(e.target.value) })} />
      </div>
      <p className="ct-m">Anteil der Einheiten mit einer Lektion außerhalb des Schwerpunkts.</p>
    </Karte>
  )
}
