// `npm run offline`: richtet die gebaute App ein, schaltet den Server ab, schließt den Browser und startet sie neu.
// Exitcode 1, wenn Inhalte oder Lernstand dann fehlen. Ein Browser, dessen Cache Storage nichts behält (headless WebKit
// von Playwright), gilt ausdrücklich als ungeprüft: dort den Start ohne Netz am iPhone ansehen. Mit echtem Inhaltspaket: CPP_PAKET=/pfad/content.json npm run offline
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DAUERHAFT } from './browser.mjs'
import { stellePaketBereit, TOKEN } from './paket.mjs'

process.env.GITHUB_ACTIONS = 'true' // vor dem Import der Vite-Konfiguration
const { build, preview } = await import('vite')

const ordner = mkdtempSync(join(tmpdir(), 'cpp-pwa-offline-'))
const aus = join(ordner, 'dist')
const optionen = { viewport: { width: 390, height: 844 }, locale: 'de-DE' }
const befunde = []
const geklappt = []
const ungeprueft = []
await build({ logLevel: 'warn', build: { outDir: aus, emptyOutDir: true } })

async function pruefe(name, starte) {
  const server = await preview({ logLevel: 'warn', build: { outDir: aus }, preview: { port: 4400 } })
  const url = server.resolvedUrls.local[0]
  let laeuft = true
  let kontext = await starte(join(ordner, name), optionen)
  try {
    await stellePaketBereit(kontext)
    let seite = await kontext.newPage()
    await seite.goto(url)
    // Vor dem ersten Abruf: mit aktivem Service Worker umgeht WebKit die Attrappe und fragte das echte GitHub.
    const behaelt = await seite.evaluate(async () => {
      const c = await caches.open('probe')
      await c.put('probe', new Response('x'))
      return (await c.keys()).length > 0
    })
    if (!behaelt) { ungeprueft.push(name); return }
    await seite.getByLabel('Token').fill(TOKEN)
    await seite.getByRole('button', { name: 'Prüfen und laden' }).click()
    await seite.getByRole('button', { name: 'Zur Lektion' }).click()
    await seite.getByRole('button', { name: 'Abschließen & weiter' }).click()
    await seite.evaluate(() => navigator.serviceWorker.ready.then(() => {}))
    const vorher = await seite.evaluate(() => localStorage.getItem('cpp_progress'))
    await kontext.close()
    await server.close()
    laeuft = false
    if (await fetch(url).then(() => true, () => false)) throw new Error('Server läuft noch, Prüfung wertlos')

    kontext = await starte(join(ordner, name), optionen)
    await kontext.route('https://api.github.com/**', r => r.abort())
    seite = await kontext.newPage()
    await seite.goto(url)
    await seite.getByRole('button', { name: 'Zur Lektion' }).waitFor({ timeout: 15_000 })
    const fertig = s => Object.entries(JSON.parse(s).lessons).filter(([, l]) => l.completed).map(([id]) => id).join()
    const nachher = await seite.evaluate(() => localStorage.getItem('cpp_progress'))
    if (!fertig(vorher) || fertig(vorher) !== fertig(nachher)) befunde.push(`${name}: Lernstand nach Neustart anders`)
    await seite.goto(`${url}#/lernen`)
    await seite.locator('.ct-kapitel').first().waitFor()
    geklappt.push(name)
  } catch (e) {
    befunde.push(`${name}: ${e.message}`)
  } finally {
    await kontext.close()
    if (laeuft) await server.close()
  }
}

try {
  await Promise.all(Object.entries(DAUERHAFT).map(([name, starte]) => pruefe(name, starte)))
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
if (befunde.length) {
  console.error(befunde.join('\n'))
  process.exit(1)
}
if (geklappt.length) console.log(`Start ohne Netz klappt, Lernstand bleibt: ${geklappt.join(', ')}`)
if (ungeprueft.length) console.log(`UNGEPRÜFT, Testbrowser behält keinen Cache: ${ungeprueft.join(', ')}`)
if (!geklappt.length) process.exit(1)
