// Inhalt: Eigene Entwürfe zu Designfällen, je Fall, nur auf diesem Gerät.
// Einstieg: ladeEntwurf, speichereEntwurf.

const KEY = 'cpp_faelle'

function lies(): Record<string, string> {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (typeof x !== 'object' || x === null || Array.isArray(x)) return {}
    return Object.fromEntries(Object.entries(x).filter((e): e is [string, string] => typeof e[1] === 'string'))
  } catch { return {} }
}

export function ladeEntwurf(id: string): string {
  const alle = lies()
  return Object.hasOwn(alle, id) ? alle[id] : ''
}

/** false: Speicher voll oder gesperrt. */
export function speichereEntwurf(id: string, text: string): boolean {
  const alle = lies()
  if (text) alle[id] = text
  else delete alle[id]
  try { localStorage.setItem(KEY, JSON.stringify(alle)); return true } catch { return false }
}
