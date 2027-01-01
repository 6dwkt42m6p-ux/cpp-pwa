// Inhalt: kleine Bausteine, um fremdes JSON gegen eine Form zu prüfen.
// Regeln: ein Prüfer wirft mit dem Ort im Text, nie mit dem Inhalt; unbekannte Zusatzfelder sind erlaubt.

export type Pruefer = (x: unknown, wo: string) => void

const wenn = (gilt: (x: unknown) => boolean, erwartet: string): Pruefer => (x, wo) => {
  if (!gilt(x)) throw new Error(`${wo}: ${erwartet} erwartet`)
}
const istObjekt = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

export const egal: Pruefer = () => {}
export const text = wenn(x => typeof x === 'string', 'Text')
export const kennung = wenn(x => typeof x === 'string' && x !== '', 'Text')
export const bool = wenn(x => typeof x === 'boolean', 'ja/nein')
export const zahl = wenn(Number.isFinite, 'Zahl')
export const ganz = (von: number, bis = Infinity) =>
  wenn(x => Number.isInteger(x) && (x as number) >= von && (x as number) <= bis, `ganze Zahl ab ${von}${bis < Infinity ? ` bis ${bis}` : ''}`)
export const eins = (...werte: unknown[]) => wenn(x => werte.includes(x), werte.join(' | '))

/** Kalendertag als JJJJ-MM-TT. */
export const tag = wenn(x => {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false
  const d = new Date(`${x}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(x)
}, 'Datum JJJJ-MM-TT')
/** Zeitpunkt wie von toISOString(). */
export const zeitpunkt = wenn(x => typeof x === 'string' && /^\d{4}-.*Z$/.test(x)
  && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString() === x, 'Zeitpunkt in UTC')

export const nullbar = (p: Pruefer): Pruefer => (x, wo) => { if (x !== null) p(x, wo) }
export const optional = (p: Pruefer): Pruefer => (x, wo) => { if (x !== undefined) p(x, wo) }
export const liste = (p: Pruefer): Pruefer => (x, wo) => {
  if (!Array.isArray(x)) throw new Error(`${wo}: Liste erwartet`)
  x.forEach((e, i) => p(e, `${wo}[${i}]`))
}
export const objekt = (felder: Record<string, Pruefer>): Pruefer => (x, wo) => {
  if (!istObjekt(x)) throw new Error(`${wo}: Objekt erwartet`)
  for (const [name, p] of Object.entries(felder)) p(x[name], `${wo}.${name}`)
}
export const verzeichnis = (p: Pruefer, schluessel: Pruefer = egal): Pruefer => (x, wo) => {
  if (!istObjekt(x)) throw new Error(`${wo}: Objekt erwartet`)
  for (const [k, e] of Object.entries(x)) { schluessel(k, `${wo}, Schlüssel`); p(e, `${wo}, Eintrag`) }
}
