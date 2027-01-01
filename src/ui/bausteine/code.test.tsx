import { describe, it, expect, afterEach, vi } from 'vitest'
import { zeige, raeumeAuf, klick } from '../../test-hilfen'
import Code from './Code'
import Markdown from './Markdown'

afterEach(raeumeAuf)

const QUELLE = '#include <iostream>\nint main() { std::cout << "a < b"; }'

describe('Code', () => {
  it('zeigt <iostream> als Text und färbt C++', async () => {
    const el = await zeige(<Code code={QUELLE} sprache="cpp" />)
    expect(el.querySelector('pre')!.textContent).toBe(QUELLE)
    expect(el.querySelector('iostream')).toBeNull()
    expect(el.querySelector('.hljs-keyword, .hljs-type')).not.toBeNull()
  })
  it('färbt C und Python', async () => {
    const c = await zeige(<Code code="int x = 1;" sprache="c" />)
    const py = await zeige(<Code code="def f():\n    return 1" sprache="python" />)
    expect(c.querySelector('[class^="hljs-"]')).not.toBeNull()
    expect(py.querySelector('.hljs-keyword')).not.toBeNull()
  })
  it('ohne Sprache bleibt alles schlichter Text', async () => {
    const el = await zeige(<Code code="<b>x</b>" />)
    expect(el.querySelector('pre')!.textContent).toBe('<b>x</b>')
    expect(el.querySelector('pre b')).toBeNull()
  })
  it('kopiert den Quelltext', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const el = await zeige(<Code code={QUELLE} sprache="cpp" />)
    await klick(el.querySelector('button')!)
    expect(writeText).toHaveBeenCalledWith(QUELLE)
    expect(el.querySelector('button')!.textContent).toBe('Kopiert')
  })
  it('sagt es, wenn Kopieren nicht geht', async () => {
    vi.stubGlobal('navigator', {})
    const el = await zeige(<Code code="x" />)
    await klick(el.querySelector('button')!)
    expect(el.querySelector('button')!.textContent).toBe('Kopieren nicht möglich')
  })
})

describe('Markdown', () => {
  it('<iostream> bleibt im Text, im Inline-Code und im Codeblock sichtbar', async () => {
    const el = await zeige(<Markdown text={'Nutze <iostream> oder `<vector>`.\n\n```cpp\n#include <string>\n```'} />)
    for (const teil of ['<iostream>', '<vector>', '#include <string>']) expect(el.textContent).toContain(teil)
    expect(el.querySelector('iostream, vector, string')).toBeNull()
    expect(el.querySelector('.ct-code pre')!.textContent).toBe('#include <string>')
  })
  it('führt kein rohes HTML aus', async () => {
    const el = await zeige(<Markdown text={'<img src=x onerror=alert(1)>\n\n<script>alert(1)</script>'} />)
    expect(el.querySelector('img, script')).toBeNull()
  })
  it('Codeblock ohne Sprache wird auch zum Codefeld', async () => {
    const el = await zeige(<Markdown text={'```\nabc\n```'} />)
    expect(el.querySelector('.ct-code pre')!.textContent).toBe('abc')
  })
})
