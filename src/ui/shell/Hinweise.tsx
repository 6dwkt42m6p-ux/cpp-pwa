// Inhalt: Hinweise über dem Bereich, wenn Speichern oder Laden Aufmerksamkeit braucht.
// Regeln: fehlendes Netz ist kein Hinweis, die App läuft dann mit dem gespeicherten Paket.

import Knopf from '../bausteine/Knopf'
import { zuTun } from '../../lib/abgleich'
import type { AppState } from '../../lib/useAppState'
import type { Bereich } from './route'

const PROBLEM = {
  voll: 'Der Speicher ist voll oder gesperrt. Deine letzten Änderungen sind noch nicht gespeichert. Sichere den Lernstand im Profil als Datei, bevor du die App schließt.',
  defekt_blockiert: 'Der gespeicherte Lernstand ist beschädigt und ließ sich nicht sichern. Neue Änderungen werden nicht gespeichert. Sichere ihn im Profil als Datei und lösche ihn dort.',
  ungueltig: 'Die letzte Änderung ließ sich nicht speichern. Dein bisheriger Lernstand ist unverändert.',
}

export default function Hinweise({ app, bereich, zumProfil }: { app: AppState; bereich: Bereich; zumProfil: () => void }) {
  const { problem, sicherungen, paketFehler, paketNurJetzt } = app.status
  const paketHinweis = app.bundle && paketFehler && ['token', 'zugriff', 'version', 'format'].includes(paketFehler.art)
  const { mac, github } = app.abgleich
  const abgleichFehler = [mac?.fehler ?? null, github.fehler].find(f => zuTun(f)
    && !(f === github.fehler && paketHinweis && paketFehler.art === f?.art)) // ein Token-Hinweis genügt
  const profilKnopf = bereich !== 'profil' && <Knopf zweit onClick={zumProfil}>Zum Profil</Knopf>
  return (
    <>
      {problem && (
        <div className="ct-hinweis" role="alert">
          <p>{PROBLEM[problem]}</p>
          <div className="ct-knoepfe">
            {problem !== 'ungueltig' && <Knopf onClick={app.lernstand.erneutSpeichern}>Erneut speichern</Knopf>}
            {profilKnopf}
          </div>
        </div>
      )}
      {problem !== 'defekt_blockiert' && sicherungen.some(s => s.art === 'defekt') && profilKnopf && (
        <div className="ct-hinweis" role="status">
          <p>Ein gespeicherter Lernstand war beschädigt. Er liegt als Sicherung im Profil.</p>
          {profilKnopf}
        </div>
      )}
      {paketHinweis && profilKnopf && (
        <div className="ct-hinweis" role="status">
          <p>{paketFehler.message} Die gespeicherten Inhalte funktionieren weiter.</p>
          {profilKnopf}
        </div>
      )}
      {abgleichFehler && profilKnopf && (
        <div className="ct-hinweis" role="status">
          <p>Der Lernstand wird gerade nicht abgeglichen. Was zu tun ist, steht im Profil.</p>
          {profilKnopf}
        </div>
      )}
      {paketNurJetzt && (
        <div className="ct-hinweis" role="status">
          <p>Die Inhalte ließen sich nicht auf dem Gerät ablegen. Ohne Internet fehlen sie beim nächsten Start.</p>
        </div>
      )}
    </>
  )
}
