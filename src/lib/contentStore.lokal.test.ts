import { describe, it, expect, vi, afterEach } from 'vitest'
import { fetchBundle } from './contentStore'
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
})
