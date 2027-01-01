// Inhalt: Prompts für Claude aus den Vorlagen des Inhaltspakets; gemerkter Hintergrund (nur auf diesem Gerät).
// Einstieg: fragePrompt, simulationPrompt, fazitPrompt, fallPrompt, lektionPrompt, uebungPrompt.
// Regeln: Texte stehen im Paket, nicht hier. Musterantworten und STAR-Notizen kommen nie in einen Prompt.

import type { Exercise, Fall, Lesson, Profile, Prompts, Topic } from './types'

const HINTERGRUND_KEY = 'cpp_hintergrund'

export type FrageArt = 'frage' | 'review' | 'uebersetzung' | 'vorbereitung'

/** Ein Durchgang: `{{…}}` in eingesetzten Texten bleibt wörtlich; unbekannte Platzhalter bleiben stehen. */
export const fuelle = (vorlage: string, werte: Record<string, string>): string =>
  vorlage.replace(/\{\{(\w+)\}\}/g, (ganz, name: string) => Object.hasOwn(werte, name) ? werte[name] : ganz)

const punkte = (texte: readonly string[]) => texte.map(t => `- ${t}`).join('\n')
/** Zaun länger als jede Folge von ` im Code. */
const block = (code: string, sprache = '') => {
  const zaun = '`'.repeat(Math.max(3, ...(code.match(/`+/g) ?? []).map(f => f.length + 1)))
  return `${zaun}${sprache}\n${code}\n${zaun}`
}

const rolle = (x: Prompts, profil: Profile) => Object.hasOwn(x.rollen, profil.id) ? x.rollen[profil.id] : profil.label

const texteZu = (x: Prompts, thema: Topic): string[] => Object.hasOwn(x.themen, thema) ? x.themen[thema]! : []

function themen(x: Prompts, profil: Profile): string {
  const alle = Object.keys(x.themen) as Topic[]
  const vorn = profil.focus.filter(t => alle.includes(t))
  return fuelle(x.vorlagen.themen, {
    schwerpunkt: punkte(vorn.flatMap(t => texteZu(x, t))),
    ergaenzend: punkte(alle.filter(t => !vorn.includes(t)).flatMap(t => texteZu(x, t))),
  })
}

function mitFrage(text: string, frage = '', code = ''): string {
  return [text.trim(), frage.trim() && `Meine Frage:\n${frage.trim()}`, code.trim() && `Mein Code:\n${block(code.trimEnd(), 'cpp')}`]
    .filter(Boolean).join('\n\n')
}

export const fragePrompt = (x: Prompts, art: FrageArt, profil: Profile, hintergrund: string, frage: string, code = '') =>
  mitFrage(fuelle(x.vorlagen[art], { rolle: rolle(x, profil), hintergrund, themen: themen(x, profil) }), frage, code)

export function simulationPrompt(x: Prompts, profil: Profile, hintergrund: string): string {
  const einstieg = profil.focus.flatMap(t => texteZu(x, t))[0]?.split(':')[0] ?? profil.label
  return fuelle(x.vorlagen.simulation, { rolle: rolle(x, profil), hintergrund, themen: themen(x, profil), einstieg }).trim()
}

export const fazitPrompt = (x: Prompts, profil: Profile) => fuelle(x.vorlagen.fazit, { rolle: rolle(x, profil) }).trim()

export const fallPrompt = (x: Prompts, profil: Profile, fall: Fall, entwurf: string, frage = '') =>
  mitFrage(fuelle(x.vorlagen.fall, {
    rolle: rolle(x, profil), titel: fall.title, aufgabe: fall.prompt, rubrik: punkte(fall.rubric),
    entwurf: entwurf.trim() || x.vorlagen.fall_leer,
  }), frage)

export const lektionPrompt = (x: Prompts, lektion: Lesson, hintergrund: string, frage: string) =>
  mitFrage(fuelle(x.vorlagen.lektion, {
    hintergrund, titel: lektion.title, inhalt: [lektion.explanation, punkte(lektion.key_points)].filter(Boolean).join('\n\n'),
  }), frage)

export const uebungPrompt = (x: Prompts, uebung: Exercise, hintergrund: string, frage: string, code: string, sprache: 'cpp' | 'python') =>
  mitFrage(fuelle(x.vorlagen.uebung, { hintergrund, titel: uebung.title, aufgabe: uebung.description, code: block(code.trimEnd(), sprache) }), frage)

/** Gemerkte Wahl, sonst der erste Eintrag. */
export function ladeHintergrund(x: Prompts): string {
  let wert: string | null = null
  try { wert = localStorage.getItem(HINTERGRUND_KEY) } catch { /* nur eine Vorliebe */ }
  return wert !== null && x.hintergruende.includes(wert) ? wert : x.hintergruende[0] ?? ''
}

export function merkeHintergrund(wert: string): void {
  try { localStorage.setItem(HINTERGRUND_KEY, wert) } catch { /* nur eine Vorliebe */ }
}
