import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EditorState } from '@codemirror/state'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { yamlFrontmatter } from '@codemirror/lang-yaml'
import { changeImage, imageRanges } from '../ui/image-source.js'

function editor(doc) {
  return {
    state: EditorState.create({
      doc, extensions: [yamlFrontmatter({ content: markdown({ base: markdownLanguage }) })],
    }),
    dispatch(spec) { this.state = this.state.update(spec).state },
  }
}

test('source positions skip code, comments and front matter and retain duplicate images', () => {
  const doc = [
    '---', 'title: "![Example](photo.png)"', '---', '',
    '<!-- ![Example](photo.png) -->', '',
    '\x60![Example](photo.png)\x60', '',
    '![Example](photo.png)', '',
    '![Example](photo.png)', '',
    '~~~md', '![Example](photo.png)', '~~~',
  ].join('\n')
  const view = editor(doc)
  const images = imageRanges(view.state)
  assert.equal(images.length, 2)
  changeImage(view, images[1], { width: '42%', align: 'right' })
  assert.equal(view.state.doc.toString(), doc.replace('![Example](photo.png)\n\n~~~', '![Example|42%|right](photo.png)\n\n~~~'))
})

test('changing layout preserves the linked image URL, title and Markdown in alt text', () => {
  const doc = '[![Photo \\[2\\] *test*|250|left](<./A B.png> "Caption")](https://example.org)'
  const view = editor(doc)
  const [image] = imageRanges(view.state)
  assert.equal(image.width, '250px')
  assert.equal(image.align, 'left')
  changeImage(view, image, { width: '200%', align: 'center' })
  assert.equal(view.state.doc.toString(), doc.replace('|250|left', '|100%'))
  changeImage(view, imageRanges(view.state)[0], { width: '' })
  assert.equal(view.state.doc.toString(), doc.replace('|250|left', ''))
})
