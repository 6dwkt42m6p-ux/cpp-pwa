// Inhalt: die Abgleiche der App als React-Zustand: GitHub überall, dazu am Mac die Datei des lokalen Servers.
// Einstieg: useAbgleich(), genau einmal in useAppState.

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { baueAbgleich, type Abgleich, type AbgleichStand } from './abgleich'
import { getToken } from './contentStore'
import { githubGegenstelle, macGegenstelle } from './gegenstelle'
import { macSchluessel } from './lokal'
import type { Lernstand } from './progressStore'

export interface AbgleichAnsicht {
  github: AbgleichStand
  /** null am iPhone und im Netz. */
  mac: AbgleichStand | null
  jetzt: () => void
}

const ohneMac = { subscribe: () => () => {}, stand: () => null }

function baue(lernstand: Lernstand): { github: Abgleich; mac: Abgleich | null } {
  const schluessel = macSchluessel()
  return {
    github: baueAbgleich({
      name: 'github', gegenstelle: githubGegenstelle(getToken), lernstand, ruheMs: 5_000, fehlerMs: 5_000, fehlerMaxMs: 15 * 60_000,
    }),
    mac: schluessel === null ? null : baueAbgleich({
      name: 'mac', gegenstelle: macGegenstelle(schluessel), lernstand, ruheMs: 500, fehlerMs: 1_000, fehlerMaxMs: 60_000, mac: true,
    }),
  }
}

/** `tokenNr` 0 = kein Token; jede neue Nummer beginnt den Abgleich mit GitHub frisch. */
export function useAbgleich(lernstand: Lernstand, tokenNr: number): AbgleichAnsicht {
  const [{ github, mac }] = useState(() => baue(lernstand))
  const vonGithub = useSyncExternalStore(github.subscribe, github.stand)
  const vomMac = useSyncExternalStore((mac ?? ohneMac).subscribe, (mac ?? ohneMac).stand)
  useEffect(() => mac?.starte(), [mac])
  useEffect(() => tokenNr ? github.starte() : undefined, [github, tokenNr])
  const jetzt = useCallback(() => {
    void mac?.jetzt()
    if (tokenNr) void github.jetzt()
  }, [github, mac, tokenNr])
  return { github: vonGithub, mac: vomMac, jetzt }
}
