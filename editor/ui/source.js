import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightActiveLine } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, isolateHistory, indentWithTab, undo, redo } from '@codemirror/commands'
import { searchKeymap, openSearchPanel, highlightSelectionMatches } from '@codemirror/search'
import { syntaxHighlighting, HighlightStyle, bracketMatching } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { yamlFrontmatter } from '@codemirror/lang-yaml'

const colors = HighlightStyle.define([
  { tag: [t.heading, t.strong], fontWeight: '650', color: 'var(--foreground)' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: [t.url, t.link, t.propertyName, t.labelName], color: 'var(--code-blue)' },
  { tag: [t.monospace, t.string, t.special(t.string)], color: 'var(--code-green)' },
  { tag: [t.bool, t.number, t.keyword, t.atom], color: 'var(--code-purple)' },
  { tag: [t.processingInstruction, t.meta, t.comment, t.punctuation], color: 'var(--muted-foreground)' },
])

export function createSource(parent, { onChange, onPosition, onImage, onSave }) {
  const extensions = [
    lineNumbers(), history(), EditorView.lineWrapping, highlightActiveLineGutter(), highlightActiveLine(),
    bracketMatching(), highlightSelectionMatches(), syntaxHighlighting(colors),
    yamlFrontmatter({ content: markdown({ base: markdownLanguage }) }),
    keymap.of([
      { key: 'Mod-s', run: () => { onSave(); return true } },
      { key: 'Mod-b', run: () => command('bold') },
      { key: 'Mod-i', run: () => command('italic') },
      { key: 'Mod-k', run: () => command('link') },
      ...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab,
    ]),
    EditorView.contentAttributes.of({ 'aria-label': 'Markdown source', spellcheck: 'false' }),
    EditorView.updateListener.of(update => {
      if (update.docChanged) onChange(update.state.doc.toString())
      if (update.selectionSet || update.docChanged) {
        const pos = update.state.selection.main.head
        const line = update.state.doc.lineAt(pos)
        onPosition(line.number, pos - line.from + 1)
      }
    }),
  ]
  function state(doc) {
    const header = doc.match(/^---\n[\s\S]*?\n---[ \t]*\n\n?/)
    return EditorState.create({ doc, extensions, selection: { anchor: header?.[0].length || 0 } })
  }
  const view = new EditorView({ parent, state: state('') })

  function replace(from, to, insert, start = insert.length, end = start) {
    view.dispatch({
      changes: { from, to, insert }, selection: { anchor: from + start, head: from + end },
      scrollIntoView: true, userEvent: 'input',
    })
    view.focus()
  }

  function command(action) {
    const { from, to } = view.state.selection.main
    const { doc } = view.state
    const selected = doc.sliceString(from, to)
    if (action === 'undo' || action === 'redo' || action === 'find') {
      view.focus()
      const run = { undo, redo, find: openSearchPanel }[action]
      run(view)
    } else if (action === 'image') {
      onImage()
    } else if (['list', 'number', 'quote', 'heading'].includes(action)) {
      const first = doc.lineAt(from)
      const last = doc.lineAt(to > from ? to - 1 : to)
      const lines = doc.sliceString(first.from, last.to).split('\n')
      const marks = { list: /^- /, number: /^\d+\. /, quote: /^> /, heading: /^## / }
      const remove = lines.every(line => marks[action].test(line))
      const changed = lines.map((line, i) => {
        const prefix = { list: '- ', number: (i + 1) + '. ', quote: '> ', heading: '## ' }[action]
        return remove ? line.replace(marks[action], '') : prefix + line
      }).join('\n')
      replace(first.from, last.to, changed, from === to ? changed.length : 0, changed.length)
    } else if (action === 'link') {
      const label = selected || 'link text'
      const start = label.length + 3
      replace(from, to, '[' + label + '](https://)', start, start + 8)
    } else {
      const mark = { bold: '**', italic: '*', strike: '~~', inline: '`', block: '```\n' }[action]
      const close = action === 'block' ? '\n```' : mark
      const text = selected || (action === 'block' || action === 'inline' ? 'code' : 'text')
      if (selected && doc.sliceString(Math.max(0, from - mark.length), from) === mark && doc.sliceString(to, to + close.length) === close) {
        replace(from - mark.length, to + close.length, selected, 0, selected.length)
      } else {
        replace(from, to, mark + text + close, mark.length, mark.length + text.length)
      }
    }
    return true
  }

  return {
    view, command,
    load(source) {
      view.setState(state(source))
      view.scrollDOM.scrollTop = 0
      const { doc, selection } = view.state
      onPosition(doc.lineAt(selection.main.head).number, 1)
    },
    text: () => view.state.doc.toString(),
    replaceHeader(length, header) {
      // Keep the writer's place in the body and let one undo restore the metadata.
      view.dispatch({
        changes: { from: 0, to: length, insert: header },
        annotations: isolateHistory.of('full'),
      })
    },
    insert(text) {
      const { from, to } = view.state.selection.main
      replace(from, to, text)
    },
  }
}
