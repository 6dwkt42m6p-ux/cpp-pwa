import { describe, it, expect } from 'vitest'
import { completeLesson, emptyProgress, markExercise, setPlacement, visitLesson } from '../../lib/progress'
import { lernpaket } from './testpaket'
import {
  bauePfad, detailVon, kapitelEinstieg, naechstesKapitel, naechsterOffene, schrittAus, schrittStand, teileTabellen, vorgemerkte,
} from './pfad'

const jetzt = new Date('2027-01-01T10:00:00Z')
const bundle = lernpaket()
const leer = emptyProgress()
const pfad = (p = leer) => bauePfad(bundle, p)
const schritt = (detail: string, p = leer) => schrittAus(pfad(p), detail)!

describe('Lernpfad der Ansicht', () => {
  it('findet Schritte über die Adresse und weist Ungültiges ab', () => {
    expect(detailVon(schritt('exercise:u1'))).toBe('exercise:u1')
    expect(detailVon(schritt('summary:k2'))).toBe('summary:k2')
    for (const falsch of [undefined, '', 'lesson:gibtesnicht', 'exercise:a', 'x:a']) expect(schrittAus(pfad(), falsch)).toBeNull()
  })
  it('Einstufung markiert Bekanntes, der nächste offene Schritt überspringt es', () => {
    const p = setPlacement(leer, { cpp: 1 }, jetzt)
    expect(schritt('lesson:a', p).known).toBe(true)
    expect(schritt('exercise:u1', p).known).toBe(true)
    expect(detailVon(naechsterOffene(pfad(p), p)!)).toBe('lesson:b')
  })
  it('Vorgemerktes blockiert nicht, zählt aber nicht als bestanden', () => {
    const p = markExercise(completeLesson(leer, 'a', jetzt), 'u1', true, jetzt)
    expect(detailVon(naechsterOffene(pfad(p), p)!)).toBe('lesson:b')
    expect(schrittStand(schritt('exercise:u1', p), p)).toBe('vorgemerkt')
    expect(vorgemerkte(pfad(p), p)).toBe(1)
    const bestanden = { ...p, exercises: { u1: { passed: true, marked: true, updatedAt: jetzt.toISOString() } } }
    expect(schrittStand(schritt('exercise:u1', p), bestanden)).toBe('fertig')
    expect(vorgemerkte(pfad(p), bestanden)).toBe(0)
  })
  it('Stand je Schritt: fertig, angefangen, eingestuft, offen', () => {
    const p = visitLesson(completeLesson(leer, 'a', jetzt), 'b', jetzt)
    expect(schrittStand(schritt('lesson:a'), p)).toBe('fertig')
    expect(schrittStand(schritt('lesson:b'), p)).toBe('angefangen')
    expect(schrittStand(schritt('lesson:c'), p)).toBe('offen')
    const e = setPlacement(leer, { cpp: 1 }, jetzt)
    expect(schrittStand(schritt('lesson:c', e), e)).toBe('eingestuft')
  })
  it('Kapiteleinstieg: erster offener Schritt, sonst der erste', () => {
    const p = completeLesson(leer, 'a', jetzt)
    expect(detailVon(kapitelEinstieg(pfad(), 'k1', p))).toBe('exercise:u1')
    expect(detailVon(kapitelEinstieg(pfad(), 'k2', completeLesson(p, 'c', jetzt)))).toBe('lesson:c')
  })
  it('nächstes Kapitel überspringt vollständig Eingestuftes, sofern danach etwas kommt', () => {
    expect(naechstesKapitel(bundle.curriculum, pfad(), 'k1')!.id).toBe('k2')
    const p = setPlacement(leer, { cpp: 1 }, jetzt) // c (Level 1) bekannt, d (Level 2) neu
    expect(naechstesKapitel(bundle.curriculum, pfad(p), 'k1')!.id).toBe('k3')
    const alles = setPlacement(leer, { cpp: 2 }, jetzt)
    expect(naechstesKapitel(bundle.curriculum, pfad(alles), 'k1')!.id).toBe('k2')
    expect(naechstesKapitel(bundle.curriculum, pfad(), 'k3')).toBeNull()
  })
})

describe('Tabellen im Text', () => {
  it('trennt Tabellen vom übrigen Markdown', () => {
    expect(teileTabellen('vor\n\n| A | B |\n|---|:--|\n| `x` | y \\| z |\n\nnach')).toEqual([
      { art: 'text', text: 'vor\n' },
      { art: 'tabelle', kopf: ['A', 'B'], zeilen: [['`x`', 'y | z']] },
      { art: 'text', text: '\nnach' },
    ])
  })
  it('lässt Codeblöcke und einzelne Striche in Ruhe', () => {
    const text = '```\n| A |\n|---|\n```\n| nur eine Zeile |\nEnde'
    expect(teileTabellen(text)).toEqual([{ art: 'text', text }])
  })
  it('ein Strich im Codewort der Zelle trennt nicht', () => {
    expect(teileTabellen('| Op |\n|---|\n| `a || b` |')).toEqual([{ art: 'tabelle', kopf: ['Op'], zeilen: [['`a || b`']] }])
  })
})
