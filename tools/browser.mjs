// Headless-Browser aus dem vorhandenen Playwright-Cache; es wird nichts nachgeladen.
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium, webkit } from 'playwright-core'

/** Fehlt die zur Playwright-Version passende Chromium-Revision, die neueste vorhandene Headless-Shell nehmen. */
function chromiumPfad() {
  if (existsSync(chromium.executablePath())) return undefined
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), 'Library/Caches/ms-playwright')
  const ordner = readdirSync(cache).filter(n => n.startsWith('chromium_headless_shell-')).sort().at(-1)
  if (!ordner) return undefined
  const basis = join(cache, ordner)
  return readdirSync(basis)
    .flatMap(u => ['chrome-headless-shell', 'headless_shell'].map(n => join(basis, u, n)))
    .find(existsSync)
}

export const BROWSER = {
  webkit: () => webkit.launch({ headless: true }),
  chromium: () => chromium.launch({ headless: true, executablePath: chromiumPfad() }),
}

/** Wie BROWSER, aber mit Profilordner: Gespeichertes überlebt das Schließen wie bei der installierten App. */
export const DAUERHAFT = {
  webkit: (ordner, o) => webkit.launchPersistentContext(ordner, { headless: true, ...o }),
  chromium: (ordner, o) => chromium.launchPersistentContext(ordner, { headless: true, executablePath: chromiumPfad(), ...o }),
}
