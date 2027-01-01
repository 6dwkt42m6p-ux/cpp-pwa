// Layout-Regeln, die jsdom nicht messen kann (echte Maße prüft `npm run bilder`), und Kontrast.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const css = readFileSync(resolve(process.cwd(), 'src/ui/shell/ui.css'), 'utf8')

const farben = (theme: string) => {
  const block = new RegExp(`html\\[data-ct-theme='${theme}'\\] \\{([^}]*)\\}`).exec(css)![1]
  return Object.fromEntries([...block.matchAll(/--ct-([\w-]+): (#[0-9A-F]{6})/gi)].map(m => [m[1], m[2]]))
}
const hell = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  return .2126 * r + .7152 * g + .0722 * b
}
const kontrast = (a: string, b: string) => {
  const [x, y] = [hell(a), hell(b)].sort((p, q) => q - p)
  return (x + .05) / (y + .05)
}

describe('Layout', () => {
  it('eine lange Codezeile scrollt in sich und verbreitert die Seite nicht', () => {
    expect(css).toMatch(/\.ct-code \{[^}]*min-width: 0;[^}]*max-width: 100%/)
    expect(css).toMatch(/\.ct-code pre \{[^}]*overflow-x: auto/)
    expect(css).toMatch(/\.ct-rolle \{[^}]*min-width: 0/)
  })
  it('installierte iOS-App nutzt die volle Höhe (T-359, T-365)', () => {
    expect(css).toMatch(/\.ct \{[^}]*--ct-hoehe: 100dvh;[^}]*height: var\(--ct-hoehe\)/)
    expect(css).toMatch(/@media \(display-mode: standalone\) \{ \.ct \{ --ct-hoehe: 100vh; \} \}/)
    expect(css).toMatch(/html\[data-ct-theme\], html\[data-ct-theme\] body \{ height: 100vh; \}/)
    expect(css).toMatch(/\.ct \{[^}]*contain: layout/)
    expect(css).toMatch(/\.ct-blatt \{[^}]*max-height: calc\(var\(--ct-hoehe\)/)
    expect(css).not.toContain('-webkit-overflow-scrolling')
  })
  it('Tippflächen mindestens 44 px', () => {
    expect(css).toMatch(/\.ct-code button \{[^}]*min-height: 44px/)
    expect(css).toMatch(/\.ct-eingabe input \{[^}]*min-height: 48px;[^}]*font-size: 16px/)
  })
})

describe.each(['dark', 'light'])('Kontrast %s', theme => {
  const f = farben(theme)
  const paare: [string, string[]][] = [
    ['ink', ['bg', 'card', 'soft', 'seg', 'accbg', 'codebg']],
    ['mut', ['bg', 'card', 'soft', 'codebg']],
    ['acc', ['bg', 'card']],
    ...['kw', 'str', 'num', 'komm', 'fn', 'meta'].map((n): [string, string[]] => [`syn-${n}`, ['codebg']]),
    ...['c', 'cpp', 'py'].map((n): [string, string[]] => [`lang-${n}`, ['codebg', 'card']]),
    ['gut', ['card', 'codebg']], ['schlecht', ['card', 'codebg']],
  ]
  it.each(paare)('%s ist lesbar', (vorne, hinten) => {
    for (const h of hinten) expect(kontrast(f[vorne], f[h]), `${vorne} auf ${h}`).toBeGreaterThanOrEqual(4.5)
  })
})
