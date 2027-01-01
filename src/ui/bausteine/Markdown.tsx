// Inhalt: Markdown der Lerntexte; Codeblöcke als Codefeld.
// Regeln: kein rohes HTML (kein rehype-raw): Tags wie <iostream> bleiben sichtbarer Text.

import { isValidElement, type ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import Code, { type Sprache } from './Code'

const SPRACHEN: Record<string, Sprache> = { c: 'c', cpp: 'cpp', 'c++': 'cpp', py: 'python', python: 'python' }

const TEILE: Components = {
  pre({ children }) {
    if (!isValidElement<{ className?: string; children?: ReactNode }>(children)) return <pre>{children}</pre>
    const sprache = SPRACHEN[/language-(\S+)/.exec(children.props.className ?? '')?.[1] ?? '']
    return <Code code={String(children.props.children ?? '').replace(/\n$/, '')} sprache={sprache} />
  },
  a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
}

export default function Markdown({ text }: { text: string }) {
  return <div className="ct-md"><ReactMarkdown components={TEILE}>{text}</ReactMarkdown></div>
}
