// Inhalt: Code-Editor (CodeMirror 6) für C++ und Python; Farben nur aus den CSS-Variablen in ui.css.
// Regeln: ⌘↩ führt aus, Tab rückt ein; Escape und dann Tab verlässt das Feld (eingebaut in CodeMirror).
// `start` gilt nur beim Aufbau: ein neuer Inhalt von außen (Zurücksetzen) braucht einen neuen `key`.

import { useEffect, useRef } from 'react'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { cpp } from '@codemirror/lang-cpp'
import { python } from '@codemirror/lang-python'
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language'
import { EditorState, Prec } from '@codemirror/state'
import { drawSelection, EditorView, keymap, lineNumbers } from '@codemirror/view'
import { tags as t } from '@lezer/highlight'

const FARBEN = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.self], color: 'var(--ct-syn-kw)' },
  { tag: [t.string, t.character, t.special(t.string)], color: 'var(--ct-syn-str)' },
  { tag: [t.number, t.bool, t.null], color: 'var(--ct-syn-num)' },
  { tag: t.comment, color: 'var(--ct-syn-komm)', fontStyle: 'italic' },
  { tag: [t.typeName, t.className, t.namespace, t.function(t.variableName), t.function(t.definition(t.variableName))], color: 'var(--ct-syn-fn)' },
  { tag: [t.meta, t.processingInstruction, t.macroName], color: 'var(--ct-syn-meta)' },
])

const AUSSEHEN = EditorView.theme({
  '&': {
    color: 'var(--ct-ink)', backgroundColor: 'var(--ct-codebg)', border: '1px solid var(--ct-line)',
    borderRadius: 'var(--ct-r-innen)', overflow: 'hidden',
  },
  '&.cm-focused': { outline: '3px solid var(--ct-acc)', outlineOffset: '2px' },
  '.cm-scroller': {
    fontFamily: "'SF Mono', SFMono-Regular, ui-monospace, Menlo, monospace", fontSize: '13px', lineHeight: '1.55',
    minHeight: 'var(--ct-editor-min, 120px)', maxHeight: '55vh',
  },
  '.cm-content': { caretColor: 'var(--ct-ink)', padding: '10px 0' },
  '.cm-gutters': { backgroundColor: 'var(--ct-codebg)', color: 'var(--ct-mut)', border: 'none' },
  '.cm-cursor, .cm-dropCursor': { borderLeft: '2px solid var(--ct-ink)' },
  '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': { background: 'var(--ct-accbg)' },
  '&.cm-focused .cm-matchingBracket': { backgroundColor: 'var(--ct-soft)', outline: '1px solid var(--ct-mut)' },
  '&.cm-focused .cm-nonmatchingBracket': { backgroundColor: 'transparent', outline: '1px solid var(--ct-schlecht)' },
})

interface Props { start: string; sprache: 'cpp' | 'python'; label: string; onAendern: (wert: string) => void; onAusfuehren: () => void }

export default function Editor(props: Props) {
  const halter = useRef<HTMLDivElement>(null)
  const aktuell = useRef(props)
  const { sprache, label } = props
  useEffect(() => { aktuell.current = props })

  useEffect(() => {
    const view = new EditorView({
      parent: halter.current!,
      state: EditorState.create({
        doc: aktuell.current.start,
        extensions: [
          Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => { aktuell.current.onAusfuehren(); return true } }])),
          lineNumbers(), history(), drawSelection(), indentOnInput(), bracketMatching(), closeBrackets(),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          indentUnit.of('    '), EditorState.tabSize.of(4),
          sprache === 'python' ? python() : cpp(),
          syntaxHighlighting(FARBEN), AUSSEHEN,
          EditorView.contentAttributes.of({ 'aria-label': label, autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false' }),
          EditorView.updateListener.of((u) => { if (u.docChanged) aktuell.current.onAendern(u.state.doc.toString()) }),
        ],
      }),
    })
    return () => view.destroy()
  }, [sprache, label])

  return <div ref={halter} className="ct-editor" />
}
