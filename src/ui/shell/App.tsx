// Inhalt: Rahmen der App — Menü links ab 900 px, sonst Leiste unten; Kopf und Bereich.
// Einstieg: default export App.
// Regeln: nur Anzeige; Logik liegt in src/lib.
// Herkunft: marathon-pwa/src/ui/shell/NeueAnsicht.tsx.

import { useEffect, useRef, type ComponentType } from 'react'
import Icon from '../bausteine/Icon'
import Heute from '../heute/Heute'
import { useEinheitBuchen } from '../heute/useEinheitBuchen'
import Lernen from '../lernen/Lernen'
import Interview from '../interview/Interview'
import Fortschritt from '../fortschritt/Fortschritt'
import Profil from '../profil/Profil'
import Fehlergrenze from './Fehlergrenze'
import Einrichtung from './Einrichtung'
import Hinweise from './Hinweise'
import { BEREICHE, unterzeile } from './bereiche'
import { useRoute } from './useRoute'
import { useMedia, AB_BREIT } from './useMedia'
import { useDarstellung } from './useDarstellung'
import { useAppState } from '../../lib/useAppState'
import type { Bereich } from './route'
import type { BereichProps, PaketBereichProps } from './types'
import './ui.css'

const MIT_PAKET: Partial<Record<Bereich, ComponentType<PaketBereichProps>>> = {
  heute: Heute, lernen: Lernen, interview: Interview, fortschritt: Fortschritt,
}
const OHNE_PAKET: Partial<Record<Bereich, ComponentType<BereichProps>>> = { profil: Profil }

export default function App() {
  const { route, gehe, schliesse } = useRoute()
  const { darstellung, theme, waehle } = useDarstellung()
  const breit = useMedia(AB_BREIT)
  const rolle = useRef<HTMLDivElement>(null)
  const { bereich, detail } = route
  const app = useAppState()
  useEinheitBuchen(app)
  const MitPaket = MIT_PAKET[bereich]
  const OhnePaket = OHNE_PAKET[bereich]
  const props: BereichProps = { app, route, gehe, schliesse, darstellung, waehleDarstellung: waehle }

  // Jeder Schrittwechsel beginnt oben; auch schmal/breit ist die Seite anders aufgebaut (T-365).
  useEffect(() => { if (rolle.current) rolle.current.scrollTop = 0 }, [bereich, detail, breit])

  const flip = () => waehle(theme === 'dark' ? 'hell' : 'dunkel')
  const flipText = theme === 'dark' ? 'Heller Modus' : 'Dunkler Modus'
  const flipIcon = theme === 'dark' ? 'sonne' : 'mond'

  const menue = (size: number) => BEREICHE.filter(b => b.id !== 'profil').map(b => (
    <button key={b.id} type="button" aria-current={b.id === bereich ? 'page' : undefined} onClick={() => gehe({ bereich: b.id })}>
      <Icon name={b.id} size={size} />{b.text}
    </button>
  ))

  return (
    <div className="ct">
      <div className="ct-statusleiste" />
      {breit && (
        <nav className="ct-menue" aria-label="Hauptbereiche">
          <div className="ct-marke"><div>C++ Trainer</div></div>
          {menue(21)}
          <button type="button" className="ct-modus" onClick={flip}><Icon name={flipIcon} />{flipText}</button>
        </nav>
      )}
      <div className="ct-rolle" ref={rolle}>
        <main className="ct-seite">
          <header className="ct-kopf">
            <div>
              <div className="ct-m">{unterzeile(bereich)}</div>
              <h1>{BEREICHE.find(b => b.id === bereich)!.text}</h1>
            </div>
            <div className="ct-kopf-knoepfe">
              {!breit && <button type="button" className="ct-rund" onClick={flip} aria-label={flipText}><Icon name={flipIcon} /></button>}
              <button type="button" className="ct-rund" onClick={() => gehe({ bereich: 'profil' })}
                aria-label="Profil" aria-current={bereich === 'profil' ? 'page' : undefined}>
                <Icon name="profil" />
              </button>
            </div>
          </header>

          <Hinweise app={app} bereich={bereich} zumProfil={() => gehe({ bereich: 'profil' })} />
          <Fehlergrenze key={bereich}>
            {OhnePaket && <OhnePaket {...props} />}
            {MitPaket && (app.bundle ? <MitPaket {...props} bundle={app.bundle} /> : <Einrichtung app={app} />)}
          </Fehlergrenze>
        </main>
      </div>
      {!breit && <nav className="ct-leiste" aria-label="Hauptbereiche">{menue(24)}</nav>}
    </div>
  )
}
