// Inhalt: Karten der Tageseinheit: immer die nächste offene, erst zugedeckt.

import { useState } from 'react'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import Markdown from '../bausteine/Markdown'
import { kartentext, offeneKarten } from '../../lib/einheit'
import { answerCard } from '../../lib/progress'
import type { Card } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import { THEMA } from './texte'

export default function KartenKarte({ app, cards, today }: { app: AppState; cards: Card[]; today: string }) {
  // Nach ID gemerkt: die nächste Karte ist von selbst wieder zugedeckt.
  const [aufgedeckt, setAufgedeckt] = useState<string | null>(null)
  const offen = offeneKarten(cards, app.progress.cards, today)
  const beantwortet = cards.length - offen.length
  const karte = offen[0]

  function antworte(id: string, gewusst: boolean) {
    const now = new Date()
    setAufgedeckt(null)
    app.update(p => answerCard(p, id, gewusst, today, now))
  }

  return (
    <Karte>
      <div className="ct-teil-kopf">
        <h2>Karten</h2>
        {cards.length > 0 && <span className="ct-m">{beantwortet} von {cards.length}</span>}
      </div>
      {cards.length > 0 && (
        <div className="ct-balken" aria-hidden="true"><span style={{ width: `${beantwortet / cards.length * 100}%` }} /></div>
      )}
      {!cards.length && <p className="ct-m">Keine Karten fällig. Neue kommen dazu, sobald Lektionen abgeschlossen sind.</p>}
      {cards.length > 0 && !karte && <p className="ct-m">Alle Karten dieser Einheit beantwortet.</p>}
      {karte && (
        <div key={karte.id} className="ct-lernkarte">
          <div className="ct-m">{THEMA[karte.topic]}</div>
          <div className="ct-vorne"><Markdown text={kartentext(karte.front)} /></div>
          {aufgedeckt === karte.id ? (
            <>
              <div className="ct-hinten"><Markdown text={kartentext(karte.back)} /></div>
              <div className="ct-paar">
                <Knopf zweit onClick={() => antworte(karte.id, false)}>Nicht gewusst</Knopf>
                <Knopf onClick={() => antworte(karte.id, true)}>Gewusst</Knopf>
              </div>
            </>
          ) : <Knopf onClick={() => setAufgedeckt(karte.id)}>Antwort aufdecken</Knopf>}
        </div>
      )}
    </Karte>
  )
}
