import { ensureSyntaxTree } from '@codemirror/language'
import { parseImageLabel, formatImageLabel } from '../../platform/src/image-layout.js'

// Locate the label only. URLs, optional titles, links around images and code samples
// must survive an image edit verbatim.
export function imageRanges(state) {
  const ranges = []
  const tree = ensureSyntaxTree(state, state.doc.length, 100)
  tree?.iterate({ enter({ name, node }) {
    if (name !== 'Image') return
    const [open, close] = node.getChildren('LinkMark')
    if (!close || state.sliceDoc(close.from, close.to) !== ']') return
    const label = state.sliceDoc(open.to, close.from)
    ranges.push({
      start: node.from, end: node.to, from: open.to, to: close.from,
      label, ...parseImageLabel(label),
    })
    return false
  } })
  return ranges
}

export function changeImage(view, range, patch) {
  const insert = formatImageLabel({ ...range, ...patch })
  if (range.label === insert) return
  const { from, to } = range
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: range.end + insert.length - (to - from) },
    userEvent: 'input',
    scrollIntoView: true,
  })
}
