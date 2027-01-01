// Inhalt: Uhr für Übungen mit Zeitlimit: Startzeitpunkt je Übung (nur auf diesem Gerät), Restzeit und ihre Anzeige.
// Einstieg: liesStart, merkeStart, loescheStart; restSekunden, anzeige.
// Regeln: gemerkt wird der Zeitpunkt, nicht der Stand: Die Uhr läuft auch bei geschlossener App weiter. `now` in ms ist Parameter.

const KEY = 'cpp_zeitlimit'
const VERFALL_MS = 12 * 3_600_000
/** So weit darf ein Start in der Zukunft liegen, weil das System die Uhr nachstellt. */
const TOLERANZ_MS = 60_000

const gilt = (start: unknown, now: number): start is number =>
  typeof start === 'number' && start - now <= TOLERANZ_MS && now - start < VERFALL_MS

function lies(now: number): Record<string, number> {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (typeof x !== 'object' || x === null || Array.isArray(x)) return {}
    return Object.fromEntries(Object.entries(x).filter((e): e is [string, number] => gilt(e[1], now)))
  } catch { return {} }
}

/** false: Speicher voll oder gesperrt. */
function schreibe(starts: Record<string, number>): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(starts)); return true } catch { return false }
}

export function liesStart(id: string, now: number): number | null {
  const starts = lies(now)
  return Object.hasOwn(starts, id) ? starts[id] : null
}

export const merkeStart = (id: string, now: number): boolean => schreibe({ ...lies(now), [id]: now })

export function loescheStart(id: string, now: number): void {
  const starts = lies(now)
  delete starts[id]
  schreibe(starts)
}

/** Negativ: über der Zeit. */
export const restSekunden = (start: number, minuten: number, now: number): number =>
  minuten * 60 - Math.max(0, now - start) / 1000

const uhr = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

export const anzeige = (rest: number): { zeit: string; ueber: boolean } => rest > 0
  ? { zeit: uhr(Math.ceil(rest)), ueber: false }
  : { zeit: uhr(Math.floor(-rest)), ueber: true }
