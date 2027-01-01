// Inhalt: Stand des Abgleichs je Gegenstelle, Fehler mit Handlung, „Jetzt abgleichen“.

import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import { zuTun, type AbgleichStand } from '../../lib/abgleich'
import type { AppState } from '../../lib/useAppState'

const TOKEN_SEITE = 'https://github.com/settings/personal-access-tokens'

function wann(iso: string): string {
  const zeit = new Date(iso)
  const uhr = zeit.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
  return zeit.toDateString() === new Date().toDateString() ? `heute, ${uhr} Uhr`
    : `${zeit.toLocaleDateString('de-DE', { dateStyle: 'medium' })}, ${uhr} Uhr`
}

function Ziel({ name, stand }: { name?: string; stand: AbgleichStand }) {
  const { laeuft, zuletzt, ausstehend, fehler } = stand
  return (
    <div className="ct-abgleich">
      {name && <h3>{name}</h3>}
      <p role="status">{laeuft ? 'Wird abgeglichen …'
        : ausstehend ? 'Änderungen ausstehend: Sie liegen bisher nur auf diesem Gerät.'
          : fehler ? 'Keine eigenen Änderungen ausstehend.'
            : zuletzt ? 'Alles abgeglichen.' : 'Noch nicht abgeglichen.'}</p>
      {zuletzt && <p className="ct-m">Zuletzt abgeglichen: {wann(zuletzt)}</p>}
      {fehler && <p className={zuTun(fehler) ? 'ct-fehler' : 'ct-m'} role={zuTun(fehler) ? 'alert' : 'status'}>{fehler.message}</p>}
      {fehler && ['nurLesen', 'zugriff', 'token'].includes(fehler.art) && name !== MAC && (
        <p><a href={TOKEN_SEITE} target="_blank" rel="noreferrer">Token bei GitHub öffnen</a></p>
      )}
    </div>
  )
}

const MAC = 'Datei auf diesem Mac'

export default function AbgleichKarte({ app }: { app: AppState }) {
  const { github, mac, jetzt } = app.abgleich
  const { hatToken } = app.status
  const laeuft = github.laeuft || Boolean(mac?.laeuft)
  return (
    <Karte titel="Abgleich">
      <p className="ct-m">Der Abgleich hält den Lernstand auf iPhone und Mac gleich. Er läuft beim Öffnen und kurz nach jeder Änderung.</p>
      {mac && <Ziel name={MAC} stand={mac} />}
      {hatToken ? <Ziel name={mac ? 'Andere Geräte (GitHub)' : undefined} stand={github} /> : (
        <p>Für den Abgleich mit anderen Geräten fehlt das Token. Trage es unter „Inhalte“ ein.</p>
      )}
      {(hatToken || mac) && <Knopf zweit disabled={laeuft} onClick={jetzt}>{laeuft ? 'Wird abgeglichen …' : 'Jetzt abgleichen'}</Knopf>}
    </Karte>
  )
}
