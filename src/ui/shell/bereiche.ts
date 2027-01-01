// Inhalt: Bereiche mit Titel und der Zeile darüber.
// Herkunft: marathon-pwa/src/ui/shell/kopf.ts.

import type { Bereich } from './route'

export const BEREICHE: { id: Bereich; text: string }[] = [
  { id: 'heute', text: 'Heute' },
  { id: 'lernen', text: 'Lernen' },
  { id: 'interview', text: 'Interview' },
  { id: 'fortschritt', text: 'Fortschritt' },
  { id: 'profil', text: 'Profil' },
]

const ZEILE: Record<Exclude<Bereich, 'heute'>, string> = {
  lernen: 'Lernpfad', interview: 'Vorbereitung', fortschritt: 'Lernstand', profil: 'Einstellungen',
}

export function unterzeile(bereich: Bereich, jetzt = new Date()): string {
  if (bereich !== 'heute') return ZEILE[bereich]
  return jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
}
