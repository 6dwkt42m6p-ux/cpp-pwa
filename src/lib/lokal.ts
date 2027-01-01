// Inhalt: Mac-Betrieb: erkennt den lokalen Server an <meta name="cpp-lokal"> und kapselt die Aufrufe für Ausführen, Entwürfe und STAR.
// Einstieg: lokal (null am iPhone und im Netz), baueLokal.
// Regeln: der Schlüssel steht nur im Kopf X-Cpp-Key. Entwürfe werden nacheinander geschrieben; Ungespeichertes bleibt im Speicher.
// STAR-Geschichten gehen nur zwischen Fenster und lokalem Server hin und her: nie in localStorage, Lernstand, Prompt oder Log.

export type RunSprache = 'cpp' | 'python'
export interface RunAnfrage { code: string; lang: RunSprache; exercise_id?: string; runner?: 'gpp' | 'cuda_emu' }
export interface RunAntwort {
  stdout: string; stderr: string
  art: 'ok' | 'compile' | 'laufzeit' | 'zeit' | 'gekuerzt'
  passed: boolean | null
  feedback: string; expected: string
}
export type Entwuerfe = Record<string, Partial<Record<RunSprache, string>>>

export interface StarNotiz { title: string; situation: string; task: string; action: string; result: string }
export type StarGeschichten = Record<string, StarNotiz & { updatedAt: string }>

/** Meldung ist ein deutscher Satz für die Oberfläche. */
export class LokalFehler extends Error {
  constructor(satz: string) { super(satz); this.name = 'LokalFehler' }
}

const WEG = 'Der lokale Server antwortet nicht. Schließe die App und öffne sie wieder.'
const KEEPALIVE_GRENZE = 60_000

interface Offen { id: string; lang: RunSprache; code: string | null; fehler?: string }

export function baueLokal(schluessel: string) {
  const kopf = (): Record<string, string> => ({ 'X-Cpp-Key': schluessel })
  let kette: Promise<unknown> = Promise.resolve()
  const offen = new Map<string, Offen>()
  let starKette: Promise<unknown> = Promise.resolve()
  let starLaeuft = 0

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

  /** Was beim Speichern gescheitert ist, noch einmal senden; was unterwegs ist, bleibt unberührt. */
  async function holeNach(sofort = false): Promise<void> {
    const gescheitert = [...offen.values()].filter(e => e.fehler !== undefined)
    await Promise.allSettled(gescheitert.map(e => speichereEntwurf(e.id, e.lang, e.code, sofort)))
  }

  /** `code: null` löscht. `sofort` (Seite verschwindet) überholt die Warteschlange und überlebt das Schließen. */
  function speichereEntwurf(id: string, lang: RunSprache, code: string | null, sofort = false): Promise<void> {
    const eintrag: Offen = { id, lang, code }
    const wo = `${lang} ${id}`
    offen.set(wo, eintrag)
    const sende = async () => {
      if (offen.get(wo) !== eintrag) return // inzwischen überholt: Altes darf Neueres nicht überschreiben
      const body = JSON.stringify({ exercise_id: id, lang, code })
      try {
        await ruf('/api/entwuerfe', { method: 'PUT', body, keepalive: sofort && body.length < KEEPALIVE_GRENZE })
      } catch (e) { eintrag.fehler = (e as Error).message; throw e }
      if (offen.get(wo) === eintrag) offen.delete(wo)
    }
    const lauf = sofort ? sende() : kette.then(sende)
    kette = Promise.allSettled([kette, lauf])
    return lauf
  }

  return {
    kopf,
    speichereEntwurf,
    holeNach,
    /** Warum der letzte Entwurf noch nicht auf dem Mac liegt; null, wenn er gesichert ist. */
    ungesichert: (id: string, lang: RunSprache): string | null => offen.get(`${lang} ${id}`)?.fehler ?? null,

    async fuehreAus(anfrage: RunAnfrage): Promise<RunAntwort> {
      const r = await ruf('/api/run', { method: 'POST', body: JSON.stringify(anfrage) }, 120_000)
      return await r.json() as RunAntwort
    },

    async entwuerfe(): Promise<Entwuerfe> {
      await kette
      await holeNach()
      const alle = await (await ruf('/api/entwuerfe')).json() as Entwuerfe
      for (const { id, lang, code } of offen.values()) {
        const eintrag = { ...alle[id] }
        if (code === null) delete eintrag[lang]
        else eintrag[lang] = code
        alle[id] = eintrag
      }
      return alle
    },

    /** Liest erst, wenn alles Abgeschickte angekommen oder gescheitert ist. */
    async star(): Promise<StarGeschichten> {
      await starKette
      return await (await ruf('/api/star')).json() as StarGeschichten
    },

    /** `note: null` löscht. `sofort` (Seite verschwindet): ohne Umweg, aber nie vor einem laufenden Speichern. */
    speichereStar(id: string, note: StarNotiz | null, sofort = false): Promise<void> {
      const body = JSON.stringify({ id, note })
      const sende = async () => { await ruf('/api/star', { method: 'PUT', body, keepalive: sofort && body.length < KEEPALIVE_GRENZE }) }
      const lauf = (sofort && starLaeuft === 0 ? sende() : starKette.then(sende)).finally(() => { starLaeuft-- })
      starLaeuft++
      starKette = Promise.allSettled([starKette, lauf])
      return lauf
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

/** Auch ohne offene Übung: Gescheitertes beim Verbergen und Schließen senden. Am `window` erst nach den Hörern der Übung. */
export function sichereBeimVerlassen(l: Lokal): () => void {
  const verlasse = () => { void l.holeNach(true) }
  const wechsel = () => { if (document.visibilityState === 'hidden') verlasse() }
  window.addEventListener('pagehide', verlasse)
  window.addEventListener('visibilitychange', wechsel)
  return () => { window.removeEventListener('pagehide', verlasse); window.removeEventListener('visibilitychange', wechsel) }
}

export const lokal = erkenneLokal()
if (lokal) sichereBeimVerlassen(lokal)
