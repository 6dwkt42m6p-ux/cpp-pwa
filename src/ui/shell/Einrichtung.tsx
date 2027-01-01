// Inhalt: Ersteinrichtung; steht in Heute und Lernen, solange kein Inhaltspaket da ist. Am Mac ohne Token.

import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import { lokal } from '../../lib/lokal'
import TokenFormular from '../profil/TokenFormular'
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
        <p>Die Lerninhalte liegen in einem privaten GitHub-Repo. Dafür braucht die App einmal ein Token, das nur diese Inhalte lesen darf.</p>
        <ol className="ct-schritte">
          <li>
            <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Neues Token bei GitHub öffnen</a>
            {' '}und einen Namen und ein Ablaufdatum wählen.
          </li>
          <li>
            Bei „Repository access“ <b>Only select repositories</b> und dort nur <b>cpp-data</b> wählen.
            Unter „Permissions“ <b>Contents</b> auf <b>Read-only</b> setzen.
          </li>
          <li>Mit „Generate token“ erzeugen, kopieren und hier einfügen.</li>
        </ol>
        <TokenFormular app={app} />
        <p className="ct-m">Das Token bleibt auf diesem Gerät.</p>
      </Karte>
    </>
  )
}
