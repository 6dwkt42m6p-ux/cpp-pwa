// Inhalt: Inhaltspaket und Lernstand als React-Zustand der ganzen App.
// Einstieg: useAppState(), genau einmal in ui/shell/App.tsx; die Bereiche bekommen das Ergebnis als `app`.
// Regeln: Gespeichertes steht sofort da, das Netz wird danach gefragt; ein Fehler lässt das Paket stehen.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Bundle, Progress } from './types'
import { clearToken, fetchBundle, getToken, loadCached, PaketFehler, pruefeToken, setToken, tokenProblem } from './contentStore'
import { lokal } from './lokal'
import { useAbgleich, type AbgleichAnsicht } from './useAbgleich'
import { oeffneLernstand, type Aenderung, type Lernstand, type Sicherung, type SpeicherProblem } from './progressStore'

export interface AppStatus {
  /** laden: Start läuft · einrichten: kein Paket vorhanden · bereit: bundle ist gesetzt */
  phase: 'laden' | 'einrichten' | 'bereit'
  laedt: boolean
  paketFehler: PaketFehler | null
  /** Das Paket ließ sich nicht ablegen und fehlt beim nächsten Start ohne Netz. */
  paketNurJetzt: boolean
  hatToken: boolean
  problem: SpeicherProblem | null
  sicherungen: Sicherung[]
  /** Hat das Gerät dauerhaften Speicher zugesagt? null = unbekannt */
  dauerhaft: boolean | null
}

export interface AppState {
  bundle: Bundle | null
  progress: Progress
  /** Wendet eine Funktion aus progress.ts an und speichert: update(p => completeLesson(p, id, now)). `now` vorher festhalten. */
  update: (f: Aenderung) => void
  status: AppStatus
  /** Prüft das Token am Paket und speichert es bei Erfolg; sonst kommt der Satz für die Oberfläche zurück. */
  tokenEingeben: (token: string) => Promise<string | null>
  tokenEntfernen: () => void
  /** true, wenn die neueste Fassung jetzt da ist; sonst steht der Grund in status.paketFehler. */
  neuLaden: () => Promise<boolean>
  abgleich: AbgleichAnsicht
  lernstand: Pick<Lernstand, 'erneutSpeichern' | 'exportText' | 'importiere' | 'liesSicherung' | 'loescheSicherung'>
}

const alsFehler = (e: unknown) => e instanceof PaketFehler ? e : new PaketFehler('server')

export function useAppState(): AppState {
  const [lernstand] = useState(oeffneLernstand)
  const { progress, problem, sicherungen } = useSyncExternalStore(lernstand.subscribe, lernstand.stand)
  const [bundle, setBundle] = useState<Bundle | null>(null)
  const [gestartet, setGestartet] = useState(false)
  const [laedt, setLaedt] = useState(false)
  const [paketFehler, setPaketFehler] = useState<PaketFehler | null>(null)
  const [paketNurJetzt, setPaketNurJetzt] = useState(false)
  const [hatToken, setHatToken] = useState(() => getToken() !== null)
  const [tokenNr, setTokenNr] = useState(1) // neues Token: Abgleich beginnt frisch
  const abgleich = useAbgleich(lernstand, hatToken ? tokenNr : 0)
  const [dauerhaft, setDauerhaft] = useState<boolean | null>(null)
  const lauf = useRef(0) // nur der jüngste Abruf darf den Zustand ändern

  /** Holt das Paket; `vorher` läuft nach Erfolg und darf mit einem Satz abbrechen. null = geklappt oder überholt. */
  const hole = useCallback(async (token: string, vorher?: () => string | null): Promise<PaketFehler | string | null> => {
    const nr = ++lauf.current
    let nurJetzt = false
    setLaedt(true)
    try {
      const neu = await fetchBundle(token, () => { nurJetzt = true })
      if (nr !== lauf.current) return null
      const abbruch = vorher?.()
      if (abbruch) return abbruch
      setBundle(alt => alt?.version === neu.version ? alt : neu)
      setPaketNurJetzt(nurJetzt)
      setPaketFehler(null)
      return null
    } catch (e) {
      return nr === lauf.current ? alsFehler(e) : null
    } finally {
      if (nr === lauf.current) setLaedt(false)
    }
  }, [])

  const neuLaden = useCallback(async () => {
    const token = getToken()
    setHatToken(token !== null)
    if (!token && !lokal) return false // der Mac braucht keins
    const fehler = await hole(token ?? '')
    if (fehler instanceof PaketFehler) setPaketFehler(fehler)
    return fehler === null
  }, [hole])

  useEffect(() => {
    let weg = false
    void (async () => {
      const gespeichert = await loadCached()
      if (weg) return
      if (gespeichert) setBundle(alt => alt ?? gespeichert)
      await neuLaden()
      if (!weg) setGestartet(true)
    })()
    navigator.storage?.persist?.().then(ja => { if (!weg) setDauerhaft(ja) }, () => {})
    return () => { weg = true }
  }, [neuLaden])

  const tokenEingeben = useCallback(async (token: string) => {
    const vorab = tokenProblem(token)
    if (vorab) return vorab
    const sauber = token.replace(/\s+/g, '')
    if (lokal) {
      try { await pruefeToken(sauber) } catch (e) { return alsFehler(e).message }
    }
    const fehler = await hole(sauber, () => {
      try { setToken(token) } catch { return 'Der Speicher ist voll oder gesperrt. Das Token ließ sich nicht speichern.' }
      setHatToken(true)
      setTokenNr(n => n + 1)
      return null
    })
    return fehler instanceof PaketFehler ? fehler.message : fehler
  }, [hole])

  const tokenEntfernen = useCallback(() => {
    lauf.current++
    clearToken()
    setHatToken(false)
    setLaedt(false)
    setPaketFehler(null)
  }, [])

  return {
    bundle, progress, update: lernstand.update, tokenEingeben, tokenEntfernen, neuLaden, abgleich, lernstand,
    status: {
      phase: bundle ? 'bereit' : gestartet ? 'einrichten' : 'laden',
      laedt, paketFehler, paketNurJetzt, hatToken, problem, sicherungen, dauerhaft,
    },
  }
}
