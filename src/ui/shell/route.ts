// Inhalt: Hash-Adressen (#/heute, #/lernen[/lesson:<id>|exercise:<id>|summary:<id>], #/interview[/frage|simulation|star|fall:<id>|zeit:<id>], #/fortschritt, #/profil).
// Einstieg: parseHash, buildHash.
// Herkunft: marathon-pwa/src/ui/shell/route.ts.

export type Bereich = 'heute' | 'lernen' | 'interview' | 'fortschritt' | 'profil'
export interface Route { bereich: Bereich; detail?: string }

const DETAIL: Record<Bereich, RegExp | null> = {
  heute: null,
  lernen: /^(lesson|exercise|summary):[\w.-]+$/,
  interview: /^(frage|simulation|star|(fall|zeit):[\w.-]+)$/,
  fortschritt: null,
  profil: null,
}

export function parseHash(hash: string): Route {
  const [, name = '', detail = ''] = /^#\/([a-z]+)(?:\/([^/]+))?$/.exec(hash) ?? []
  if (!Object.hasOwn(DETAIL, name)) return { bereich: 'heute' }
  const bereich = name as Bereich
  return DETAIL[bereich]?.test(detail) ? { bereich, detail } : { bereich }
}

export function buildHash({ bereich, detail }: Route): string {
  return detail ? `#/${bereich}/${detail}` : `#/${bereich}`
}
