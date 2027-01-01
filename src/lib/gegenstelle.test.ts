import { describe, it, expect, afterEach, vi } from 'vitest'
import { ausBase64, githubGegenstelle, macGegenstelle, zuBase64 } from './gegenstelle'
import { antwort, stubGithub, TEST_TOKEN } from './testdaten'

afterEach(() => vi.unstubAllGlobals())
const github = () => githubGegenstelle(() => TEST_TOKEN)
const gibt = (r: () => Response) => { const f = vi.fn<(url: string, o: RequestInit) => Promise<Response>>(async () => r()); vi.stubGlobal('fetch', f); return f }
const art = (p: Promise<unknown>) => p.then(() => 'ok', (e: { art: string }) => e.art)

describe('Base64 über UTF-8', () => {
  it.each(['', 'äöüß „ä“', '漢字 🚀', '\uFEFFx'.slice(1)])('%j kommt gleich zurück', t => {
    expect(zuBase64(t)).toBe(Buffer.from(t).toString('base64'))
    expect(ausBase64(zuBase64(t))).toBe(t)
  })
  it('kaputtes UTF-8 wirft, statt Zeichen zu ersetzen', () => expect(() => ausBase64(btoa('\xff\xfe'))).toThrow())
  it('große Stände sprengen den Stapel nicht', () => expect(ausBase64(zuBase64('ä'.repeat(400_000)))).toHaveLength(400_000))
})

describe('GitHub', () => {
  it('anlegen, lesen, ersetzen; eine alte Marke gilt als geändert', async () => {
    const g = stubGithub(), ziel = github()
    expect(await ziel.lies()).toBeNull()
    const m1 = await ziel.schreibe('{"a":"ä"}', null)
    expect(await ziel.lies()).toEqual({ text: '{"a":"ä"}', marke: m1 })
    await ziel.schreibe('{"b":1}', m1)
    expect(await art(ziel.schreibe('{"c":1}', m1))).toBe('geaendert')
    expect(await art(ziel.schreibe('{"c":1}', null))).toBe('geaendert')
    expect(g.datei!.text).toBe('{"b":1}')
  })
  it('Token nur im Kopf, am HTTP-Cache vorbei', async () => {
    const f = gibt(() => antwort('{}', 404))
    await github().lies()
    const [url, o] = f.mock.calls[0]
    expect(url).not.toContain(TEST_TOKEN)
    expect(o).toMatchObject({ cache: 'no-store', headers: { Authorization: `Bearer ${TEST_TOKEN}` } })
  })
  it('ohne Token kein Abruf', async () => {
    const f = gibt(() => antwort(''))
    expect(await art(githubGegenstelle(() => null).lies())).toBe('ohneToken')
    expect(f).not.toHaveBeenCalled()
  })
  it.each([
    [401, {}, '', 'token', 'token'], [403, {}, '', 'zugriff', 'nurLesen'], [404, {}, '', 'ok', 'zugriff'],
    [403, { 'x-ratelimit-remaining': '0' }, '', 'limit', 'limit'], [403, {}, 'You have exceeded a secondary rate limit', 'limit', 'limit'],
    [429, {}, '', 'limit', 'limit'], [409, {}, '', 'server', 'geaendert'], [422, {}, '"sha" wasn\'t supplied', 'server', 'geaendert'],
    [422, {}, 'anderes', 'server', 'server'], [500, {}, '', 'server', 'server'],
  ])('%s %j %s: lesen %s, schreiben %s', async (status, kopf, text, lesen, schreiben) => {
    gibt(() => antwort(text, status, kopf as Record<string, string>))
    expect(await art(github().lies())).toBe(lesen)
    expect(await art(github().schreibe('{}', 's'))).toBe(schreiben)
  })
  it('Retry-After bestimmt die Wartezeit', async () => {
    gibt(() => antwort('', 429, { 'retry-after': '120' }))
    await expect(github().lies()).rejects.toMatchObject({ wartenMs: 120_000 })
  })
  it('Inhalt nicht mitgeliefert (über 1 MB) gilt nie als leerer Stand', async () => {
    gibt(() => antwort({ content: '', encoding: 'none', sha: 's' }))
    expect(await art(github().lies())).toBe('format')
  })
  it('Netz weg und Zeitgrenze', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('x') })
    expect(await art(github().lies())).toBe('offline')
    vi.stubGlobal('fetch', async () => { throw new DOMException('x', 'TimeoutError') })
    expect(await art(github().lies())).toBe('zeit')
  })
})

describe('Datei am Mac', () => {
  const mac = () => macGegenstelle('geheim')
  it('schickt Schlüssel und Marke und liefert den neuen ETag', async () => {
    const f = gibt(() => antwort('{"v":1}', 200, { etag: '"e1"' }))
    expect(await mac().lies()).toEqual({ text: '{"v":1}', marke: '"e1"' })
    await mac().schreibe('{}', '"e1"')
    await mac().schreibe('{}', null)
    expect(f.mock.calls.map(([url, o]) => [url, o.method, o.headers])).toEqual([
      ['/api/progress', undefined, { 'X-Cpp-Key': 'geheim' }],
      ['/api/progress', 'PUT', { 'X-Cpp-Key': 'geheim', 'Content-Type': 'application/json', 'If-Match': '"e1"' }],
      ['/api/progress', 'PUT', { 'X-Cpp-Key': 'geheim', 'Content-Type': 'application/json', 'If-None-Match': '*' }],
    ])
  })
  it.each([[404, 'ok'], [403, 'zugriff'], [412, 'geaendert'], [428, 'server'], [500, 'format'], [200, 'server']])(
    '%s beim Lesen: %s (200 ohne ETag lässt sich nicht sicher überschreiben)', async (status, erwartet) => {
      gibt(() => antwort('{}', status))
      expect(await art(mac().lies())).toBe(erwartet)
    })
  it('nennt in der Meldung nie GitHub', async () => {
    gibt(() => antwort('', 403))
    await expect(mac().lies()).rejects.toThrow(/auf dem Mac/)
  })
})
