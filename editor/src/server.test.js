import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createEditor } from './server.js'

const draft = { title: 'Test post', date: '2026-05-01', slug: 'test-post' }
const editor = { 'X-Editor': '1', 'Content-Type': 'application/json' }

async function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'informaticc-api-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  writeFileSync(join(directory, 'authors.yml'), 'hirusha:\n  name: Hirusha\n')
  const server = await createEditor(directory)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server[Symbol.asyncDispose]())
  const { port } = server.address()

  return async (method, path, expected, data, headers = data ? editor : {}) => {
    const req = request({ host: '127.0.0.1', port, path, method, headers })
    req.end(JSON.stringify(data))
    const [res] = await once(req, 'response')
    let body = ''
    for await (const chunk of res.setEncoding('utf8')) body += chunk
    assert.equal(res.statusCode, expected, method + ' ' + path + ': ' + body)
    return JSON.parse(body)
  }
}

test('draft preview is transient and only valid edits with the current version save', async t => {
  const api = await fixture(t)
  assert.deepEqual(await api('GET', '/api/posts', 200), [])
  const post = await api('POST', '/api/posts', 201, draft)
  assert.equal(post.draft, true)
  const { id, version } = post
  assert.deepEqual((await api('GET', '/api/posts', 200)).map(p => p.id), [id])

  const path = '/api/posts/' + id
  const source = post.source + 'A **change**.\n'
  const preview = await api('POST', path + '/preview', 200, { source })
  assert.match(preview.html, /<strong>change<\/strong>/)
  assert.deepEqual(await api('GET', path, 200), post)

  const invalid = await api('PUT', path, 400, { version, source: source.replace('hirusha', 'missing') })
  assert.match(invalid.error, /Unknown author/)
  const saved = await api('PUT', path, 200, { version, source })
  assert.notEqual(saved.version, version)
  assert.equal(saved.source, source)
  await api('PUT', path, 409, { version, source: post.source })
  assert.deepEqual(await api('GET', path, 200), saved)
})

test('editor requires a loopback host, matching origin and X-Editor on writes', async t => {
  const api = await fixture(t)
  await api('GET', '/api/posts', 403, undefined, { Host: 'example.invalid' })
  await api('POST', '/api/posts', 403, draft, { ...editor, Origin: 'https://example.invalid' })
  await api('POST', '/api/posts', 403, draft, { 'Content-Type': 'application/json' })
  assert.deepEqual(await api('GET', '/api/posts', 200), [])
})
