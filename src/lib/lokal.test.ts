import { describe, it, expect, vi, afterEach } from 'vitest'
import { baueLokal, erkenneLokal, LokalFehler } from './lokal'

const json = (inhalt: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(inhalt), { status })
afterEach(() => { vi.unstubAllGlobals(); document.head.innerHTML = '' })

describe('erkenneLokal', () => {
  it('ist ohne Meta null', () => { expect(erkenneLokal()).toBeNull() })
  it('nimmt den Schlüssel aus der Meta-Angabe und schickt ihn nur im Kopf', async () => {
    document.head.innerHTML = '<meta name="cpp-lokal" content="kunst-schluessel">'
    const abruf = vi.fn(async () => json({}))
    vi.stubGlobal('fetch', abruf)
    const lokal = erkenneLokal()!
    expect(lokal.kopf()).toEqual({ 'X-Cpp-Key': 'kunst-schluessel' })
    await lokal.entwuerfe()
    const [adresse, o] = abruf.mock.calls[0] as unknown as [string, RequestInit]
    expect(adresse).toBe('/api/entwuerfe')
    expect(new Headers(o.headers).get('x-cpp-key')).toBe('kunst-schluessel')
  })
})

describe('fuehreAus', () => {
  const antwort = { stdout: '1', stderr: '', art: 'ok', passed: true, feedback: 'gut', expected: '1' }
  it('sendet Code und Übung und liefert die Antwort', async () => {
    const abruf = vi.fn(async () => json(antwort))
    vi.stubGlobal('fetch', abruf)
    await expect(baueLokal('k').fuehreAus({ code: 'x', lang: 'cpp', exercise_id: 'u' })).resolves.toEqual(antwort)
    const [adresse, o] = abruf.mock.calls[0] as unknown as [string, RequestInit]
    expect(adresse).toBe('/api/run')
    expect(o.method).toBe('POST')
    expect(JSON.parse(o.body as string)).toEqual({ code: 'x', lang: 'cpp', exercise_id: 'u' })
  })
  it('macht aus 429, Serverfehlern und Abbruch deutsche Sätze', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ fehler: 'Belegt.' }, 429)))
    await expect(baueLokal('k').fuehreAus({ code: '', lang: 'cpp' })).rejects.toThrow('Es läuft schon ein Programm')
    vi.stubGlobal('fetch', vi.fn(async () => json({ fehler: 'Kaputt auf der Platte.' }, 500)))
    await expect(baueLokal('k').fuehreAus({ code: '', lang: 'cpp' })).rejects.toThrow('Kaputt auf der Platte.')
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('x') }))
    await expect(baueLokal('k').fuehreAus({ code: '', lang: 'cpp' })).rejects.toThrow(LokalFehler)
  })
})

describe('Entwürfe', () => {
  it('schreibt nacheinander in der Reihenfolge der Änderungen und liest erst danach', async () => {
    const folge: string[] = []
    let frei!: () => void
    const ersterHaengt = new Promise<void>((r) => { frei = r })
    vi.stubGlobal('fetch', vi.fn(async (_a: string, o: RequestInit) => {
      if (o.method === 'PUT') {
        const { code } = JSON.parse(o.body as string)
        if (code === 'eins') await ersterHaengt
        folge.push(code)
        return json(null, 204)
      }
      folge.push('lesen')
      return json({})
    }))
    const lokal = baueLokal('k')
    const a = lokal.speichereEntwurf('u', 'cpp', 'eins')
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
    const b = lokal.speichereEntwurf('u', 'cpp', 'zwei')
    const c = lokal.entwuerfe()
    frei()
    await Promise.all([a, b, c])
    expect(folge).toEqual(['eins', 'zwei', 'lesen'])
  })
  it('behält Ungespeichertes: nach einem Fehler gilt beim Lesen der eigene Stand, auch beim Löschen', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_a: string, o: RequestInit) =>
      o.method === 'PUT' ? json({ fehler: 'Voll.' }, 500) : json({ u: { cpp: 'alt', python: 'py' }, w: { cpp: 'w' } })))
    const lokal = baueLokal('k')
    await expect(lokal.speichereEntwurf('u', 'cpp', 'neu')).rejects.toThrow('Voll.')
    await expect(lokal.speichereEntwurf('w', 'cpp', null)).rejects.toThrow('Voll.')
    await expect(lokal.entwuerfe()).resolves.toEqual({ u: { cpp: 'neu', python: 'py' }, w: {} })
  })
  it('ein wartender älterer Entwurf überschreibt den beim Schließen gesendeten nicht', async () => {
    const folge: string[] = []
    let frei!: () => void
    const haengt = new Promise<void>((r) => { frei = r })
    vi.stubGlobal('fetch', vi.fn(async (_a: string, o: RequestInit) => {
      const { code } = JSON.parse(o.body as string)
      if (code === 'andere') await haengt
      folge.push(code)
      return json(null, 204)
    }))
    const lokal = baueLokal('k')
    const a = lokal.speichereEntwurf('w', 'cpp', 'andere')
    const b = lokal.speichereEntwurf('u', 'cpp', 'alt')
    await lokal.speichereEntwurf('u', 'cpp', 'neu', true)
    frei()
    await Promise.all([a, b])
    expect(folge).toEqual(['neu', 'andere'])
  })
  it('sendet beim Schließen sofort und mit keepalive', async () => {
    const abruf = vi.fn(async () => json(null, 204))
    vi.stubGlobal('fetch', abruf)
    void baueLokal('k').speichereEntwurf('u', 'cpp', 'x', true)
    const [, o] = abruf.mock.calls[0] as unknown as [string, RequestInit]
    expect(o.keepalive).toBe(true)
  })
})
