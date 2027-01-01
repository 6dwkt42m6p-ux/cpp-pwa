// Inhalt: Bucht die offene Einheit, egal in welchem Bereich der letzte Teil erledigt wurde (wie settle_unit).
// Einstieg: useEinheitBuchen(app), genau einmal in ui/shell/App.tsx; zeichnet die App auch beim Tageswechsel neu.

import { useEffect } from 'react'
import { useHeute } from './useHeute'
import { bucheFertige } from '../../lib/einheit'
import type { AppState } from '../../lib/useAppState'

export function useEinheitBuchen({ progress, update }: AppState) {
  const today = useHeute()
  useEffect(() => {
    const now = new Date()
    if (bucheFertige(progress, now) !== progress) update(p => bucheFertige(p, now))
  }, [progress, update, today])
}
