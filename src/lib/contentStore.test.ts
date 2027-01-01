import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { loadCached, fetchBundle, getToken, setToken, clearToken, PaketFehler, tokenProblem } from './contentStore'
import { paket, stubAblage, antwort, TEST_TOKEN } from './testdaten'

const art = (v: Promise<unknown>) => v.then(() => 'kein Fehler', e => (e as PaketFehler).art)
let holen: ReturnType<typeof vi.fn>

beforeEach(() => {
  stubAblage()
  holen = vi.fn(async () => antwort(paket(), 200, { etag: '"e1"' }))
  vi.stubGlobal('fetch', holen)
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear() })

describe('Paket laden', () => {
  it('holt das Paket, legt es ab und nennt das Token nur im Kopf', async () => {
    expect(await loadCached()).toBeNull()
    expect(await fetchBundle(TEST_TOKEN)).toEqual(paket())
    expect(await loadCached()).toEqual(paket())
    const [url, req] = holen.mock.calls[0]
    expect(url).toMatch(/^https:\/\/api\.github\.com\/repos\/.*\/cpp-data\/contents\/content\.json$/)
    expect(req.headers).toEqual({ Accept: 'application/vnd.github.raw+json', Authorization: `Bearer ${TEST_TOKEN}` })
    expect(req.cache).toBe('no-store')
  })
  it('nimmt ein Paket ohne Vorlagen an', async () => {
    const p = { ...paket(), prompts: undefined }
    holen.mockResolvedValue(antwort(p))
    expect((await fetchBundle(TEST_TOKEN)).prompts).toBeUndefined()
  })
  it('nimmt Lektionen ohne Python-Code und mit moderner C++-Fassung an', async () => {
    const p = paket()
    Object.assign(p.curriculum[0].lessons[0], { python: { note: 'Hinweis' }, c_vs_cpp: { c_code: 'a', cpp_code: 'b', cpp_modern: 'c' } })
    holen.mockResolvedValue(antwort(p))
    expect(await fetchBundle(TEST_TOKEN)).toEqual(p)
  })
  it('fragt mit ETag nach und lädt bei 304 nichts neu', async () => {
    await fetchBundle(TEST_TOKEN)
    holen.mockResolvedValue(antwort('', 304))
    expect(await fetchBundle(TEST_TOKEN)).toEqual(paket())
    expect(holen.mock.calls[1][1].headers['If-None-Match']).toBe('"e1"')
  })
  it('ersetzt das alte Paket durch ein neues', async () => {
    await fetchBundle(TEST_TOKEN)
    holen.mockResolvedValue(antwort(paket('f2')))
    await fetchBundle(TEST_TOKEN)
    expect((await loadCached())!.version).toBe('f2')
  })
  it('unlesbar Abgelegtes wird ohne ETag neu geholt', async () => {
    const inhalt = stubAblage()
    await fetchBundle(TEST_TOKEN)
    inhalt.set([...inhalt.keys()][0], { roh: '{', etag: '"e1"' })
    expect(await loadCached()).toBeNull()
    await fetchBundle(TEST_TOKEN)
    expect(holen.mock.calls[1][1].headers['If-None-Match']).toBeUndefined()
    expect(await loadCached()).toEqual(paket())
  })
  it('voller Speicher: Paket trotzdem nutzbar, aber gemeldet', async () => {
    stubAblage({ voll: true })
    const gemeldet = vi.fn()
    expect(await fetchBundle(TEST_TOKEN, gemeldet)).toEqual(paket())
    expect(gemeldet).toHaveBeenCalledOnce()
  })
})

describe('Fehler lassen Abgelegtes unberührt', () => {
  const faelle: [string, () => Response | Promise<Response>, string][] = [
    ['401', () => antwort('', 401), 'token'],
    ['403', () => antwort('', 403), 'zugriff'],
    ['404', () => antwort('', 404), 'zugriff'],
    ['403 am Abruflimit', () => antwort('', 403, { 'x-ratelimit-remaining': '0' }), 'limit'],
    ['429', () => antwort('', 429), 'limit'],
    ['500', () => antwort('', 500), 'server'],
    ['kein Netz', () => Promise.reject(new TypeError('Failed to fetch')), 'offline'],
    ['Zeitüberschreitung', () => Promise.reject(new DOMException('zu lang', 'TimeoutError')), 'zeit'],
    ['abgeschnittenes Paket', () => antwort('{"schema": 1,'), 'format'],
    ['falsche schema-Version', () => antwort({ ...paket('f2'), schema: 2 }), 'version'],
    ['fehlendes Feld', () => antwort({ ...paket('f2'), cards: [{ id: 'c' }] }), 'format'],
    ['Designfall ohne Rubrik', () => antwort({ ...paket('f2'), cases: [{ id: 'f' }] }), 'format'],
    ['Vorlage fehlt', () => antwort({ ...paket('f2'), prompts: { ...paket().prompts, vorlagen: {} } }), 'format'],
    ['falscher Typ', () => antwort({ ...paket('f2'), concepts: [{ id: 'c', label: 3 }] }), 'format'],
  ]
  it.each(faelle)('%s', async (_, liefere, erwartet) => {
    await fetchBundle(TEST_TOKEN)
    holen.mockImplementation(async () => liefere())
    expect(await art(fetchBundle(TEST_TOKEN))).toBe(erwartet)
    expect(await loadCached()).toEqual(paket())
  })
  it('jede Ursache hat einen eigenen Satz, keiner nennt das Token', async () => {
    const saetze = new Set<string>()
    for (const [, liefere] of faelle) {
      holen.mockImplementation(async () => liefere())
      await fetchBundle(TEST_TOKEN).catch((e: Error) => { saetze.add(e.message) })
    }
    expect(saetze.size).toBe(new Set(faelle.map(f => f[2])).size)
    expect([...saetze].join()).not.toContain(TEST_TOKEN)
  })
})

describe('Token', () => {
  it('speichert ohne Leerraum unter cpp_ und lässt sich entfernen', () => {
    expect(getToken()).toBeNull()
    setToken(` ${TEST_TOKEN}\n`)
    expect(getToken()).toBe(TEST_TOKEN)
    expect(Object.keys(localStorage).every(k => k.startsWith('cpp_'))).toBe(true)
    clearToken()
    expect(getToken()).toBeNull()
  })
  it('erkennt falsch Eingefügtes vor dem Abruf', () => {
    expect(tokenProblem(` ${TEST_TOKEN} `)).toBeNull()
    for (const t of ['', 'https://github.com/x', 'ghp_KUENSTLICH', 'github_pat_ä', 'github_pat_']) expect(tokenProblem(t)).toBeTruthy()
  })
})
