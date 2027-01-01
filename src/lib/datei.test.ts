import { describe, it, expect, afterEach, vi } from 'vitest'
import { gibDateiHeraus } from './datei'

const geraet = (grob: boolean, teilen?: () => Promise<void>) => {
  vi.stubGlobal('matchMedia', () => ({ matches: grob }))
  vi.stubGlobal('navigator', teilen ? { canShare: () => true, share: teilen } : {})
  const klick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
  return klick
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('gibDateiHeraus', () => {
  it('am Telefon über das Teilen-Menü', async () => {
    const teilen = vi.fn(async () => {})
    const klick = geraet(true, teilen)
    expect(await gibDateiHeraus('a.json', '{}')).toBe(true)
    expect(teilen).toHaveBeenCalledOnce()
    expect(klick).not.toHaveBeenCalled()
  })
  it('Abbrechen löst keinen Download aus', async () => {
    const klick = geraet(true, async () => { throw new DOMException('', 'AbortError') })
    expect(await gibDateiHeraus('a.json', '{}')).toBe(false)
    expect(klick).not.toHaveBeenCalled()
  })
  it('sonst als Download', async () => {
    for (const klick of [geraet(false, async () => {}), geraet(true), geraet(true, async () => { throw new DOMException('', 'NotAllowedError') })]) {
      klick.mockClear()
      expect(await gibDateiHeraus('a.json', '{}')).toBe(true)
      expect(klick).toHaveBeenCalledOnce()
    }
  })
})
