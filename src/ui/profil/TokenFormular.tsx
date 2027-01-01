// Inhalt: Token einfügen, prüfen und speichern; für Ersteinrichtung und Profil.

import { useId, useState, type FormEvent } from 'react'
import Knopf from '../bausteine/Knopf'
import type { AppState } from '../../lib/useAppState'

export default function TokenFormular({ app, onFertig }: { app: AppState; onFertig?: () => void }) {
  const [token, setToken] = useState('')
  const [fehler, setFehler] = useState<string | null>(null)
  const id = useId()
  const { laedt } = app.status
  const kannEinfuegen = typeof navigator.clipboard?.readText === 'function'

  async function absenden(e: FormEvent) {
    e.preventDefault()
    setFehler(null)
    const satz = await app.tokenEingeben(token)
    if (satz) setFehler(satz)
    else { setToken(''); onFertig?.() }
  }
  async function einfuegen() {
    try { setToken((await navigator.clipboard.readText()).trim()); setFehler(null) } catch {
      setFehler('Einfügen wurde nicht erlaubt. Tippe lange in das Feld und wähle „Einsetzen“.')
    }
  }

  // Ohne name-Attribut kann das Token auch bei einem Absenden durch den Browser nicht in die Adresse geraten.
  return (
    <form className="ct-formular" onSubmit={absenden}>
      <label htmlFor={id}>Token</label>
      <div className="ct-eingabe">
        <input id={id} type="text" value={token} onChange={e => setToken(e.target.value)} placeholder="github_pat_…"
          autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={fehler !== null}
          aria-describedby={fehler ? `${id}-fehler` : undefined} />
        {kannEinfuegen && <Knopf zweit onClick={einfuegen}>Einfügen</Knopf>}
      </div>
      {fehler && <p id={`${id}-fehler`} className="ct-fehler" role="alert">{fehler}</p>}
      <Knopf type="submit" disabled={laedt}>{laedt ? 'Wird geladen …' : 'Prüfen und laden'}</Knopf>
    </form>
  )
}
