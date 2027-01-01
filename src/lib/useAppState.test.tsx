import { act } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { zeige, raeumeAuf } from '../test-hilfen'
import { paket, stubAblage, antwort, TEST_TOKEN } from './testdaten'
import { completeLesson } from './progress'
import { PROGRESS_KEY } from './progressStore'
import { getToken } from './contentStore'
import { useAppState, type AppState } from './useAppState'

let app: AppState
function Probe({ melde }: { melde: (a: AppState) => void }) { melde(useAppState()); return null }
const starte = () => zeige(<Probe melde={a => { app = a }} />)
const fertig = (id: string) => (p: AppState['progress']) => completeLesson(p, id, new Date('2026-03-01T10:00:00Z'))

afterEach(() => { raeumeAuf(); vi.restoreAllMocks() })

describe('useAppState', () => {
  it('update speichert und zeigt sofort; update bleibt dieselbe Funktion', async () => {
    await starte()
    const { update } = app
    await act(async () => update(fertig('l_a1')))
    expect(app.progress.lessons.l_a1.completed).toBe(true)
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!)).toEqual(app.progress)
    expect(app.update).toBe(update)
  })
  it('übernimmt den Stand eines anderen Fensters', async () => {
    await starte()
    await act(async () => app.update(fertig('l_a1')))
    const fremd = JSON.stringify(fertig('l_fremd')(app.progress))
    await act(async () => {
      localStorage.setItem(PROGRESS_KEY, fremd)
      window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    })
    expect(Object.keys(app.progress.lessons)).toEqual(['l_a1', 'l_fremd'])
  })
  it('meldet vollen Speicher, der Stand bleibt sichtbar', async () => {
    await starte()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError') })
    await act(async () => app.update(fertig('l_a1')))
    expect(app.status.problem).toBe('voll')
    expect(app.progress.lessons.l_a1.completed).toBe(true)
  })
  it('lässt sich das Token nicht speichern, gilt die Einrichtung nicht als fertig', async () => {
    stubAblage()
    vi.stubGlobal('fetch', async () => antwort(paket()))
    await starte()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError') })
    let satz: string | null = null
    await act(async () => { satz = await app.tokenEingeben(TEST_TOKEN) })
    expect(satz).toContain('Speicher')
    expect(app.bundle).toBeNull()
    expect(getToken()).toBeNull()
  })
  it('bittet um dauerhaften Speicher', async () => {
    const persist = vi.fn(async () => true)
    vi.stubGlobal('navigator', { ...navigator, storage: { persist } })
    await starte()
    expect(persist).toHaveBeenCalled()
    expect(app.status.dauerhaft).toBe(true)
  })
})
