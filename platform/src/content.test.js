import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { readPosts } from './content.js'

test('links to drafts disappear from rendered articles and return on publication', t => {
  const root = mkdtempSync(join(tmpdir(), 'informaticc-posts-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  function add(folder, source) {
    mkdirSync(join(root, folder), { recursive: true })
    writeFileSync(join(root, folder, 'index.md'), source)
  }
  add('2024-01-02-post', `---
title: First post
---
[Read **this**](/blog/2024/12/06/custom-systemd-services/#top)
[Old link](https://informati.cc/blog/2025/10/2024-12-06-custom-systemd-services)
[Elsewhere](https://example.org/blog/2024/12/06/custom-systemd-services)`)
  const target = '2024-12-06-custom-systemd-services'
  add(target, '---\ntitle: Guide\ndraft: true\nfeatured: true\n---\n')
  const drafts = readPosts(root)
  assert.equal(drafts.length, 1)
  assert.match(drafts[0].html, /Read <strong>this<\/strong>\s+Old link/)
  assert.equal(drafts[0].html.match(/<a href=/g).length, 1)
  assert.match(drafts[0].html, /https:\/\/example.org/)
  add(target, '---\ntitle: Guide\ndraft: false\nfeatured: true\n---\n')
  const [published, first] = readPosts(root)
  assert.equal(published.featured, true)
  assert.equal(first.html.match(/<a href=/g).length, 3)
})
