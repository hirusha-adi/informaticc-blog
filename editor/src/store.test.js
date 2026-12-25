import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createStore, HttpError } from './store.js'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'informaticc-store-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  function add(id, source, name = 'index.md') {
    mkdirSync(join(root, id))
    writeFileSync(join(root, id, name), source)
  }
  return { root, store: createStore(root), add }
}

const draft = { title: 'Notes: #1', date: '2024-02-29', slug: 'notes-1' }

test('create makes a unique, unpublished post and handles YAML punctuation', t => {
  const { root, store } = fixture(t)
  const post = store.create(draft)
  assert.equal(post.id, '2024-02-29-notes-1')
  assert.equal(post.title, draft.title)
  assert.equal(post.url, '/blog/2024/02/29/notes-1')
  assert.equal(post.draft, true)
  assert.deepEqual(post.tags, [])
  assert.deepEqual(post.authors, ['hirusha'])
  assert.equal(post.source, readFileSync(join(root, post.id, 'index.md'), 'utf8'))
  assert.throws(() => store.create(draft), { status: 409 })
  for (const values of [{ slug: '../x' }, { slug: 'bad slug' }, { title: ' ' }, { date: '2023-02-29' }]) {
    assert.throws(() => store.create({ ...draft, ...values }), { status: 400 })
  }
  assert.deepEqual(readdirSync(root), [post.id])
})

test('lists dated posts newest first and keeps empty or malformed source editable', t => {
  const { store, add } = fixture(t)
  add('2022-05-01-post', '---\ntitle: Test\ntags: [x, y]\nhidden: true\n---\n')
  add('hidden-2023-01-01-note', '---\ntitle: Note\n---\n')
  add('2025-01-02-empty', '\n\n')
  add('2025-01-01-broken', '---\ntitle: [\n---\n')
  const posts = store.list()
  assert.deepEqual(posts.map(p => p.slug), ['empty', 'broken', 'note', 'post'])
  assert.ok(posts.every(post => !('source' in post)))
  assert.ok(posts[0].empty)
  assert.equal(posts[0].invalid, false)
  assert.equal(posts[1].invalid, true)
  assert.ok(posts[2].hidden && posts[3].hidden)
  assert.deepEqual(posts[3].tags, ['x', 'y'])
  const broken = store.get(posts[1].id)
  assert.match(broken.source, /title: \[/)
  assert.equal(store.save(broken.id, { ...broken, source: '---\ntitle: Repaired\n---\n' }).title, 'Repaired')
})

test('ignores backup files, standalone files, symlinks and paths outside the store', t => {
  const { root, add, store } = fixture(t)
  add('hidden-2023-01-01-note', 'Draft', 'index.md.hidden')
  add('2020-01-01-backup', 'Draft', 'index.md.bak')
  add('undated', 'Draft')
  writeFileSync(join(root, '2022-01-01-file.md'), 'Post')
  symlinkSync(join(root, 'undated'), join(root, '2020-03-01-folder'), 'dir')
  mkdirSync(join(root, '2020-04-01-link'))
  symlinkSync(join(root, 'undated/index.md'), join(root, '2020-04-01-link/index.md'))
  assert.deepEqual(store.list(), [])
  for (const id of ['../undated', '2020-03-01-folder', '2020-04-01-link']) {
    assert.throws(() => store.get(id), { status: 404 })
  }
})

test('save preserves the MDX filename, CRLF, comments and unknown metadata', t => {
  const { root, add, store } = fixture(t)
  const id = '2024-02-03-guide'
  const raw = '---\r\ntitle: Post # note\r\nextra: {a: b}\r\n---\r\n\r\n<Widget />'
  add(id, raw, 'index.mdx')
  const original = store.get(id)
  const changed = raw.replace('Post', 'Edited')
  const saved = store.save(id, { ...original, source: changed.replaceAll('\r\n', '\n') })
  assert.equal(saved.source, changed)
  assert.notEqual(saved.version, original.version)
  assert.deepEqual(readdirSync(join(root, id)), ['index.mdx'])
  assert.throws(() => store.save(id, original), { status: 409 })
  assert.equal(readFileSync(join(root, id, 'index.mdx'), 'utf8'), changed)
})

test('invalid metadata, failed validation and concurrent changes never overwrite disk', t => {
  const { store, root } = fixture(t)
  const post = store.create(draft)
  const { id, version } = post
  for (const extra of ['tags: test', 'authors: [{}]', 'draft: "no"', 'featured: "false"', 'date: 2023-02-29', 'invalid: [']) {
    const source = `---\ntitle: Test\n${extra}\n---\n`
    assert.throws(() => store.save(id, { source, version }), { status: 400 })
  }
  assert.throws(() => store.save(id, { source: post.source + 'x', version }, (key, source, data) => {
    assert.equal(key, id)
    assert.equal(source, post.source + 'x')
    assert.deepEqual(data.authors, ['hirusha'])
    throw new HttpError(400, 'Missing image')
  }), { status: 400 })
  assert.deepEqual(store.get(id), post)
  assert.throws(() => store.save(id, { source: post.source + 'x', version }, () => {
    writeFileSync(join(root, id, 'index.md'), post.source + 'external')
  }), { status: 409 })
  assert.throws(() => store.save(id, { source: post.source, version }), { status: 409 })
  assert.equal(store.get(id).source, post.source + 'external')
})

test('saved featured choices override defaults and persist while a post is a draft', t => {
  const { store, add } = fixture(t)
  const id = '2026-01-01-cron-tutorial'
  add(id, '---\ntitle: Example\n---\n\nPost')
  const post = store.get(id)
  assert.equal(post.featured, true)
  const source = post.source.replace('\n---\n', '\nfeatured: false\n---\n')
  const unfeatured = store.save(id, { source, version: post.version })
  assert.equal(unfeatured.featured, false)
  store.save(id, { source: source.replace('false', 'true\ndraft: true'), version: unfeatured.version })
  const [draft] = store.list()
  assert.equal(draft.featured, true)
  assert.equal(draft.draft, true)
})
