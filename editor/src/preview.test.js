import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { addImage, listImages, readImage, renderPreview } from './preview.js'
import { createStore } from './store.js'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRHEAAAAASUVORK5CYII=', 'base64')

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'post-preview-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const store = createStore(root)
  const post = store.create({ title: 'Example', date: '2026-05-01', slug: 'demo' })
  return { root, store, post, directory: join(root, post.id) }
}

test('previews the body with the same callouts, image paths and MDX data as the blog', t => {
  const { directory, post } = fixture(t)
  writeFileSync(join(directory, 'Photo 1.png'), png)
  writeFileSync(join(directory, 'test_manual.js'), `
    throw new Error('The renderer must never execute this file')
    const baseCommand = 'example ';
    const softwareData = [{category: 'Tools', items: [{ name: 'Tool', command: 'tool' }]}];
  `)
  const { html, warnings } = renderPreview(directory, post.source + `
:::tip Note
![Photo](<./Photo 1.png>)
:::

import TestManualSetup from './test_manual';

<TestManualSetup />`, { strict: true })
  assert.deepEqual(warnings, [])
  assert.doesNotMatch(html, /title:|draft:|TestManualSetup/)
  assert.ok(html.includes('/media/' + post.id + '/Photo%201.png'))
  assert.match(html, /width="1" height="1"/)
  assert.match(html, /admonition-tip/)
  assert.match(html, /type="checkbox" value="tool"/)
})

test('a missing image warns in preview and blocks saving until it is added', t => {
  const { directory, post, store } = fixture(t)
  const source = post.source + 'Keep **writing**.\n\n![New](new.png)'
  const validate = (_, text) => renderPreview(directory, text, { strict: true })
  const { html, warnings } = renderPreview(directory, source)
  assert.match(html, /<strong>writing<\/strong>/)
  assert.match(warnings[0], /new\.png/)
  const save = () => store.save(post.id, { version: post.version, source }, validate)
  assert.throws(save, /new\.png/)
  assert.equal(store.get(post.id).source, post.source)
  addImage(directory, 'new.png', png)
  assert.equal(save().source, source)
  assert.throws(() => validate(null, '[Full size](missing.jpg)'), /missing\.jpg/)
})

test('uploads sanitize names, check formats and never replace existing files', t => {
  const { directory } = fixture(t)
  assert.equal(addImage(directory, 'Screenshot #1.PNG', png), 'Screenshot-1.png')
  assert.equal(addImage(directory, 'Screenshot #1.PNG', png), 'Screenshot-1-2.png')
  assert.deepEqual(readImage(directory, 'Screenshot-1.png'), png)
  assert.throws(() => addImage(directory, 'bad.png', Buffer.from('text')), /Invalid image/)
  assert.throws(() => addImage(directory, 'wrong.jpg', png), /incorrect extension/)
  assert.throws(() => addImage(directory, '../bad.png', png))
  assert.throws(() => addImage(directory, 'bad.svg', png))
  assert.equal(listImages(directory).length, 2)
})

test('incomplete URL encoding keeps the text visible while typing', t => {
  const { directory } = fixture(t)
  const source = 'A paragraph\n\n![Photo](%FF.png)'
  const { html, warnings } = renderPreview(directory, source)
  assert.match(html, /A paragraph/)
  assert.match(warnings[0], /URL encoding/)
  assert.throws(() => renderPreview(directory, source, { strict: true }), /URL encoding/)
})

test('only local regular images and package data are read', t => {
  const { directory, root } = fixture(t)
  const outside = join(root, 'other.png')
  writeFileSync(outside, png)
  symlinkSync(outside, join(directory, 'alias.png'))
  symlinkSync(outside, join(directory, 'test_manual.js'))
  assert.deepEqual(listImages(directory), [])
  for (const name of ['../other.png', 'alias.png', 'index.md', 'test_manual.js']) {
    assert.throws(() => readImage(directory, name))
    assert.throws(() => renderPreview(directory, `![Image](${name})`, { strict: true }))
  }
  const mdx = "import TestManualSetup from './test_manual';\n\n<TestManualSetup />"
  assert.throws(() => renderPreview(directory, mdx, { strict: true }), /Missing post file/)
})
