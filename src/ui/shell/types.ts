// Inhalt: Was jeder Bereich vom Rahmen bekommt.

import type { Darstellung } from '../../lib/ansicht'
import type { Route } from './route'

export interface BereichProps {
  route: Route
  gehe: (r: Route, ersetzen?: boolean) => void
  schliesse: (bereich: Route['bereich']) => void
  darstellung: Darstellung
  waehleDarstellung: (d: Darstellung) => void
}
