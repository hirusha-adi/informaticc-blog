import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changeFields, formFields, readFields, starter } from '../ui/metadata.js'

const post = { id: '2024-02-29-new-post', slug: 'new-post' }

function edit(source, changes) {
  const parsed = readFields(source)
  const before = formFields(parsed, post)
  return changeFields(parsed, before, { ...before, ...changes }) + source.slice(parsed.header.length)
}

test('starter produces a draft and the form derives its date from the folder', () => {
  const parsed = readFields(starter(post))
  assert.deepEqual(parsed.fields, { title: 'New post', authors: ['hirusha'], tags: [], draft: true })
  assert.deepEqual(formFields(parsed, post), {
    title: 'New post', tags: '', authors: 'hirusha', date: '2024-02-29', status: 'draft', featured: false,
  })
})

test('missing, malformed and non-mapping front matter cannot be edited as fields', () => {
  for (const source of ['# Text', '---\ntitle: [\n---\n', '---\n- item\n---\n']) {
    assert.throws(() => readFields(source))
  }
})

test('only the changed field is replaced, preserving comments, unknown keys and Markdown', () => {
  const source = '---\n# note\ntitle: Old # keep\ntags: [one,two,]\nextra: { key: 1 }\n---\n\n# Old\n---\n  text  \n'
  assert.equal(edit(source, {}), source)
  assert.equal(edit(source, { title: 'New: #1' }), source.replace('title: Old', 'title: "New: #1"'))
})

test('both block list styles become flow lists without consuming the following lines', () => {
  const source = '---\ntitle: T\ntags:\n- one\n- two\n# credit\nauthors:\n  - a\nextra: 3\n---\nBody'
  const changed = edit(source, { tags: ' linux, , tips ', authors: 'hirusha', status: 'draft' })
  assert.match(changed, /tags:\s+\[.*\]\n# credit\nauthors:\s+\[.*\]\nextra: 3\ndraft: true\n---\nBody$/)
  assert.deepEqual(readFields(changed).fields, {
    title: 'T', tags: ['linux', 'tips'], authors: ['hirusha'], extra: 3, draft: true,
  })
})

test('fills empty fields and adds missing values literally', () => {
  const source = '---\ntitle: T\nauthors:\ntags: # topics\n---\n'
  const changed = edit(source, { authors: 'hirusha', tags: 'C++' })
  assert.match(changed, / # topics\n---/)
  assert.deepEqual(readFields(changed).fields, { title: 'T', authors: ['hirusha'], tags: ['C++'] })
  assert.deepEqual(readFields(edit('---\ntitle: T\n---\n', { tags: '$&' })).fields.tags, ['$&'])
})

test('quick publication changes preserve feature choice, comments, and post body', () => {
  const source = '---\ntitle: Example\nfeatured: true # pick\n---\n\nBody\n'
  const draft = edit(source, { status: 'draft' })
  assert.equal(draft, source.replace('# pick\n', '# pick\ndraft: true\n'))
  const published = edit(draft, { status: 'published', featured: false })
  assert.equal(published, draft.replace('true # pick', 'false # pick').replace('draft: true', 'draft: false'))
})

test('publishing also clears legacy hidden metadata', () => {
  const source = '---\ntitle: Old\nhidden: true\n---\n'
  assert.equal(formFields(readFields(source), post).status, 'draft')
  const published = edit(source, { status: 'published' })
  assert.equal(readFields(published).fields.hidden, false)
  assert.equal(formFields(readFields(published), post).status, 'published')
})
