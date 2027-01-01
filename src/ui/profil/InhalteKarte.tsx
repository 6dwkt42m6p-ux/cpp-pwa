// Inhalt: Stand des Inhaltspakets und Verwaltung des Tokens (am Mac nur für den Abgleich).

import { useState } from 'react'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import Rueckfrage from '../bausteine/Rueckfrage'
import TokenFormular from './TokenFormular'
import TokenSchritte from './TokenSchritte'
import { lokal } from '../../lib/lokal'
import type { AppState } from '../../lib/useAppState'

export default function InhalteKarte({ app }: { app: AppState }) {
  const [ersetzen, setErsetzen] = useState(false)
  const [aktuell, setAktuell] = useState(false)
  const { bundle, status } = app
  const { hatToken, laedt, paketFehler } = status

  async function suche() {
    setAktuell(false)
    setAktuell(await app.neuLaden())
  }

  return (
    <Karte titel="Inhalte">
      <p>{bundle
        ? `${bundle.curriculum.length} Kapitel, ${bundle.exercises.length} Übungen, ${bundle.cards.length} Karten`
        : 'Noch keine Inhalte auf diesem Gerät.'}</p>
      {bundle && <p className="ct-m">Fassung {bundle.version.slice(0, 8)}</p>}
      {paketFehler && <p className="ct-fehler" role="alert">{paketFehler.message}</p>}
      {aktuell && !laedt && !paketFehler && <p className="ct-m" role="status">Die Inhalte sind auf dem neuesten Stand.</p>}
      {(hatToken || lokal) && <Knopf zweit disabled={laedt} onClick={suche}>{laedt ? 'Wird geladen …' : 'Nach neuen Inhalten suchen'}</Knopf>}

      <h3>Token</h3>
      <p className="ct-m">{hatToken ? 'Ein Token ist auf diesem Gerät gespeichert.'
        : lokal ? 'Kein Token gespeichert. Ohne Token gibt es keinen Abgleich mit dem iPhone.'
          : 'Kein Token gespeichert. Ohne Token kommen keine neuen Inhalte.'}</p>
      {!hatToken || ersetzen ? (
        <>
          <TokenSchritte />
          <TokenFormular app={app} onFertig={() => setErsetzen(false)} />
          {ersetzen && <Knopf zweit onClick={() => setErsetzen(false)}>Abbrechen</Knopf>}
        </>
      ) : (
        <>
          <Knopf zweit onClick={() => setErsetzen(true)}>Token ersetzen</Knopf>
          <Rueckfrage text="Token entfernen" ja="Ja, entfernen" onJa={app.tokenEntfernen}
            frage="Token von diesem Gerät entfernen? Inhalte und Lernstand bleiben." />
        </>
      )}
    </Karte>
  )
}
