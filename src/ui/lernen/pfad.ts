// Inhalt: Was die Ansichten des Bereichs „Lernen“ aus Paket und Lernstand ableiten (rein).
// Einstieg: bauePfad, schrittAus, naechsterOffene, schrittStand; teileTabellen für die Lerntexte.
// Regeln: Navigation rechnet mit erledigteUebungen (Vorgemerktes blockiert nicht), Zähler nur mit p.exercises.

import { buildPath, find, markKnown, nextOpen, type Step } from '../../lib/learningPath'
import { knownLessonIds } from '../../lib/planner'
import { erledigteUebungen } from '../../lib/progress'
import type { Bundle, Chapter, Progress } from '../../lib/types'

export function bauePfad(bundle: Bundle, p: Progress): Step[] {
  return markKnown(buildPath(bundle.curriculum, bundle.exercises), bundle.exercises,
    knownLessonIds(bundle.curriculum, p.placement?.levels ?? {}))
}

export const detailVon = (s: Step) => `${s.kind}:${s.id}`

export const schrittAus = (pfad: readonly Step[], detail: string | undefined): Step | null => {
  const [kind = '', id = ''] = (detail ?? '').split(':')
  return find(pfad, kind, id)
}

export const naechsterOffene = (pfad: readonly Step[], p: Progress, nach: Step | null = null) =>
  nextOpen(pfad, p.lessons, erledigteUebungen(p), nach)

/** Erster offener Schritt des Kapitels, sonst sein erster. */
export function kapitelEinstieg(pfad: readonly Step[], kapitel: string, p: Progress): Step {
  const schritte = pfad.filter((s) => s.chapter_id === kapitel)
  return naechsterOffene(schritte, p) ?? schritte[0]
}

export type Stand = 'fertig' | 'vorgemerkt' | 'angefangen' | 'eingestuft' | 'offen'

export function schrittStand(s: Step, p: Progress): Stand {
  if (s.kind === 'lesson' && p.lessons[s.id]?.completed) return 'fertig'
  if (s.kind === 'exercise' && p.exercises[s.id]?.passed) return 'fertig'
  if (s.kind === 'exercise' && p.exercises[s.id]?.marked) return 'vorgemerkt'
  if (s.kind === 'lesson' && p.lessons[s.id]) return 'angefangen'
  return s.known ? 'eingestuft' : 'offen'
}

/** Vorgemerkte, noch nicht bestandene Übungen unter diesen Schritten. */
export const vorgemerkte = (schritte: readonly Step[], p: Progress) =>
  schritte.filter((s) => s.kind === 'exercise' && schrittStand(s, p) === 'vorgemerkt').length

/** Kapitel nach `kapitel`; vollständig Eingestuftes wird übersprungen, sofern danach noch etwas kommt. */
export function naechstesKapitel(curriculum: readonly Chapter[], pfad: readonly Step[], kapitel: string): Chapter | null {
  const dahinter = curriculum.slice(curriculum.findIndex((c) => c.id === kapitel) + 1)
  const neu = new Set(pfad.filter((s) => s.kind === 'lesson' && !s.known).map((s) => s.chapter_id))
  return dahinter.find((c) => neu.has(c.id)) ?? dahinter[0] ?? null
}

export const kapitelName = (c: Chapter) => c.label || `K${c.chapter}`

export type Textteil = { art: 'text'; text: string } | { art: 'tabelle'; kopf: string[]; zeilen: string[][] }

// Strich trennt nur außerhalb von `Code` und ohne Rückstrich davor.
const zellen = (zeile: string) => zeile.trim().replace(/^\||\|$/g, '')
  .split(/(?<!\\)\|(?=(?:[^`]*`[^`]*`)*[^`]*$)/).map((z) => z.trim().replace(/\\\|/g, '|'))

/** Markdown-Tabellen herauslösen: react-markdown kennt sie ohne Zusatzpaket nicht. */
export function teileTabellen(text: string): Textteil[] {
  const zeilen = text.split('\n')
  const teile: Textteil[] = []
  let rest: string[] = []
  let imCode = false
  const schiebe = () => {
    if (rest.join('').trim()) teile.push({ art: 'text', text: rest.join('\n') })
    rest = []
  }
  for (let i = 0; i < zeilen.length; i++) {
    if (zeilen[i].trimStart().startsWith('```')) imCode = !imCode
    const tabelle = !imCode && /^\s*\|.*\|\s*$/.test(zeilen[i]) && /^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(zeilen[i + 1] ?? '')
    if (!tabelle) { rest.push(zeilen[i]); continue }
    schiebe()
    const inhalt: string[][] = []
    const kopf = zellen(zeilen[i])
    for (i += 2; i < zeilen.length && /^\s*\|/.test(zeilen[i]); i++) inhalt.push(zellen(zeilen[i]))
    i--
    teile.push({ art: 'tabelle', kopf, zeilen: inhalt })
  }
  schiebe()
  return teile
}
