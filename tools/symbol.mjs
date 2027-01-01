// Erzeugt die PNG-Symbole aus public/icons/icon.svg (iOS nimmt fürs apple-touch-icon kein SVG).
import { readFileSync } from 'node:fs'
import { BROWSER } from './browser.mjs'

const svg = readFileSync('public/icons/icon.svg', 'utf8')
const browser = await BROWSER.webkit()
try {
  for (const [name, px] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
    const seite = await browser.newPage({ viewport: { width: px, height: px } })
    await seite.setContent(`<style>body{margin:0}svg{display:block;width:${px}px;height:${px}px}</style>${svg}`)
    await seite.screenshot({ path: `public/icons/${name}.png` })
    await seite.close()
  }
} finally {
  await browser.close()
}
