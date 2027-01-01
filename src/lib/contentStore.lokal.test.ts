import { describe, it, expect, vi, afterEach } from 'vitest'
import { fetchBundle, pruefeToken } from './contentStore'
import { antwort, paket, stubAblage } from './testdaten'

vi.mock('./lokal', () => ({ lokal: { kopf: () => ({ 'X-Cpp-Key': 'k' }) } }))

afterEach(() => { vi.unstubAllGlobals() })

describe('Inhalte im Mac-Betrieb', () => {
  it('kommen ohne Token vom lokalen Server, mit ETag und 304 aus der Ablage', async () => {
    stubAblage()
    const abruf = vi.fn(async () => antwort(paket(), 200, { etag: '"a"' }))
    vi.stubGlobal('fetch', abruf)
    await expect(fetchBundle('')).resolves.toMatchObject({ version: 'f1' })
    const [adresse, o] = abruf.mock.calls[0] as unknown as [string, RequestInit]
    expect(adresse).toBe('/api/content')
    expect(o.headers).toEqual({ 'X-Cpp-Key': 'k' })
    abruf.mockImplementation(async () => antwort(null, 304))
    await expect(fetchBundle('')).resolves.toMatchObject({ version: 'f1' })
    expect((abruf.mock.calls[1] as unknown as [string, RequestInit])[1].headers).toMatchObject({ 'If-None-Match': '"a"' })
  })
  it('nennt bei Fehlern den lokalen Server statt GitHub', async () => {
    stubAblage()
    for (const antworte of [async () => antwort({}, 403), async () => { throw new TypeError('x') }]) {
      vi.stubGlobal('fetch', vi.fn(antworte))
      await expect(fetchBundle('')).rejects.toMatchObject({ art: 'lokal', message: expect.stringContaining('lokale Server') })
    }
  })
  it('prüft das Token für den Abgleich trotzdem an GitHub, ohne den Schlüssel des Mac mitzuschicken', async () => {
    const abruf = vi.fn(async () => antwort(null, 200))
    vi.stubGlobal('fetch', abruf)
    await expect(pruefeToken('t')).resolves.toBeUndefined()
    const [adresse, o] = abruf.mock.calls[0] as unknown as [string, RequestInit]
    expect(adresse).toMatch(/^https:\/\/api\.github\.com\//)
    expect(o.headers).toEqual({ Authorization: 'Bearer t' })
    abruf.mockImplementation(async () => antwort('{}', 401))
    await expect(pruefeToken('t')).rejects.toMatchObject({ art: 'token' })
  })
})
