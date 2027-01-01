// Mac-Betrieb in `npm run bilder`: Bau mit Basispfad „/“, Attrappe des lokalen Servers, headless WebKit wie das Mac-Fenster.
// Prüft Editor-Tastatur (⌘↩, Tab, Escape dann Tab), Entwürfe, Bestehen, Uhr, STAR und Layout; Bilder heißen bilder/mac-*.png.
import { BROWSER } from './browser.mjs'
import { starteAttrappe } from './lokal_attrappe.mjs'

const GROESSEN = [[1440, 900], [1000, 700]]
const THEMEN = ['dunkel', 'hell']

export async function fotografiereMac({ web, befunde }) {
  const browser = await BROWSER.webkit()
  try {
    for (const [breite, hoehe] of GROESSEN) for (const thema of THEMEN) {
      const variante = `mac-${breite}-${thema}`
      const server = await starteAttrappe({ web, verzoegerung: 150 })
      const kontext = await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: 1, locale: 'de-DE' })
      try {
        const fremd = []
        await kontext.route(u => !u.href.startsWith(server.url), route => { fremd.push(route.request().url()); return route.abort() })
        await kontext.addInitScript(t => localStorage.setItem('cpp_darstellung', t), thema)
        const seite = await kontext.newPage()
        // 404 auf /api/progress ist beim ersten Start richtig: Es gibt noch keinen Lernstand.
        seite.on('console', m => { if (m.type() === 'error' && !m.location().url.endsWith('/api/progress')) befunde.push(`${variante}: ${m.text()}`) })
        seite.on('pageerror', e => befunde.push(`${variante}: ${e.message}`))
        const pruefe = (bedingung, satz) => { if (!bedingung) befunde.push(`${variante}: ${satz}`) }
        const knopf = name => seite.getByRole('button', { name, exact: typeof name === 'string' }).first()
        const feld = seite.locator('.cm-content')
        const doc = () => seite.locator('.cm-line').allTextContents().then(z => z.join('\n'))
        const imEditor = () => seite.evaluate(() => document.activeElement?.classList.contains('cm-content') ?? false)
        const ersetze = async code => { await feld.click(); await seite.keyboard.press('Meta+a'); await seite.keyboard.press('Backspace'); await seite.keyboard.insertText(code) }
        const foto = async (name, ziel) => {
          const mass = await seite.evaluate(() => {
            const r = document.querySelector('.ct-rolle')
            return Math.max(document.documentElement.scrollWidth - window.innerWidth, r.scrollWidth - r.clientWidth)
          })
          pruefe(mass <= 0, `${name}: Seite scrollt waagerecht (${mass} px)`)
          // Nach einem Lauf bleibt die Lage, wie die App sie hinterlässt: das Ergebnis muss im Bild sein.
          if (ziel === '.ct-ergebnis') {
            const b = await seite.locator(ziel).boundingBox()
            pruefe(b && b.y >= 0 && b.y + Math.min(b.height, 120) <= hoehe, `${name}: Ergebnis liegt außerhalb des Fensters`)
          } else {
            await seite.locator('.ct-rolle').evaluate(r => { r.scrollTop = 0 })
            if (ziel) await seite.locator(ziel).first().evaluate(e => e.scrollIntoView({ block: 'end' }))
          }
          await seite.screenshot({ path: `bilder/${variante}-${name}.png` })
        }

        await seite.goto(`${server.url}#/heute`)
        await knopf(/Antwort aufdecken|Zur Lektion/).waitFor()
        pruefe(!(await seite.getByLabel('Token').count()), 'Einrichtung verlangt ein Token')
        await seite.evaluate(() => {
          const p = JSON.parse(localStorage.getItem('cpp_progress'))
          p.exercises.u_2 = { passed: false, marked: true, updatedAt: new Date().toISOString() }
          localStorage.setItem('cpp_progress', JSON.stringify(p))
        })
        await seite.reload()
        await seite.getByRole('heading', { name: 'Vorgemerkt' }).waitFor()
        await foto('heute-vorgemerkt', '.ct-vorgemerkt-liste')

        await seite.goto(`${server.url}#/lernen/exercise:u_1`)
        await feld.waitFor()
        await foto('uebung')
        const spalten = await seite.locator('.ct-uebung-spalte').evaluateAll(s => s.map(e => e.getBoundingClientRect().x))
        pruefe(spalten[1] > spalten[0] + 200, 'Editor steht nicht rechts neben der Aufgabe')
        const ausfuehren = knopf('Kompilieren & Ausführen')
        const lageKnopf = await ausfuehren.boundingBox()
        pruefe(lageKnopf && lageKnopf.y + lageKnopf.height < hoehe, 'Ausführen-Knopf ist beim Öffnen nicht im Bild')

        // Tastatur: Enter rückt nach der Klammer ein, Tab rückt ein, Escape und dann Tab verlässt den Editor.
        await ersetze('')
        await seite.keyboard.type('int f() {')
        await seite.keyboard.press('Enter')
        await seite.keyboard.type('a;')
        pruefe(await doc() === 'int f() {\n    a;\n}', `Einrückung oder Klammern: ${JSON.stringify(await doc())}`)
        await seite.keyboard.press('Home')
        await seite.keyboard.press('Tab')
        pruefe(await doc() === 'int f() {\n        a;\n}', `Tab rückt nicht ein: ${JSON.stringify(await doc())}`)
        pruefe(await imEditor(), 'Tab verlässt den Editor ohne Escape')
        await seite.keyboard.press('Escape')
        await seite.keyboard.press('Tab')
        pruefe(!(await imEditor()), 'Escape, dann Tab verlässt den Editor nicht')

        await ersetze('int main() { return 0; } // falsch')
        const vorher = await doc()
        await seite.keyboard.press('Meta+Enter')
        await seite.getByText('Output nicht wie erwartet').waitFor()
        pruefe(await doc() === vorher, '⌘↩ fügt zusätzlich eine Zeile ein')
        pruefe(server.stand.laeufe.length === 1, '⌘↩ führt nicht genau einmal aus')
        await foto('uebung-falsch', '.ct-ergebnis')

        await ersetze('int main() {\n#error\n}')
        await ausfuehren.click()
        await seite.getByRole('heading', { name: 'Kompilierfehler:' }).waitFor()
        await foto('uebung-kompilierfehler', '.ct-ergebnis')

        await ersetze('int main() {\n    return 0;  // Entwurf\n}')
        await seite.waitForTimeout(900)
        pruefe(server.stand.entwuerfe.u_1?.cpp?.includes('Entwurf'), 'Entwurf nach 0,5 s nicht gespeichert')
        await seite.keyboard.insertText(' // zuletzt')
        await seite.goto(`${server.url}#/lernen/exercise:u_2`)
        await feld.filter({ hasText: 'int main() {}' }).waitFor()
        await seite.waitForTimeout(100)
        pruefe(server.stand.entwuerfe.u_1?.cpp?.includes('zuletzt'), 'Entwurf beim Verlassen nicht gespeichert')
        await seite.goto(`${server.url}#/lernen/exercise:u_1`)
        await feld.filter({ hasText: 'zuletzt' }).waitFor()
        await ausfuehren.click()
        await seite.getByText('Perfekt').waitFor()
        const p = await seite.evaluate(() => JSON.parse(localStorage.getItem('cpp_progress')))
        pruefe(p.exercises.u_1?.passed === true && p.exercises.u_1?.marked === false, 'Bestehen nicht gebucht')
        await knopf('Weiter').waitFor()
        await foto('uebung-bestanden', '.ct-ergebnis')

        await seite.goto(`${server.url}#/lernen/lesson:l_11`)
        await knopf('Beispiel').click()
        await feld.waitFor()
        await feld.click()
        await seite.keyboard.press('Meta+Enter')
        await seite.getByRole('heading', { name: 'Output:' }).waitFor()
        await foto('lektion-beispiel', '.ct-ergebnis')

        // Interview am Mac: Zeitlimit mit Editor, danach STAR-Geschichten
        await seite.goto(`${server.url}#/interview`)
        await knopf('Geschichten öffnen').waitFor()
        await foto('interview')
        await seite.goto(`${server.url}#/interview/zeit:z_2`)
        await knopf('Start').click()
        await feld.waitFor()
        await foto('interview-zeit')
        const lage = await ausfuehren.boundingBox()
        pruefe(lage && lage.y + lage.height < hoehe, 'Zeitlimit: Ausführen-Knopf ist beim Öffnen nicht im Bild')
        await ausfuehren.click()
        await seite.getByText('In der Zeit bestanden.').waitFor()
        await foto('interview-zeit-bestanden', '.ct-ergebnis')
        await seite.evaluate(() => localStorage.setItem('cpp_zeitlimit', JSON.stringify({ z_1: Date.now() - 1_500_000 })))
        await seite.goto(`${server.url}#/interview/zeit:z_1`)
        await feld.waitFor()
        await ausfuehren.click()
        await seite.getByText('Bestanden, aber über der Zeit.').waitFor()
        await foto('interview-zeit-ueber', '.ct-ergebnis')

        await seite.goto(`${server.url}#/interview/star`)
        await knopf('Neue Geschichte').click()
        await foto('star-neu')
        await seite.getByLabel('Titel').fill('Künstliche Geschichte')
        await seite.getByLabel(/^Situation/).fill('KUENSTLICHER INHALT')
        await foto('star-geaendert', '.ct-knoepfe')
        await seite.goto(`${server.url}#/heute`) // Verlassen speichert
        await seite.waitForTimeout(200)
        pruefe(Object.values(server.stand.star).some(n => n.situation === 'KUENSTLICHER INHALT'), 'STAR beim Verlassen nicht gespeichert')
        await seite.goto(`${server.url}#/interview/star`)
        await knopf('Künstliche Geschichte').waitFor()
        await foto('star-liste')
        pruefe(!(await seite.evaluate(() => JSON.stringify({ ...localStorage }))).includes('KUENSTLICHER INHALT'), 'STAR-Inhalt steht im localStorage')
        await knopf('Künstliche Geschichte').click()
        await knopf('Löschen').click()
        await foto('star-loeschen', '.ct-rueckfrage')
        await knopf('Ja, löschen').click()
        await seite.getByText('Noch keine Geschichte.').waitFor()
        pruefe(Object.keys(server.stand.star).length === 0, 'STAR nicht gelöscht')

        pruefe(!fremd.length, `Abrufe nach außen: ${fremd.join()}`)
        pruefe(await seite.evaluate(() => navigator.serviceWorker.getRegistrations().then(r => r.length)) === 0, 'Service Worker registriert')
      } finally {
        await kontext.close()
        await server.schliesse()
      }
    }
  } finally {
    await browser.close()
  }
}
