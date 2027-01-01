import { act } from 'react'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { zeige, raeumeAuf, stubMedia, klick } from '../../test-hilfen'
import { paket, stubAblage, stubGithub, antwort, TEST_TOKEN } from '../../lib/testdaten'
import { fetchBundle, getToken, setToken } from '../../lib/contentStore'
import { PROGRESS_KEY, DEFEKT, VOR_IMPORT } from '../../lib/progressStore'
import { completeLesson, emptyProgress } from '../../lib/progress'
import App from './App'

const knopf = (el: Element, name: string) => [...el.querySelectorAll('button')].find(b => b.textContent === name)!
const haupt = (el: Element) => el.querySelector('main')!.textContent
const auf = (bereich: string) => window.history.replaceState(null, '', `/#/${bereich}`)
const stand = JSON.stringify(completeLesson(emptyProgress(), 'l_a1', new Date('2026-03-01T10:00:00Z')))
let holen: ReturnType<typeof vi.fn<() => Promise<Response>>>
let github: ReturnType<typeof stubGithub>

async function gibEin(el: Element, wert: string) {
  const feld = el.querySelector<HTMLInputElement>('input[type="text"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(feld, wert)
    feld.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await klick(knopf(el, 'Prüfen und laden'))
}
async function waehleDatei(el: Element, inhalt: string) {
  const feld = el.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(feld, 'files', { configurable: true, value: [new File([inhalt], 'stand.json')] })
  await act(async () => { feld.dispatchEvent(new Event('change', { bubbles: true })) })
  await act(async () => { await new Promise(r => setTimeout(r, 20)) })
}

beforeEach(() => {
  stubMedia(() => false)
  stubAblage()
  holen = vi.fn(async () => antwort(paket('fassung1'), 200, { etag: '"e1"' }))
  github = stubGithub(() => holen())
})
afterEach(() => { raeumeAuf(); vi.restoreAllMocks() })

describe('Ersteinrichtung', () => {
  it('ohne Token drei Schritte mit Link, kein Abruf; Profil bleibt erreichbar', async () => {
    const el = await zeige(<App />)
    expect(el.querySelectorAll('main ol > li')).toHaveLength(3)
    expect(el.querySelector('main a')!.getAttribute('href')).toBe('https://github.com/settings/personal-access-tokens/new')
    expect(holen).not.toHaveBeenCalled()
    await klick(el.querySelector('[aria-label="Profil"]')!)
    expect(haupt(el)).toContain('Lernstand')
  })
  it('gutes Token lädt das Paket und wird gespeichert', async () => {
    const el = await zeige(<App />)
    await gibEin(el, ` ${TEST_TOKEN}\n`)
    expect(haupt(el)).toContain('Lektion A1')
    expect(getToken()).toBe(TEST_TOKEN)
  })
  it.each([[401, 'abgelaufen'], [404, 'keinen Zugriff'], [0, 'Keine Verbindung']])('Fehler %s hat einen eigenen Satz', async (status, satz) => {
    holen.mockImplementation(async () => { if (!status) throw new TypeError('x'); return antwort('', status) })
    const el = await zeige(<App />)
    await gibEin(el, TEST_TOKEN)
    expect(el.querySelector('main [role="alert"]')!.textContent).toContain(satz)
    expect(el.querySelector<HTMLInputElement>('input')!.value).toBe(TEST_TOKEN)
    expect(getToken()).toBeNull()
  })
  it('falsch Eingefügtes geht nicht an GitHub', async () => {
    const el = await zeige(<App />)
    await gibEin(el, 'https://example.org')
    expect(el.querySelector('main [role="alert"]')!.textContent).toContain('github_pat_')
    expect(holen).not.toHaveBeenCalled()
  })
  it('Token vorhanden, Paket fehlt, kein Netz: erneut versuchen ohne neue Eingabe', async () => {
    setToken(TEST_TOKEN)
    holen.mockRejectedValueOnce(new TypeError('x'))
    const el = await zeige(<App />)
    expect(haupt(el)).toContain('Keine Verbindung')
    await klick(knopf(el, 'Erneut versuchen'))
    expect(haupt(el)).toContain('Lektion A1')
  })
})

describe('Start mit gespeichertem Paket', () => {
  beforeEach(async () => { setToken(TEST_TOKEN); await fetchBundle(TEST_TOKEN); holen.mockClear() })

  it('zeigt es sofort, während die Prüfung noch läuft', async () => {
    holen.mockReturnValue(new Promise(() => {}))
    const el = await zeige(<App />)
    expect(haupt(el)).toContain('Lektion A1')
    expect(holen).toHaveBeenCalledOnce()
  })
  it('ohne Netz still weiter, mit abgelaufenem Token sichtbarer Hinweis', async () => {
    holen.mockRejectedValue(new TypeError('x'))
    const a = await zeige(<App />)
    expect(haupt(a)).toContain('Lektion A1')
    expect(haupt(a)).not.toContain('Keine Verbindung')
    holen.mockResolvedValue(antwort('', 401))
    const b = await zeige(<App />)
    expect(haupt(b)).toContain('Lektion A1')
    expect(haupt(b)).toContain('abgelaufen')
  })
  it('Profil zeigt die Fassung, sucht neu und entfernt das Token nach Rückfrage', async () => {
    auf('profil')
    const el = await zeige(<App />)
    expect(haupt(el)).toContain('fassung1')
    holen.mockResolvedValue(antwort(paket('fassung2')))
    await klick(knopf(el, 'Nach neuen Inhalten suchen'))
    expect(haupt(el)).toContain('fassung2')
    await klick(knopf(el, 'Token entfernen'))
    expect(getToken()).toBe(TEST_TOKEN)
    await klick(knopf(el, 'Ja, entfernen'))
    expect(getToken()).toBeNull()
    expect(haupt(el)).toContain('fassung2')
    expect(el.textContent).not.toContain(TEST_TOKEN)
  })
})

describe('Lernstand im Profil', () => {
  beforeEach(() => auf('profil'))

  it('Import fragt nach, sichert den alten Stand und ersetzt dann', async () => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(emptyProgress()))
    const el = await zeige(<App />)
    await waehleDatei(el, stand)
    expect(haupt(el)).toContain('1 Lektion abgeschlossen')
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!).lessons).toEqual({})
    await klick(knopf(el, 'Ja, ersetzen'))
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!).lessons.l_a1.completed).toBe(true)
    expect(Object.keys(localStorage).filter(k => k.startsWith(VOR_IMPORT))).toHaveLength(1)
    expect(haupt(el)).toContain('Stand vor einem Import')
  })
  it('fremde Datei wird mit Grund abgelehnt', async () => {
    const el = await zeige(<App />)
    await waehleDatei(el, '{"irgendwas": 1}')
    expect(el.querySelector('main [role="alert"]')!.textContent).toContain('kein vollständiger Lernstand')
    expect(knopf(el, 'Ja, ersetzen')).toBeUndefined()
  })
  it('beschädigter Stand: Hinweis in allen Bereichen, Löschen erst nach Rückfrage', async () => {
    auf('interview')
    localStorage.setItem(PROGRESS_KEY, '{kaputt')
    const el = await zeige(<App />)
    expect(haupt(el)).toContain('beschädigt')
    await klick(knopf(el, 'Zum Profil'))
    await klick(knopf(el, 'Löschen'))
    expect(Object.keys(localStorage).filter(k => k.startsWith(DEFEKT))).toHaveLength(1)
    await klick(knopf(el, 'Ja, löschen'))
    expect(Object.keys(localStorage).filter(k => k.startsWith(DEFEKT))).toHaveLength(0)
  })
})

describe('Abgleich in der Oberfläche', () => {
  it('ohne Token kein Abruf, aber der Weg dorthin', async () => {
    auf('profil')
    const el = await zeige(<App />)
    expect(haupt(el)).toContain('Für den Abgleich mit anderen Geräten fehlt das Token')
    expect(github.abrufe).toEqual([])
  })
  it('ein neues Token gleicht sofort ab: Stand von dort erscheint hier', async () => {
    github.setze(stand)
    const el = await zeige(<App />)
    await gibEin(el, TEST_TOKEN)
    await klick(el.querySelector('[aria-label="Profil"]')!)
    expect(haupt(el)).toContain('1 Lektion abgeschlossen')
    expect(haupt(el)).toContain('Alles abgeglichen.')
    expect(github.abrufe).toEqual(['GET'])
  })
  it('Token nur lesend: Inhalte laden, Hinweis führt ins Profil, dort steht die Abhilfe', async () => {
    setToken(TEST_TOKEN)
    localStorage.setItem(PROGRESS_KEY, stand)
    github.stoere = art => art === 'PUT' ? antwort('{}', 403) : undefined
    const el = await zeige(<App />)
    expect(haupt(el)).toContain('Übung A1')
    expect(haupt(el)).toContain('wird gerade nicht abgeglichen')
    await klick(knopf(el, 'Zum Profil'))
    expect(haupt(el)).toContain('Read and write')
    expect(haupt(el)).toContain('Änderungen ausstehend')
    github.stoere = null
    await klick(knopf(el, 'Jetzt abgleichen'))
    expect(haupt(el)).toContain('Alles abgeglichen.')
    expect(JSON.parse(github.datei!.text).lessons.l_a1.completed).toBe(true)
  })
  it('kein Netz ist außerhalb des Profils kein Hinweis', async () => {
    setToken(TEST_TOKEN)
    localStorage.setItem(PROGRESS_KEY, stand)
    github.stoere = () => { throw new TypeError('x') }
    const el = await zeige(<App />)
    expect(haupt(el)).not.toContain('abgeglichen')
  })
  it('am Mac laufen beide Gegenstellen', async () => {
    const meta = document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'cpp-lokal', content: 'geheim' }))
    setToken(TEST_TOKEN)
    localStorage.setItem(PROGRESS_KEY, stand)
    holen.mockImplementation(async () => antwort('', 404))
    auf('profil')
    const el = await zeige(<App />)
    meta.remove()
    expect(haupt(el)).toContain('Datei auf diesem Mac')
    expect(haupt(el)).toContain('Andere Geräte (GitHub)')
    expect(el.textContent).not.toContain('geheim')
    expect(github.abrufe).toEqual(['GET', 'PUT'])
  })
})
