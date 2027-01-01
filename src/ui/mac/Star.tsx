// Inhalt: STAR-Geschichten am Mac: Liste, Anlegen, Ändern, Löschen.
// Regeln: Inhalte gehen nur zum lokalen Server (lib/lokal.ts), nie in localStorage, Lernstand, Prompt oder Log.
// Ungespeichertes überlebt einen Wechsel der Ansicht in `offen`; ohne geladene Liste gibt es kein Formular.

import { useEffect, useId, useState } from 'react'
import { lokal, type StarGeschichten, type StarNotiz } from '../../lib/lokal'
import Icon from '../bausteine/Icon'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import Rueckfrage from '../bausteine/Rueckfrage'
import Textfeld from '../bausteine/Textfeld'

const FELDER: readonly { name: Exclude<keyof StarNotiz, 'title'>; label: string }[] = [
  { name: 'situation', label: 'Situation: der Rahmen in ein bis zwei Sätzen' },
  { name: 'task', label: 'Task: deine Aufgabe und das Problem' },
  { name: 'action', label: 'Action: was du getan und entschieden hast' },
  { name: 'result', label: 'Result: das Ergebnis und was du mitnimmst' },
]
const LEER: StarNotiz = { title: '', situation: '', task: '', action: '', result: '' }
const OHNE_TITEL = 'Ohne Titel wird nichts gespeichert.'
const satz = (e: unknown) => e instanceof Error ? e.message : 'Das hat nicht geklappt.'

const nurFelder = (n: StarNotiz): StarNotiz =>
  ({ title: n.title, situation: n.situation, task: n.task, action: n.action, result: n.result })
const sauber = (n: StarNotiz): StarNotiz =>
  ({ title: n.title.trim(), situation: n.situation.trim(), task: n.task.trim(), action: n.action.trim(), result: n.result.trim() })

interface Entwurf { id: string; note: StarNotiz; alterTitel?: string }
type Ergebnis = { id: string; note: StarNotiz } | { fehler: string }

/** Geändert und noch nicht beim Server; nur im Arbeitsspeicher. `melde`: die offene Ansicht. */
const offen = { stand: null as Entwurf | null, melde: null as ((e: Ergebnis) => void) | null }

/**
 * false: ohne Titel geht es nicht, außer `schliesst`: Dann kann niemand mehr einen nachtragen.
 * Wirft, wenn der Server ablehnt; der Entwurf bleibt dann offen.
 */
async function sende(sofort = false, schliesst = false): Promise<boolean> {
  const was = offen.stand
  if (!was) return true
  const note = sauber(was.note)
  if (!note.title) {
    if (!schliesst || Object.values(note).every((t) => !t)) return false
    note.title = was.alterTitel ?? 'Ohne Titel'
  }
  await lokal!.speichereStar(was.id, note, sofort)
  if (offen.stand === was) offen.stand = null
  offen.melde?.({ id: was.id, note })
  return true
}

// Am Modul statt an der Ansicht: Ungespeichertes muss auch dann ankommen, wenn beim Schließen eine andere offen ist.
const verlasse = (schliesst: boolean) => { sende(true, schliesst).catch((e) => offen.melde?.({ fehler: satz(e) })) }
window.addEventListener('pagehide', () => verlasse(true))
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') verlasse(false) })

export default function Star() {
  const titelId = useId()
  const [alle, setAlle] = useState<StarGeschichten | null>(null) // null: noch nicht geladen
  const [ladeFehler, setLadeFehler] = useState<string | null>(null)
  const [versuch, setVersuch] = useState(0)
  const [wahl, setWahl] = useState<Entwurf | null>(null)
  const [geaendert, setGeaendert] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [meldung, setMeldung] = useState<{ gut: boolean; text: string } | null>(null)

  useEffect(() => {
    let weg = false
    lokal!.star().then((x) => {
      if (weg) return
      setAlle(x)
      if (!offen.stand) return
      setWahl(offen.stand)
      setGeaendert(true)
    }, (e) => { if (!weg) setLadeFehler(satz(e)) })
    return () => { weg = true }
  }, [versuch])

  useEffect(() => {
    offen.melde = (e) => {
      if ('fehler' in e) { setMeldung({ gut: false, text: e.fehler }); return }
      setAlle((a) => a && { ...a, [e.id]: { ...e.note, updatedAt: new Date().toISOString() } })
      setGeaendert(offen.stand !== null)
    }
    return () => {
      offen.melde = null
      sende().catch(() => { /* bleibt in `offen`: erneut beim Öffnen der Ansicht und beim Schließen */ })
    }
  }, [])

  function oeffne(neu: Entwurf | null) {
    setWahl(neu)
    setGeaendert(false)
    setMeldung(null)
  }

  if (ladeFehler) {
    return (
      <Karte>
        <p className="ct-fehler" role="alert">{ladeFehler}</p>
        <Knopf zweit onClick={() => { setLadeFehler(null); setVersuch((v) => v + 1) }}>Erneut versuchen</Knopf>
      </Karte>
    )
  }
  if (!alle) return <Karte><p className="ct-m" role="status">Geschichten werden geladen …</p></Karte>

  const hinweis = (
    <p className="ct-m">
      Diese Geschichten liegen nur auf diesem Mac. Sie kommen in keinen Prompt und werden nicht abgeglichen.
      Trage trotzdem nichts Vertrauliches ein, etwa interne Projektnamen, Kennzahlen oder Kunden.
    </p>
  )

  if (!wahl) {
    const liste = Object.entries(alle).sort(([, a], [, b]) => b.updatedAt.localeCompare(a.updatedAt))
    return (
      <Karte>
        {hinweis}
        {liste.length > 0 ? (
          <ul className="ct-vorgemerkt-liste">
            {liste.map(([id, n]) => (
              <li key={id}><button type="button" onClick={() => oeffne({ id, note: nurFelder(n) })}><span>{n.title}</span></button></li>
            ))}
          </ul>
        ) : <p>Noch keine Geschichte.</p>}
        <Knopf onClick={() => oeffne({ id: crypto.randomUUID(), note: LEER })}>Neue Geschichte</Knopf>
      </Karte>
    )
  }

  const { id, note } = wahl
  const vorhanden = Object.hasOwn(alle, id)

  function aendere(name: keyof StarNotiz, wert: string) {
    const neu = { id, note: { ...note, [name]: wert }, alterTitel: vorhanden ? alle![id].title : undefined }
    offen.stand = neu
    setWahl(neu)
    setGeaendert(true)
    setMeldung(null)
  }

  async function mitSperre(f: () => Promise<void>) {
    setLaeuft(true)
    try { await f() } catch (e) { setMeldung({ gut: false, text: satz(e) }) } finally { setLaeuft(false) }
  }

  const speichere = () => mitSperre(async () => {
    if (!note.title.trim()) { setMeldung({ gut: false, text: OHNE_TITEL }); return }
    await sende()
    setMeldung({ gut: true, text: 'Gespeichert.' })
  })

  const zurListe = () => mitSperre(async () => {
    const leer = !vorhanden && Object.values(note).every((t) => !t.trim())
    if (leer) offen.stand = null
    if (await sende()) oeffne(null)
    else setMeldung({ gut: false, text: `${OHNE_TITEL} Ergänze einen Titel oder verwirf die Änderungen.` })
  })

  const verwirf = () => {
    offen.stand = null
    oeffne(vorhanden ? { id, note: nurFelder(alle[id]) } : null)
  }

  const loesche = () => mitSperre(async () => {
    const davor = offen.stand
    offen.stand = null // sonst legte das Speichern beim Verlassen die Geschichte wieder an
    try { await lokal!.speichereStar(id, null) } catch (e) { offen.stand = davor; throw e }
    setAlle((a) => a && Object.fromEntries(Object.entries(a).filter(([k]) => k !== id)))
    oeffne(null)
  })

  return (
    <Karte>
      <button type="button" className="ct-lernen-link ct-lernen-hoch" disabled={laeuft} onClick={zurListe}><Icon name="links" size={18} />Alle Geschichten</button>
      {hinweis}
      <fieldset className="ct-star-felder" disabled={laeuft}>
        <div className="ct-formular">
          <label htmlFor={titelId}>Titel</label>
          <div className="ct-eingabe"><input id={titelId} autoComplete="off" value={note.title} onChange={(e) => aendere('title', e.target.value)} /></div>
        </div>
        {FELDER.map((f) => <Textfeld key={f.name} label={f.label} wert={note[f.name]} onWert={(t) => aendere(f.name, t)} autoComplete="off" />)}
      </fieldset>
      <p className={meldung && !meldung.gut ? 'ct-fehler' : 'ct-m'} role={meldung && !meldung.gut ? 'alert' : 'status'}>
        {meldung?.text ?? (geaendert && 'Noch nicht gespeichert.')}
      </p>
      <div className="ct-knoepfe ct-star-knoepfe">
        <Knopf disabled={laeuft} onClick={speichere}>Speichern</Knopf>
        {geaendert && <Rueckfrage text="Verwerfen" frage="Die Änderungen verwerfen?" ja="Ja, verwerfen" onJa={verwirf} />}
        {vorhanden && <Rueckfrage text="Löschen" frage="Diese Geschichte endgültig löschen?" ja="Ja, löschen" onJa={loesche} />}
      </div>
    </Karte>
  )
}
