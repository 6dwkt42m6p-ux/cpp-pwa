// Inhalt: wohin der Lernstand abgeglichen wird: progress.json im privaten Repo und die Datei des lokalen Servers am Mac.
// Einstieg: githubGegenstelle, macGegenstelle; Fehler sind GegenstellenFehler mit Art und deutschem Satz.
// Regeln: geschrieben wird nur gegen die gelesene Marke (sha, ETag). Schlüssel stehen nur im Kopf, nie in URL, Log oder Meldung.

const QUELLE = 'https://api.github.com/repos/6dwkt42m6p-ux/cpp-data/contents/progress.json'
const DATEI = '/api/progress'
const ZEITGRENZE_MS = 20_000
const LIMIT_PAUSE_MS = 15 * 60_000

export interface Gegenstelle {
  /** null = dort gibt es noch keinen Lernstand. */
  lies(): Promise<{ text: string; marke: string } | null>
  /** `marke` null = neu anlegen. Liefert die neue Marke; wirft `geaendert`, wenn inzwischen etwas anderes dort steht. */
  schreibe(text: string, marke: string | null): Promise<string>
}

const SATZ = {
  geaendert: 'Ein anderes Gerät gleicht gerade ab. Die App versucht es gleich noch einmal.',
  offline: 'Keine Verbindung zu GitHub. Die App gleicht ab, sobald du wieder Internet hast.',
  zeit: 'GitHub antwortet zu langsam. Die App versucht es später noch einmal.',
  ohneToken: 'Auf diesem Gerät ist kein Token mehr gespeichert. Trage es unter „Inhalte“ ein.',
  token: 'GitHub lehnt das Token ab. Es ist abgelaufen oder gelöscht. Lege ein neues an und trage es unter „Inhalte“ ein.',
  zugriff: 'Das Token hat keinen Zugriff auf den Lernstand. Wähle bei GitHub das Repo cpp-data und bei „Contents“ die Stufe „Read and write“.',
  nurLesen: 'Das Token darf nur lesen. Öffne es bei GitHub, stelle „Contents“ auf „Read and write“ und gleiche dann noch einmal ab.',
  limit: 'GitHub nimmt gerade keine weiteren Abrufe an. Die App versucht es später noch einmal.',
  server: 'GitHub antwortet gerade mit einem Fehler. Die App versucht es später noch einmal.',
  format: 'Der Lernstand bei GitHub ist beschädigt und wird nicht überschrieben. Stelle im Repo cpp-data eine frühere Fassung von progress.json wieder her.',
  version: 'Der abgelegte Lernstand stammt aus einer neueren Fassung der App. Schließe die App ganz und öffne sie wieder.',
} as const
export type GegenstellenFehlerArt = keyof typeof SATZ

const MAC_WEG = 'Der Lernstand lässt sich gerade nicht auf dem Mac sichern. Schließe die App und öffne sie wieder.'
const SATZ_MAC: Partial<Record<GegenstellenFehlerArt, string>> = {
  offline: MAC_WEG, zeit: MAC_WEG, server: MAC_WEG, zugriff: MAC_WEG,
  format: 'Die Datei mit dem Lernstand auf dem Mac ist beschädigt und wird nicht überschrieben. Stelle sie aus dem Ordner „sicherungen“ wieder her.',
}

export class GegenstellenFehler extends Error {
  readonly art: GegenstellenFehlerArt
  /** So lange soll die App mindestens warten. */
  readonly wartenMs: number
  constructor(art: GegenstellenFehlerArt, { mac = false, wartenMs = 0, cause }: { mac?: boolean; wartenMs?: number; cause?: unknown } = {}) {
    super((mac && SATZ_MAC[art]) || SATZ[art], { cause })
    this.name = 'GegenstellenFehler'
    this.art = art
    this.wartenMs = wartenMs
  }
}

/** Abruf samt Antworttext; ein Abbruch mitten in der Antwort gilt wie kein Netz. */
async function ruf(url: string, o: RequestInit, mac: boolean): Promise<{ r: Response; text: string }> {
  try {
    const r = await fetch(url, { ...o, cache: 'no-store', signal: AbortSignal.timeout(ZEITGRENZE_MS) })
    return { r, text: await r.text() }
  } catch (e) {
    const name = (e as { name?: string } | null)?.name
    throw new GegenstellenFehler(name === 'TimeoutError' || name === 'AbortError' ? 'zeit' : 'offline', { mac })
  }
}

// ── GitHub ───────────────────────────────────────────────────────────────────

/** btoa kennt nur Latin-1, der Text ist UTF-8. */
export function zuBase64(text: string): string {
  let roh = ''
  for (const b of new TextEncoder().encode(text)) roh += String.fromCharCode(b)
  return btoa(roh)
}
/** Wirft bei ungültigem Base64 oder UTF-8, statt Zeichen zu ersetzen. */
export const ausBase64 = (b64: string): string =>
  new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(b64), z => z.charCodeAt(0)))

function limitPause(r: Response): number {
  const warten = Number(r.headers.get('retry-after')) * 1000
  const bis = Number(r.headers.get('x-ratelimit-reset')) * 1000 - Date.now()
  return warten > 0 ? warten : bis > 0 ? Math.min(bis, 60 * 60_000) : LIMIT_PAUSE_MS
}

function githubFehler(r: Response, text: string, schreibt: boolean): GegenstellenFehler {
  const gebremst = r.status === 429 || (r.status === 403
    && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.has('retry-after') || /rate limit/i.test(text)))
  if (gebremst) return new GegenstellenFehler('limit', { wartenMs: limitPause(r) })
  if (schreibt && (r.status === 409 || (r.status === 422 && /sha/i.test(text)))) return new GegenstellenFehler('geaendert')
  if (r.status === 401) return new GegenstellenFehler('token')
  if (r.status === 403) return new GegenstellenFehler(schreibt ? 'nurLesen' : 'zugriff')
  return new GegenstellenFehler(r.status === 404 ? 'zugriff' : 'server')
}

export function githubGegenstelle(token: () => string | null): Gegenstelle {
  const frage = (o: RequestInit = {}) => {
    const t = token()
    if (!t) throw new GegenstellenFehler('ohneToken')
    return ruf(QUELLE, { ...o, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${t}`, ...o.headers } }, false)
  }
  return {
    async lies() {
      const { r, text } = await frage()
      // 404 heißt auch „kein Zugriff“; das zeigt sich beim Schreiben.
      if (r.status === 404) return null
      if (!r.ok) throw githubFehler(r, text, false)
      try {
        const { content, encoding, sha } = JSON.parse(text) as Record<string, unknown>
        // Über 1 MB liefert GitHub den Inhalt nicht mit (encoding "none").
        if (encoding !== 'base64' || typeof content !== 'string' || typeof sha !== 'string' || !sha) throw new Error('unerwartete Antwort')
        return { text: ausBase64(content), marke: sha }
      } catch (cause) { throw new GegenstellenFehler('format', { cause }) }
    },
    async schreibe(inhalt, marke) {
      const { r, text } = await frage({
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Lernstand abgeglichen', content: zuBase64(inhalt), ...(marke === null ? {} : { sha: marke }) }),
      })
      if (!r.ok) throw githubFehler(r, text, true)
      try { return String((JSON.parse(text) as { content: { sha: unknown } }).content.sha) } catch { throw new GegenstellenFehler('server') }
    },
  }
}

// ── Datei am Mac ─────────────────────────────────────────────────────────────

/** Schlüssel des lokalen Servers; null am iPhone und im Netz. */
export const macSchluessel = (): string | null =>
  document.querySelector<HTMLMetaElement>('meta[name="cpp-lokal"]')?.content || null

export function macGegenstelle(schluessel: string): Gegenstelle {
  const frage = (o: RequestInit = {}) => ruf(DATEI, { ...o, headers: { 'X-Cpp-Key': schluessel, ...o.headers } }, true)
  const fehler = (r: Response) => new GegenstellenFehler(
    r.status === 412 ? 'geaendert' : r.status === 403 ? 'zugriff' : r.status === 500 ? 'format' : 'server', { mac: true })
  const marke = (r: Response) => {
    const etag = r.headers.get('etag')
    if (!etag) throw new GegenstellenFehler('server', { mac: true }) // ohne Marke ließe sich nicht sicher schreiben
    return etag
  }
  return {
    async lies() {
      const { r, text } = await frage()
      if (r.status === 404) return null
      if (!r.ok) throw fehler(r)
      return { text, marke: marke(r) }
    },
    async schreibe(inhalt, alt) {
      const { r } = await frage({
        method: 'PUT', body: inhalt,
        headers: { 'Content-Type': 'application/json', ...(alt === null ? { 'If-None-Match': '*' } : { 'If-Match': alt }) },
      })
      if (!r.ok) throw fehler(r)
      return marke(r)
    },
  }
}
