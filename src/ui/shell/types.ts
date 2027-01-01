// Inhalt: Was jeder Bereich vom Rahmen bekommt.

import type { Darstellung } from '../../lib/ansicht'
import type { Bundle } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import type { Route } from './route'

export interface BereichProps {
  app: AppState
  route: Route
  gehe: (r: Route, ersetzen?: boolean) => void
  schliesse: (bereich: Route['bereich']) => void
  darstellung: Darstellung
  waehleDarstellung: (d: Darstellung) => void
}

/** Alles außer Profil steht erst im Bild, wenn das Inhaltspaket da ist. */
export type PaketBereichProps = BereichProps & { bundle: Bundle }
