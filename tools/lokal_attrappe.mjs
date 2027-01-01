// Attrappe des lokalen Servers (CppLearning/local_server.py) für Bilder und Proben: gleiche Schnittstelle, aber es wird nie
// Code ausgeführt; das Ergebnis richtet sich nach Merkwörtern im Code. Stand nur im Speicher, mit --data auch als Datei.
// Aufruf: node tools/lokal_attrappe.mjs --web dist [--data DIR] [--port 0] [--bis-stdin-ende]   (Bau mit Basispfad „/“)
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { paket } from './paket.mjs'

const ART = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
}
const GRENZE = 1024 * 1024

/** Künstliches Paket mit allem, was es nur am Mac gibt: Python-Variante, mehrzeiliger Code. */
export function macPaket() {
  const p = JSON.parse(paket)
  if (process.env.CPP_PAKET) return p
  const [u] = p.exercises
  u.description = 'Künstliche Aufgabe: Gib die Summe der Zahlen von 1 bis 3 aus.\n\n- Benutze eine Schleife.\n- Gib nur die Zahl aus.'
  u.starter_code = '#include <iostream>\n\nint main() {\n    // Summe berechnen\n    int summe = 0;\n    return 0;\n}'
  u.python = { starter_code: 'summe = 0\n# Summe berechnen\nprint(summe)', solution: 'print(6)', hints: ['Tipp'] }
  p.curriculum[0].lessons[0].python = { code: 'print(1)', note: 'Künstlicher Hinweis.' }
  return p
}

/** Merkwörter: #error = Kompilierfehler, „falsch“ = Ausgabe weicht ab, ABSTURZ, ENDLOS, VIEL = gekürzt. */
function lauf({ code, exercise_id }) {
  const ergebnis = (mehr) => ({ stdout: '', stderr: '', art: 'ok', passed: exercise_id ? false : null, feedback: '', expected: '', ...mehr })
  if (code.includes('#error')) return ergebnis({ art: 'compile', stderr: "main.cpp:3:2: error: Kunstfehler\n    3 | #error Kunstfehler\n      |  ^~~~~" })
  if (code.includes('ABSTURZ')) return ergebnis({ art: 'laufzeit', stderr: 'Künstlicher Absturz (Signal 11).' })
  if (code.includes('ENDLOS')) return ergebnis({ art: 'zeit', stderr: 'Zeitgrenze von 5 Sekunden überschritten.' })
  if (code.includes('VIEL')) return ergebnis({ art: 'gekuerzt', stdout: 'viel viel viel\n'.repeat(40) })
  if (code.includes('falsch')) {
    return ergebnis({ stdout: '5\n', ...(exercise_id ? { expected: '6', feedback: "Abweichungen:\n  Zeile 1: erwartet '6', erhalten '5'" } : {}) })
  }
  return ergebnis({ stdout: '6\n', ...(exercise_id ? { passed: true, expected: '6', feedback: 'Perfekt — Output stimmt exakt überein!' } : {}) })
}

const marke = text => `"${createHash('sha256').update(text).digest('hex').slice(0, 20)}"`

export async function starteAttrappe({ web, port = 0, daten, inhalt = macPaket(), verzoegerung = 0 }) {
  const wurzel = resolve(web)
  const schluessel = randomBytes(24).toString('base64url')
  const datei = name => daten && join(daten, name)
  const lies = name => daten && existsSync(datei(name)) ? readFileSync(datei(name), 'utf8') : null
  if (daten) mkdirSync(daten, { recursive: true })
  const stand = { progress: lies('progress.json'), entwuerfe: JSON.parse(lies('entwuerfe.json') ?? '{}'), star: JSON.parse(lies('star.json') ?? '{}'), laeufe: [] }
  let laeuft = false
  const schreibe = (name, text) => { if (daten) writeFileSync(datei(name), text, { mode: 0o600 }) }
  const content = JSON.stringify(inhalt)

  async function api(anfrage, antwort, pfad) {
    const sende = (status, koerper, kopf = {}) => {
      antwort.writeHead(status, { 'cache-control': 'no-store', ...(koerper == null ? {} : { 'content-type': 'application/json' }), ...kopf })
      antwort.end(koerper ?? undefined)
    }
    const fehler = (status, satz) => sende(status, JSON.stringify({ fehler: satz }))
    const host = `127.0.0.1:${server.address().port}`
    const { origin } = anfrage.headers
    if (anfrage.headers.host !== host || (origin && origin !== `http://${host}`) || anfrage.headers['x-cpp-key'] !== schluessel) {
      return fehler(403, 'Nicht erlaubt.')
    }
    const teile = []
    let laenge = 0
    for await (const teil of anfrage) {
      laenge += teil.length
      if (laenge > GRENZE) return fehler(413, 'Die Anfrage ist zu groß.')
      teile.push(teil)
    }
    const text = Buffer.concat(teile).toString('utf8')
    let anfrageDaten
    if (text) try { anfrageDaten = JSON.parse(text) } catch { return fehler(400, 'Die Anfrage ist kein gültiges JSON.') }
    const wie = `${anfrage.method} ${pfad}`

    if (wie === 'GET /api/content') {
      const etag = marke(content)
      return anfrage.headers['if-none-match'] === etag ? sende(304, null, { etag }) : sende(200, content, { etag })
    }
    if (wie === 'GET /api/progress') {
      return stand.progress === null ? fehler(404, 'Noch kein Lernstand.') : sende(200, stand.progress, { etag: marke(stand.progress) })
    }
    if (wie === 'PUT /api/progress') {
      const { 'if-match': passt, 'if-none-match': neu } = anfrage.headers
      if (!passt && neu !== '*') return fehler(428, 'Die Bedingung fehlt.')
      if (passt ? stand.progress === null || passt !== marke(stand.progress) : stand.progress !== null) {
        return fehler(412, 'Der Lernstand wurde zwischenzeitlich geändert.')
      }
      if (!anfrageDaten) return fehler(400, 'Der Lernstand fehlt.')
      stand.progress = text
      schreibe('progress.json', text)
      return sende(204, null, { etag: marke(text) })
    }
    if (wie === 'POST /api/run') {
      if (typeof anfrageDaten?.code !== 'string' || !['cpp', 'python'].includes(anfrageDaten.lang)) return fehler(400, 'Code oder Sprache fehlt.')
      if (laeuft) return fehler(429, 'Es läuft schon etwas.')
      laeuft = true
      stand.laeufe.push(anfrageDaten)
      await new Promise(r => setTimeout(r, verzoegerung))
      laeuft = false
      return sende(200, JSON.stringify(lauf(anfrageDaten)))
    }
    if (wie === 'GET /api/entwuerfe') return sende(200, JSON.stringify(stand.entwuerfe))
    if (wie === 'PUT /api/entwuerfe') {
      const { exercise_id: id, lang, code } = anfrageDaten ?? {}
      if (typeof id !== 'string' || !['cpp', 'python'].includes(lang) || !(code === null || typeof code === 'string')) {
        return fehler(400, 'Der Entwurf ist unvollständig.')
      }
      const eintrag = { ...stand.entwuerfe[id] }
      if (code === null) delete eintrag[lang]
      else eintrag[lang] = code
      stand.entwuerfe[id] = eintrag
      schreibe('entwuerfe.json', JSON.stringify(stand.entwuerfe))
      return sende(204)
    }
    if (wie === 'GET /api/star') return sende(200, JSON.stringify(stand.star))
    if (wie === 'PUT /api/star') {
      const { id, note } = anfrageDaten ?? {}
      const felder = ['title', 'situation', 'task', 'action', 'result']
      if (typeof id !== 'string' || !id || (note !== null && !(felder.every(f => typeof note?.[f] === 'string') && note.title.trim()))) {
        return fehler(400, 'Ungültige Notiz: Kennung, Titel oder ein Feld fehlt.')
      }
      if (note === null) delete stand.star[id]
      else stand.star[id] = { ...Object.fromEntries(felder.map(f => [f, note[f]])), updatedAt: new Date().toISOString() }
      schreibe('star.json', JSON.stringify(stand.star))
      return sende(204)
    }
    return fehler(404, 'Unbekannter Aufruf.')
  }

  function liefere(antwort, pfad) {
    const sende = (status, art, koerper) => {
      antwort.writeHead(status, { 'content-type': art, 'cache-control': 'no-store' })
      antwort.end(koerper)
    }
    if (pfad === '/sw.js') return sende(404, 'text/plain', '')
    if (pfad === '/registerSW.js') return sende(200, 'text/javascript', '')
    const ziel = resolve(join(wurzel, pfad === '/' ? 'index.html' : pfad))
    if (!ziel.startsWith(wurzel + sep)) return sende(404, 'text/plain', '')
    let datei_
    try { datei_ = readFileSync(ziel) } catch { return sende(404, 'text/plain', '') }
    if (ziel === join(wurzel, 'index.html')) {
      datei_ = datei_.toString('utf8').replace('</head>', `<meta name="cpp-lokal" content="${schluessel}"></head>`)
    }
    return sende(200, ART[extname(ziel)] ?? 'application/octet-stream', datei_)
  }

  const server = createServer((anfrage, antwort) => {
    let pfad
    try { pfad = decodeURIComponent(anfrage.url.split('?')[0]) } catch { pfad = '/ungueltig' }
    if (pfad.startsWith('/api/')) api(anfrage, antwort, pfad).catch(() => antwort.destroy())
    else liefere(antwort, pfad)
  })
  await new Promise((ok, nein) => server.once('error', nein).listen(port, '127.0.0.1', ok))
  return {
    url: `http://127.0.0.1:${server.address().port}/`, schluessel, stand,
    schliesse: () => new Promise(ok => { server.closeAllConnections(); server.close(ok) }),
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const wert = name => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1] }
  if (!wert('--web')) { console.error('--web DIR fehlt'); process.exit(2) }
  const server = await starteAttrappe({ web: wert('--web'), daten: wert('--data'), port: Number(wert('--port') ?? 8533) })
  console.log(`BEREIT ${server.url}`)
  if (process.argv.includes('--bis-stdin-ende')) process.stdin.on('end', () => process.exit(0)).resume()
}
