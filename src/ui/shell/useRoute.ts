// Herkunft: marathon-pwa/src/ui/shell/useRoute.ts.
// Inhalt: Aktuelle Adresse als React-State; Zurück-Geste und Neuladen laufen über die Browser-History.
// Einstieg: useRoute() → { route, gehe, schliesse }.

import { useCallback, useEffect, useState } from 'react'
import { parseHash, buildHash, type Route } from './route'

const url = (r: Route) => window.location.pathname + window.location.search + buildHash(r)

export function useRoute() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const lesen = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('popstate', lesen)
    window.addEventListener('hashchange', lesen)
    return () => {
      window.removeEventListener('popstate', lesen)
      window.removeEventListener('hashchange', lesen)
    }
  }, [])

  // `ersetzen`: kein neuer Zurück-Schritt (Schrittwechsel innerhalb eines Bereichs).
  const gehe = useCallback((r: Route, ersetzen?: boolean) => {
    if (window.location.hash !== buildHash(r)) {
      if (ersetzen) window.history.replaceState(window.history.state, '', url(r))
      else window.history.pushState({ ctIntern: true }, '', url(r))
    }
    setRoute(r)
  }, [])

  // Detail schließen: eigener Eintrag → zurück; nach Neuladen/Direktaufruf den Eintrag ersetzen.
  const schliesse = useCallback((bereich: Route['bereich']) => {
    if ((window.history.state as { ctIntern?: boolean } | null)?.ctIntern) { window.history.back(); return }
    window.history.replaceState(null, '', url({ bereich }))
    setRoute({ bereich })
  }, [])

  return { route, gehe, schliesse }
}
