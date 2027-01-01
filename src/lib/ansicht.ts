// Inhalt: Darstellung dunkel/hell/auto als Geräte-Einstellung.
// Einstieg: ladeDarstellung, wirksameDarstellung, wendeDarstellungAn.
// Regeln: nie synchronisiert. Das Startskript in index.html spiegelt Schlüssel und Farben (ansicht.test.ts).
// Herkunft: marathon-pwa/src/lib/ansicht.ts.

export type Darstellung = 'dunkel' | 'hell' | 'auto'
export type Theme = 'dark' | 'light'

export const THEME_KEY = 'cpp_darstellung'
export const HINTERGRUND: Record<Theme, string> = { dark: '#0D151A', light: '#EDF1F3' }
export const HELL_QUERY = '(prefers-color-scheme: light)'

export function ladeDarstellung(): Darstellung {
  let v: string | null = null
  try { v = localStorage.getItem(THEME_KEY) } catch { /* Speicher gesperrt: Standard */ }
  return v === 'hell' || v === 'auto' ? v : 'dunkel'
}

export function speichereDarstellung(d: Darstellung): void {
  try { localStorage.setItem(THEME_KEY, d) } catch { /* Speicher voll: gilt nur bis zum Neuladen */ }
}

export function wirksameDarstellung(d: Darstellung, systemHell: boolean): Theme {
  if (d === 'auto') return systemHell ? 'light' : 'dark'
  return d === 'hell' ? 'light' : 'dark'
}

export function wendeDarstellungAn(theme: Theme): void {
  document.documentElement.dataset.ctTheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', HINTERGRUND[theme])
}
