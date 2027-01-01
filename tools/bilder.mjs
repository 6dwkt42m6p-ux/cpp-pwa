// `npm run bilder`: baut wie in Actions (Basispfad /cpp-pwa/), fotografiert headless nach bilder/ und prüft dabei
// Basispfad, Symbole, Konsolenfehler, Einrichtung samt erneutem Start und dass die Seite nie waagerecht scrollt.
// Exitcode 1 bei Befund. Mit echtem Inhaltspaket: CPP_PAKET=/pfad/content.json npm run bilder
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BROWSER } from './browser.mjs'
import { stellePaketBereit, TOKEN } from './paket.mjs'

process.env.GITHUB_ACTIONS = 'true' // vor dem Import der Vite-Konfiguration
const { build, preview, createServer } = await import('vite')

const GROESSEN = [[390, 844], [1440, 900]]
const THEMEN = ['dunkel', 'hell']
const APP = ['heute', 'lernen', 'interview', 'fortschritt', 'profil']

const aus = mkdtempSync(join(tmpdir(), 'cpp-pwa-bilder-'))
rmSync('bilder', { recursive: true, force: true })
mkdirSync('bilder')
await build({ logLevel: 'warn', build: { outDir: aus, emptyOutDir: true } })
const gebaut = await preview({ logLevel: 'warn', build: { outDir: aus }, preview: { port: 4317 } })
const dev = await createServer({ logLevel: 'warn', server: { port: 5317 } })
await dev.listen()

const appUrl = gebaut.resolvedUrls.local[0]
const musterUrl = `${dev.resolvedUrls.local[0]}muster.html`
const befunde = []

async function pruefe(seite, wo) {
  const mass = await seite.evaluate(() => {
    const rolle = document.querySelector('.ct-rolle')
    return {
      seite: document.documentElement.scrollWidth - window.innerWidth,
      rolle: rolle.scrollWidth - rolle.clientWidth,
      lang: [...document.querySelectorAll('.ct-code pre')].map(p => p.scrollWidth > p.clientWidth),
    }
  })
  if (mass.seite > 0 || mass.rolle > 0) befunde.push(`${wo}: Seite scrollt waagerecht (${mass.seite}/${mass.rolle} px)`)
  return mass
}

try {
  if (!appUrl.endsWith('/cpp-pwa/')) befunde.push(`Basispfad falsch: ${appUrl}`)
  for (const [name, starte] of Object.entries(BROWSER)) {
    const browser = await starte()
    try {
      for (const [breite, hoehe] of GROESSEN) for (const thema of THEMEN) {
        const kontext = await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: 1, locale: 'de-DE', serviceWorkers: 'block' })
        const abrufe = []
        await stellePaketBereit(kontext, abrufe)
        await kontext.addInitScript(t => localStorage.setItem('cpp_darstellung', t), thema)
        const seite = await kontext.newPage()
        const variante = `${name}-${breite}-${thema}`
        seite.on('console', m => { if (m.type() === 'error' && !m.text().includes('401')) befunde.push(`${variante}: ${m.text()}`) })
        seite.on('pageerror', e => befunde.push(`${variante}: ${e.message}`))

        await seite.goto(appUrl)
        const feld = seite.getByLabel('Token')
        const absenden = seite.getByRole('button', { name: 'Prüfen und laden' })
        await feld.waitFor()
        await pruefe(seite, `${variante} einrichtung`)
        await seite.screenshot({ path: `bilder/${variante}-einrichtung.png` })
        await feld.fill('github_pat_ABGELAUFEN')
        await absenden.click()
        await seite.getByRole('alert').waitFor()
        await seite.screenshot({ path: `bilder/${variante}-einrichtung-fehler.png` })
        await feld.fill(TOKEN)
        await absenden.click()
        await feld.waitFor({ state: 'detached' })
        await seite.reload() // zweiter Start: Paket aus der Ablage, Nachfrage mit ETag
        await seite.locator('h1').waitFor()
        await seite.waitForTimeout(300)
        const folge = abrufe.map(a => `${a.status}${a.etag ? ' mit ETag' : ''}`).join()
        if (folge !== '401,200,200 mit ETag') befunde.push(`${variante}: Abrufe unerwartet: ${folge}`)
        if (abrufe.some(a => a.url.includes('github_pat'))) befunde.push(`${variante}: Token steht in der Adresse`)

        for (const bereich of APP) {
          await seite.goto(`${appUrl}#/${bereich}`)
          await seite.locator('h1').waitFor()
          await pruefe(seite, `${variante} ${bereich}`)
          await seite.screenshot({ path: `bilder/${variante}-${bereich}.png` })
        }
        await seite.locator('.ct-rolle').evaluate(r => { r.scrollTop = r.scrollHeight })
        await seite.screenshot({ path: `bilder/${variante}-profil-ende.png` })

        const symbole = await seite.evaluate(async () => {
          const manifest = document.querySelector('link[rel="manifest"]').href
          const wege = [...document.querySelectorAll('link[rel="apple-touch-icon"], link[rel="icon"]')].map(l => l.href)
          const inhalt = await (await fetch(manifest)).json()
          wege.push(...inhalt.icons.map(i => new URL(i.src, manifest).href))
          return Promise.all(wege.map(async w => [w, (await fetch(w)).headers.get('content-type') ?? '']))
        })
        for (const [weg, art] of symbole) {
          if (!weg.includes('/cpp-pwa/') || !art.startsWith('image/')) befunde.push(`${variante}: Symbol fehlt: ${weg} (${art})`)
        }

        await seite.goto(musterUrl)
        await seite.locator('.ct-code').first().waitFor()
        const mass = await pruefe(seite, `${variante} muster`)
        if (!mass.lang[0]) befunde.push(`${variante}: lange Codezeile scrollt nicht im Codefeld`)
        await seite.screenshot({ path: `bilder/${variante}-muster.png` })
        await seite.locator('.ct-rolle').evaluate(r => { r.scrollTop = r.scrollHeight })
        await seite.screenshot({ path: `bilder/${variante}-muster-ende.png` })
        await seite.goto(`${musterUrl}?feld`)
        await seite.getByRole('button', { name: 'Schließen' }).waitFor()
        await seite.waitForTimeout(300) // Einblenden des Blatts
        await seite.screenshot({ path: `bilder/${variante}-muster-feld.png` })
        if (breite >= 900) {
          const neben = await seite.locator('.ct-feld').boundingBox()
          if (!neben || neben.x < breite / 2 || neben.y >= hoehe) befunde.push(`${variante}: Detailfeld steht nicht rechts daneben`)
        }
        await kontext.close()
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  await gebaut.close()
  await dev.close()
  rmSync(aus, { recursive: true, force: true })
}

if (befunde.length) {
  console.error(befunde.join('\n'))
  process.exit(1)
}
console.log('Bilder in bilder/, keine Befunde.')
