// Inhalt: Mac-Betrieb: erkennt den lokalen Server an <meta name="cpp-lokal"> und kapselt die Aufrufe für Ausführen und Entwürfe.
// Einstieg: lokal (null am iPhone und im Netz), baueLokal.
// Regeln: der Schlüssel steht nur im Kopf X-Cpp-Key. Entwürfe werden nacheinander geschrieben; Ungespeichertes bleibt im Speicher.

export type RunSprache = 'cpp' | 'python'
export interface RunAnfrage { code: string; lang: RunSprache; exercise_id?: string; runner?: 'gpp' | 'cuda_emu' }
export interface RunAntwort {
  stdout: string; stderr: string
  art: 'ok' | 'compile' | 'laufzeit' | 'zeit' | 'gekuerzt'
  passed: boolean | null
  feedback: string; expected: string
}
export type Entwuerfe = Record<string, Partial<Record<RunSprache, string>>>

/** Meldung ist ein deutscher Satz für die Oberfläche. */
export class LokalFehler extends Error {
  constructor(satz: string) { super(satz); this.name = 'LokalFehler' }
}

const WEG = 'Der lokale Server antwortet nicht. Schließe die App und öffne sie wieder.'
const KEEPALIVE_GRENZE = 60_000

interface Offen { id: string; lang: RunSprache; code: string | null }

export function baueLokal(schluessel: string) {
  const kopf = (): Record<string, string> => ({ 'X-Cpp-Key': schluessel })
  let kette: Promise<unknown> = Promise.resolve()
  const offen = new Map<string, Offen>()

  async function ruf(pfad: string, o: RequestInit = {}, grenze = 15_000): Promise<Response> {
    let r: Response
    try {
      r = await fetch(pfad, {
        ...o, cache: 'no-store', signal: AbortSignal.timeout(grenze),
        headers: { ...kopf(), ...(o.body ? { 'Content-Type': 'application/json' } : {}) },
      })
    } catch { throw new LokalFehler(WEG) }
    if (r.ok) return r
    if (r.status === 429) throw new LokalFehler('Es läuft schon ein Programm. Warte kurz und versuche es noch einmal.')
    const satz = await r.json().then((x: { fehler?: unknown }) => x.fehler, () => null)
    throw new LokalFehler(typeof satz === 'string' ? satz : WEG)
  }

  return {
    kopf,

    async fuehreAus(anfrage: RunAnfrage): Promise<RunAntwort> {
      const r = await ruf('/api/run', { method: 'POST', body: JSON.stringify(anfrage) }, 120_000)
      return await r.json() as RunAntwort
    },

    /** `code: null` löscht. `sofort` (Seite verschwindet) überholt die Warteschlange und überlebt das Schließen. */
    speichereEntwurf(id: string, lang: RunSprache, code: string | null, sofort = false): Promise<void> {
      const eintrag = { id, lang, code }
      const wo = `${lang} ${id}`
      offen.set(wo, eintrag)
      const sende = async () => {
        if (offen.get(wo) !== eintrag) return // inzwischen überholt: Altes darf Neueres nicht überschreiben
        const body = JSON.stringify({ exercise_id: id, lang, code })
        await ruf('/api/entwuerfe', { method: 'PUT', body, keepalive: sofort && body.length < KEEPALIVE_GRENZE })
        if (offen.get(wo) === eintrag) offen.delete(wo)
      }
      const lauf = sofort ? sende() : kette.then(sende)
      kette = Promise.allSettled([kette, lauf])
      return lauf
    },

    async entwuerfe(): Promise<Entwuerfe> {
      await kette
      const alle = await (await ruf('/api/entwuerfe')).json() as Entwuerfe
      for (const { id, lang, code } of offen.values()) {
        const eintrag = { ...alle[id] }
        if (code === null) delete eintrag[lang]
        else eintrag[lang] = code
        alle[id] = eintrag
      }
      return alle
    },
  }
}
export type Lokal = ReturnType<typeof baueLokal>

/** Schlüssel des lokalen Servers; null am iPhone und im Netz. */
export const macSchluessel = (): string | null => typeof document === 'undefined' ? null
  : document.querySelector('meta[name="cpp-lokal"]')?.getAttribute('content') || null

export function erkenneLokal(): Lokal | null {
  const schluessel = macSchluessel()
  return schluessel ? baueLokal(schluessel) : null
}

export const lokal = erkenneLokal()
