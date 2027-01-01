// Inhalt: Lernstand als Datei sichern und einlesen; Sicherungen ansehen und löschen.

import { useRef, useState, type ChangeEvent } from 'react'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import Rueckfrage from '../bausteine/Rueckfrage'
import { gibDateiHeraus } from '../../lib/datei'
import { pruefeImport, type Sicherung } from '../../lib/progressStore'
import type { Progress } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'

const MAX_BYTES = 5_000_000
const anzahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`
const heute = () => new Date().toLocaleDateString('sv-SE') // JJJJ-MM-TT, lokal

function umfang(p: Progress): string {
  const fertig = Object.values(p.lessons).filter(l => l.completed).length
  return `${anzahl(fertig, 'Lektion', 'Lektionen')} abgeschlossen, ${anzahl(Object.keys(p.cards).length, 'Karte', 'Karten')} beantwortet, `
    + `${anzahl(Object.keys(p.units).length, 'Tageseinheit', 'Tageseinheiten')}`
}
function name(s: Sicherung): string {
  const was = s.art === 'defekt' ? 'Beschädigter Stand' : 'Stand vor einem Import'
  const zeit = s.zeit && new Date(s.zeit)
  return zeit && !Number.isNaN(zeit.getTime())
    ? `${was}, ${zeit.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}` : was
}

export default function LernstandKarte({ app }: { app: AppState }) {
  const { progress, lernstand, status, abgleich } = app
  const mitAbgleich = status.hatToken || abgleich.mac !== null
  const auswahl = useRef<HTMLInputElement>(null)
  const [import_, setImport] = useState<{ text: string; umfang: string } | null>(null)
  const [meldung, setMeldung] = useState<{ text: string; fehler?: boolean } | null>(null)

  async function herausgeben(dateiname: string, text: string | null) {
    setMeldung(null)
    try {
      if (text === null) throw new Error()
      await gibDateiHeraus(dateiname, text)
    } catch { setMeldung({ text: 'Die Datei ließ sich nicht erstellen.', fehler: true }) }
  }

  async function gewaehlt(e: ChangeEvent<HTMLInputElement>) {
    const datei = e.target.files?.[0]
    if (!datei) return
    setMeldung(null)
    setImport(null)
    try {
      if (datei.size > MAX_BYTES) throw new Error('Die Datei ist zu groß für einen Lernstand.')
      const text = await datei.text()
      setImport({ text, umfang: umfang(pruefeImport(text)) })
    } catch (f) { setMeldung({ text: (f as Error).message, fehler: true }) }
    if (auswahl.current) auswahl.current.value = '' // dieselbe Datei erneut wählbar
  }

  function ersetzen(text: string) {
    try {
      lernstand.importiere(text)
      setMeldung({ text: 'Der Lernstand ist eingelesen. Der bisherige liegt unter „Sicherungen“.' })
    } catch (f) { setMeldung({ text: (f as Error).message, fehler: true }) }
    setImport(null)
  }

  return (
    <Karte titel="Lernstand">
      <p>{umfang(progress)}</p>
      <p className="ct-m">
        {mitAbgleich ? 'Er wird abgeglichen, siehe „Abgleich“. ' : 'Er liegt nur auf diesem Gerät. '}{status.dauerhaft === false && 'Das Gerät darf ihn bei Platzmangel löschen. '}Sichere ihn ab und zu als Datei.
      </p>
      <Knopf zweit onClick={() => herausgeben(`cpp-lernstand-${heute()}.json`, lernstand.exportText())}>Als Datei sichern</Knopf>
      <input ref={auswahl} type="file" accept=".json,application/json" hidden onChange={gewaehlt} aria-label="Lernstand-Datei" />
      {import_ ? (
        <div className="ct-rueckfrage" role="group" aria-label="Lernstand ersetzen">
          <p>In der Datei: {import_.umfang}. Damit den jetzigen Lernstand ersetzen? Er wird vorher gesichert.</p>
          {mitAbgleich && <p>Der Abgleich führt die Datei danach mit dem abgelegten Lernstand zusammen: Jüngere Einträge von dort kommen zurück, Bestandenes bleibt bestanden.</p>}
          <div className="ct-knoepfe">
            <Knopf onClick={() => ersetzen(import_.text)}>Ja, ersetzen</Knopf>
            <Knopf zweit onClick={() => setImport(null)}>Abbrechen</Knopf>
          </div>
        </div>
      ) : <Knopf zweit onClick={() => auswahl.current?.click()}>Aus Datei einlesen</Knopf>}
      {meldung && <p className={meldung.fehler ? 'ct-fehler' : 'ct-m'} role={meldung.fehler ? 'alert' : 'status'}>{meldung.text}</p>}

      {status.sicherungen.length > 0 && <h3>Sicherungen</h3>}
      {status.sicherungen.map(s => (
        <div key={s.key} className="ct-sicherung">
          <p>{name(s)}</p>
          <div className="ct-knoepfe">
            <Knopf zweit onClick={() => herausgeben(`cpp-sicherung-${(s.zeit ?? heute()).slice(0, 10)}.json`, lernstand.liesSicherung(s.key))}>Sichern</Knopf>
            <Rueckfrage text="Löschen" ja="Ja, löschen" frage="Diese Sicherung endgültig löschen?" onJa={() => lernstand.loescheSicherung(s.key)} />
          </div>
        </div>
      ))}
    </Karte>
  )
}
