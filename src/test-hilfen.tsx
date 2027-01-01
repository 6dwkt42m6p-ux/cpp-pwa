// Inhalt: Rendern in jsdom für Komponententests; kontrolliertes matchMedia.

import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let offen: { wurzel: Root; el: HTMLElement }[] = []

export async function zeige(knoten: ReactNode): Promise<HTMLElement> {
  const el = document.body.appendChild(document.createElement('div'))
  const wurzel = createRoot(el)
  offen.push({ wurzel, el })
  await act(async () => wurzel.render(knoten))
  return el
}

export function raeumeAuf() {
  for (const { wurzel, el } of offen) { act(() => wurzel.unmount()); el.remove() }
  offen = []
  vi.unstubAllGlobals()
  localStorage.clear()
  delete document.documentElement.dataset.ctTheme
  window.history.replaceState(null, '', '/')
}

export function stubMedia(treffer: (query: string) => boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: treffer(query), addEventListener() {}, removeEventListener() {},
  }))
}

export const klick = (el: Element) => act(async () => { (el as HTMLElement).click() })
