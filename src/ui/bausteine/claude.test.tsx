import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { klick, raeumeAuf, zeige } from '../../test-hilfen'
import { paket } from '../../lib/testdaten'
import type { Prompts } from '../../lib/types'
import ClaudeFragen from './ClaudeFragen'

const druecke = (name: string) => klick([...document.querySelectorAll('button')].find(b => b.textContent === name)!)
afterEach(() => { raeumeAuf(); vi.unstubAllGlobals(); localStorage.clear() })
const ablage = (writeText: (t: string) => Promise<void>) => vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })

const zeigeFrage = (prompts: Prompts | null = paket().prompts!) =>
  zeige(<ClaudeFragen prompts={prompts ?? undefined} hinweis="Hinweis" baue={(_, h, f) => `${h}|${f}`} />)

async function tippe(text: string) {
  const feld = document.querySelector('textarea')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(feld, text)
    feld.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('Claude fragen', () => {
  it('erscheint nicht, wenn das Paket keine Vorlagen hat', async () => {
    await zeigeFrage(null)
    expect(document.querySelector('button')).toBeNull()
  })
  it('kopiert den Prompt mit Hintergrund und Frage', async () => {
    const kopiert = vi.fn(async () => {})
    ablage(kopiert)
    await zeigeFrage()
    await druecke('Claude fragen')
    await tippe('Warum?')
    await druecke('Prompt kopieren')
    expect(kopiert).toHaveBeenCalledWith('Hintergrund 1|Warum?')
    expect(document.querySelector('[role=status]')!.textContent).toContain('Kopiert')
  })
  it('zeigt den Text, wenn das Kopieren scheitert', async () => {
    ablage(async () => { throw new Error('gesperrt') })
    await zeigeFrage()
    await druecke('Claude fragen')
    await druecke('Prompt kopieren')
    expect(document.querySelector('pre')!.textContent).toBe('Hintergrund 1|')
    expect(document.querySelector('[role=status]')!.textContent).toContain('von Hand')
  })
})
