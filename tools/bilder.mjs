// `npm run bilder`: baut wie in Actions (Basispfad /cpp-pwa/), fotografiert headless nach bilder/ und prüft dabei
// Basispfad, Symbole, Konsolenfehler, Einrichtung samt erneutem Start und dass die Seite nie waagerecht scrollt.
// Dazu der Mac-Betrieb (bilder_mac.mjs) und der Beleg, dass der Editor nicht ins Offline-Paket kommt.
// Exitcode 1 bei Befund. Mit echtem Inhaltspaket: CPP_PAKET=/pfad/content.json npm run bilder
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fotografiereMac } from './bilder_mac.mjs'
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
const ausMac = mkdtempSync(join(tmpdir(), 'cpp-pwa-mac-'))
await build({ logLevel: 'warn', base: '/', build: { outDir: ausMac, emptyOutDir: true } })
const gebaut = await preview({ logLevel: 'warn', build: { outDir: aus }, preview: { port: 4317 } })
const dev = await createServer({ logLevel: 'warn', server: { port: 5317 } })
await dev.listen()

const appUrl = gebaut.resolvedUrls.local[0]
const musterUrl = `${dev.resolvedUrls.local[0]}muster.html`
const befunde = []
if (/mac-[\w-]+\.(js|css)/.test(readFileSync(join(aus, 'sw.js'), 'utf8'))) befunde.push('Editor-Teile stehen im Offline-Paket')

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
  // Der Mac-Teil kennt nur die Kennungen des künstlichen Pakets.
  const mac = process.env.CPP_PAKET ? console.log('Mac-Betrieb ausgelassen: nur mit künstlichem Paket.')
    : fotografiereMac({ web: ausMac, befunde }).catch(e => { befunde.push(`mac: ${e.message}`) })
  await Promise.all(Object.entries(BROWSER).map(async ([name, starte]) => { // beide Engines zugleich
    const browser = await starte()
    try {
      for (const [breite, hoehe] of GROESSEN) for (const thema of THEMEN) {
        const kontext = await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: 1, locale: 'de-DE', serviceWorkers: 'block' })
        const abrufe = []
        const fern = {}
        await stellePaketBereit(kontext, abrufe, fern)
        kontext.on('request', r => { if (/\/assets\/mac-/.test(r.url())) befunde.push(`${name}-${breite}: iPhone-Betrieb lädt den Editor`) })
        await kontext.addInitScript(t => localStorage.setItem('cpp_darstellung', t), thema)
        const seite = await kontext.newPage()
        const variante = `${name}-${breite}-${thema}`
        seite.on('console', m => { if (m.type() === 'error' && !/401|403|404/.test(m.text())) befunde.push(`${variante}: ${m.text()}`) })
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
        await seite.waitForLoadState('networkidle')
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

        // Lernen: Übersicht, Lektion mit allen Abschnitten, Übung, Kapitelabschluss
        const paketPfad = process.env.CPP_PAKET
        const inhalt = paketPfad ? JSON.parse(readFileSync(paketPfad, 'utf8')) : null
        const kapitel = inhalt?.curriculum.find(c => c.lessons.some(l => l.c_vs_cpp && l.python?.code && l.example_output))
        const lektion = kapitel?.lessons.find(l => l.c_vs_cpp && l.python?.code && l.example_output).id ?? 'l_11'
        const uebung = inhalt?.exercises.find(e => e.python && e.hints.length > 1)?.id ?? 'u_1'
        const drueck = name => seite.getByRole('button', { name }).first().click()
        const foto = async (name) => {
          await pruefe(seite, `${variante} lernen-${name}`)
          await seite.screenshot({ path: `bilder/${variante}-lernen-${name}.png` })
          await seite.locator('.ct-rolle').evaluate(r => { r.scrollTop = r.scrollHeight })
          await seite.screenshot({ path: `bilder/${variante}-lernen-${name}-ende.png` })
          const [fuss, leiste] = [await seite.locator('.ct-lernen-fuss').all(), await seite.locator('.ct-leiste').all()]
          if (fuss.length && leiste.length) {
            const [f, l] = [await fuss[0].boundingBox(), await leiste[0].boundingBox()]
            if (f.y + f.height > l.y) befunde.push(`${variante} lernen-${name}: Fußleiste liegt unter dem Menü`)
          }
          await seite.locator('.ct-rolle').evaluate(r => { r.scrollTop = 0 })
        }
        const zeigeSchritt = async (detail) => {
          await seite.goto(`${appUrl}#/lernen${detail ? `/${detail}` : ''}`)
          await seite.locator(detail ? '.ct-lernen-schritt' : '.ct-kapitel').first().waitFor()
        }
        await zeigeSchritt('')
        await foto('uebersicht')
        await zeigeSchritt(`lesson:${lektion}`)
        await foto('lektion')
        await drueck('Vergleich')
        await foto('vergleich')
        await drueck('Beispiel')
        await foto('beispiel-verdeckt')
        await drueck('Ausgabe aufdecken')
        await foto('beispiel-offen')
        await zeigeSchritt(`exercise:${uebung}`)
        await foto('uebung')
        await drueck(/Tipp anzeigen/)
        await drueck('Lösung anzeigen')
        await drueck('Lösung zeigen')
        await foto('uebung-loesung')
        await drueck('Für den Mac vormerken & weiter')
        await zeigeSchritt(`exercise:${uebung}`)
        await foto('uebung-vorgemerkt')
        await zeigeSchritt(`summary:${kapitel?.id ?? 'k_1'}`)
        await foto('abschluss')
        await zeigeSchritt('')
        await foto('uebersicht-nachher')

        // Interview: Übersicht, Fragen, Simulation, Designfall, Zeitlimit vor dem Start, laufend und abgelaufen
        const profilId = inhalt?.profiles[0].id ?? 'p_1'
        const fall = inhalt?.cases.find(c => c.profiles.includes(profilId))?.id ?? 'f_1'
        const mitZeit = inhalt?.exercises.find(e => e.time_limit_min)?.id ?? 'z_2'
        const ansicht = async (detail) => {
          await seite.goto(`${appUrl}#/interview${detail ? `/${detail}` : ''}`)
          await seite.locator(detail ? '.ct-interview' : '.ct-interview-karten').waitFor()
        }
        const interviewFoto = async (name, ende) => {
          await seite.locator('.ct-rolle').evaluate((r, u) => { r.scrollTop = u ? r.scrollHeight : 0 }, ende)
          await pruefe(seite, `${variante} interview-${name}`)
          await seite.screenshot({ path: `bilder/${variante}-interview-${name}.png` })
        }
        await ansicht('')
        await interviewFoto('uebersicht')
        const alle = seite.getByRole('switch', { name: 'Alle zeigen' })
        if (await alle.count()) { await alle.check(); await seite.waitForTimeout(300) } // Schalter gleitet
        await interviewFoto('uebersicht-ende', true)
        await ansicht('frage')
        await interviewFoto('frage')
        await seite.getByRole('button', { name: 'Code prüfen' }).click()
        await seite.getByLabel('Dein Code').fill('int x = 1;')
        await drueck('Ansehen')
        await interviewFoto('frage-code')
        await ansicht('simulation')
        await interviewFoto('simulation')
        await ansicht(`fall:${fall}`)
        await seite.getByLabel('Dein Entwurf').fill('Künstlicher Entwurf')
        await interviewFoto('fall')
        await drueck('Leitfragen und Rubrik')
        await drueck('Musterantwort')
        await drueck('Claude fragen')
        await interviewFoto('fall-offen', true)
        await ansicht(`zeit:${mitZeit}`)
        await interviewFoto('zeit-start')
        await seite.getByRole('button', { name: 'Start', exact: true }).click()
        await interviewFoto('zeit-laeuft')
        await interviewFoto('zeit-laeuft-ende', true)
        const uhrOben = await seite.locator('.ct-uhr').boundingBox()
        if (uhrOben.y < 0 || uhrOben.y > hoehe / 2) befunde.push(`${variante}: Uhr bleibt beim Scrollen nicht stehen`)
        await seite.evaluate((id) => localStorage.setItem('cpp_zeitlimit', JSON.stringify({ [id]: Date.now() - 3_600_000 })), mitZeit)
        await ansicht('')
        await ansicht(`zeit:${mitZeit}`)
        await seite.getByText('Zeit abgelaufen.').waitFor()
        await interviewFoto('zeit-abgelaufen')
        await drueck('Neu beginnen')
        await interviewFoto('zeit-rueckfrage')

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

        // Erst abgleichen: sonst sendet die App beim Verlassen, und WebKit meldet den abgebrochenen Abruf als Fehler.
        await seite.goto(`${appUrl}#/profil`)
        await seite.getByRole('button', { name: 'Jetzt abgleichen' }).click()
        await seite.getByText('Alles abgeglichen.').waitFor()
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
        // „Heute“ und Profil in ihren Zuständen (T-040); steht am Ende, weil es den Lernstand verändert.
        const bild = async (ansicht, unten = false) => {
          await seite.locator('.ct-rolle').evaluate((r, u) => { r.scrollTop = u ? r.scrollHeight : 0 }, unten)
          await pruefe(seite, `${variante} ${ansicht}`)
          await seite.screenshot({ path: `bilder/${variante}-${ansicht}.png` })
        }
        const knopf = name => seite.getByRole('button', { name })
        await seite.goto(`${appUrl}#/heute`)
        await knopf('Zur Lektion').waitFor()
        await bild('heute-ende', true)
        await seite.evaluate(() => { // Lektion erledigt, Übung vorgemerkt: die Einheit schließt sich
          const p = JSON.parse(localStorage.getItem('cpp_progress'))
          const t = new Date().toISOString()
          p.lessons[p.openUnit.lesson_id] = { completed: true, last_accessed: t, updatedAt: t }
          if (p.openUnit.exercise_id) p.exercises[p.openUnit.exercise_id] = { passed: false, marked: true, updatedAt: t }
          localStorage.setItem('cpp_progress', JSON.stringify(p))
        })
        await seite.reload()
        await knopf('Nächste Einheit').waitFor()
        await bild('heute-fertig')
        await knopf('Nächste Einheit').click()
        await knopf('Antwort aufdecken').waitFor()
        await bild('heute-karte')
        await knopf('Antwort aufdecken').click()
        await knopf('Gewusst').first().waitFor()
        await knopf('Gewusst').first().scrollIntoViewIfNeeded()
        await seite.screenshot({ path: `bilder/${variante}-heute-aufgedeckt.png` })
        await seite.goto(`${appUrl}#/profil`)
        await knopf(/Einstufungstest starten/).click()
        await bild('profil-test')
        const fragen = await seite.locator('fieldset').all()
        // Eine bleibt offen, damit der Hinweis zu Unbeantwortetem im Bild ist; ganz leer würde nicht ausgewertet.
        for (const frage of fragen.length > 1 ? fragen.slice(1) : fragen) await frage.locator('input').first().check()
        await bild('profil-test-ende', true)
        await knopf('Auswerten').click()
        await seite.getByRole('heading', { name: 'Dein Startpunkt' }).waitFor()
        await seite.screenshot({ path: `bilder/${variante}-profil-startpunkt.png` })

        // Karte „Abgleich“: abgeglichen, Token nur lesend, Hinweis in „Heute“, beide Gegenstellen am Mac.
        const karte = async (ansicht) => {
          const k = seite.locator('.ct-karte', { has: seite.getByRole('heading', { name: 'Abgleich', exact: true }) })
          await k.evaluate(e => e.scrollIntoView({ block: 'center' }))
          await pruefe(seite, `${variante} ${ansicht}`)
          await seite.screenshot({ path: `bilder/${variante}-${ansicht}.png` })
        }
        await knopf('Jetzt abgleichen').click()
        await seite.getByText('Alles abgeglichen.').waitFor()
        await karte('abgleich')
        fern.nurLesen = true
        await seite.getByRole('slider').press('ArrowRight')
        await knopf('Jetzt abgleichen').click()
        await seite.getByText('Das Token darf nur lesen.').waitFor()
        await karte('abgleich-nur-lesen')
        await seite.goto(`${appUrl}#/heute`)
        await seite.getByText('wird gerade nicht abgeglichen').waitFor()
        await bild('abgleich-hinweis')
        fern.nurLesen = false
        await kontext.route('**/api/progress', r => r.request().method() === 'GET'
          ? r.fulfill({ status: 404, body: '{}' }) : r.fulfill({ status: 204, headers: { etag: '"m1"' } }))
        await kontext.route(appUrl, async r => {
          const antwort = await r.fetch()
          await r.fulfill({ response: antwort, body: (await antwort.text()).replace('</head>', '<meta name="cpp-lokal" content="KUENSTLICH"></head>') })
        })
        await seite.goto(`${appUrl}#/profil`)
        await seite.reload()
        await seite.getByText('Alles abgeglichen.').nth(1).waitFor()
        await karte('abgleich-mac')

        // Fortschritt (T-050): Ende der Seite und aufgeklapptes Nachschlagen.
        await kontext.unroute(appUrl)
        await seite.goto(`${appUrl}#/fortschritt`)
        await seite.reload()
        await knopf(/Kurzvergleich/).waitFor()
        await bild('fortschritt-ende', true)
        await knopf(/Kurzvergleich/).click()
        await knopf(/Spickzettel/).click()
        await knopf(/Spickzettel/).evaluate(e => e.scrollIntoView({ block: 'start' }))
        await pruefe(seite, `${variante} fortschritt-nachschlagen`)
        await seite.screenshot({ path: `bilder/${variante}-fortschritt-nachschlagen.png` })
        await bild('fortschritt-nachschlagen-ende', true)
        await kontext.close()
      }
    } finally {
      await browser.close()
    }
  }))
  await mac
} finally {
  await gebaut.close()
  await dev.close()
  rmSync(aus, { recursive: true, force: true })
  rmSync(ausMac, { recursive: true, force: true })
}

if (befunde.length) {
  console.error(befunde.join('\n'))
  process.exit(1)
}
console.log('Bilder in bilder/, keine Befunde.')
