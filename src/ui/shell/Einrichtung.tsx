// Inhalt: Ersteinrichtung; steht in Heute und Lernen, solange kein Inhaltspaket da ist. Am Mac ohne Token.

import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import { lokal } from '../../lib/lokal'
import TokenFormular from '../profil/TokenFormular'
import TokenSchritte from '../profil/TokenSchritte'
import type { AppState } from '../../lib/useAppState'

export default function Einrichtung({ app }: { app: AppState }) {
  const { phase, paketFehler, hatToken, laedt } = app.status
  if (phase === 'laden') return <Karte><p role="status">Inhalte werden geladen …</p></Karte>
  if (lokal) {
    return (
      <Karte titel="Inhalte fehlen noch">
        {paketFehler && <p className="ct-fehler" role="alert">{paketFehler.message}</p>}
        <Knopf disabled={laedt} onClick={() => { void app.neuLaden() }}>{laedt ? 'Wird geladen …' : 'Erneut versuchen'}</Knopf>
      </Karte>
    )
  }
  return (
    <>
      {hatToken && (
        <Karte titel="Inhalte fehlen noch">
          {paketFehler && <p className="ct-fehler" role="alert">{paketFehler.message}</p>}
          <Knopf disabled={laedt} onClick={() => { void app.neuLaden() }}>{laedt ? 'Wird geladen …' : 'Erneut versuchen'}</Knopf>
        </Karte>
      )}
      <Karte titel={hatToken ? 'Neues Token eingeben' : 'App einrichten'}>
        <p>Die Lerninhalte liegen in einem privaten GitHub-Repo. Dafür braucht die App einmal ein Token nur für dieses Repo. Schreiben muss es dürfen, damit der Lernstand zwischen deinen Geräten abgeglichen wird.</p>
        <TokenSchritte />
        <TokenFormular app={app} />
        <p className="ct-m">Das Token bleibt auf diesem Gerät.</p>
      </Karte>
    </>
  )
}
