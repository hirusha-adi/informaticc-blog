import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { load } from 'cheerio/slim'
import { parse } from 'yaml'
import { postRedirects, readPosts } from './content.js'
import { isFeatured } from './featured.js'

const output = join(import.meta.dirname, '../build')
const blog = join(import.meta.dirname, '../../blog')
const read = file => readFileSync(join(output, file), 'utf8')
const files = new Set(readdirSync(output, { recursive: true })
  .filter(file => statSync(join(output, file)).isFile())
  .map(file => '/' + file.replaceAll('\\', '/')))

test('archive, feeds and search contain exactly the published posts', () => {
  const posts = new Set()
  const picks = new Set()
  for (const folder of readdirSync(blog)) {
    const file = ['index.md', 'index.mdx'].map(name => join(blog, folder, name)).find(existsSync)
    const source = file && !/^(hidden-|[._])/.test(folder) && readFileSync(file, 'utf8').trim()
    const meta = source && parse(source.split(/^---\s*$/m)[1])
    const path = '/blog/' + folder.replace(/^(\d{4})-(\d\d)-(\d\d)-/, '$1/$2/$3/')
    if (!meta || meta.hidden || meta.draft) {
      assert.ok(!files.has(path + '/index.html'), `Published page for ${folder}`)
      assert.ok(!existsSync(join(output, 'media', folder)), `Published media for ${folder}`)
      continue
    }
    posts.add(path)
    if (isFeatured(path.split('/').at(-1), meta)) picks.add(path)
  }
  const archive = load(read('/blog/archive/index.html'))
  const rss = load(read('/blog/rss.xml'), { xmlMode: true })
  const atom = load(read('/blog/atom.xml'), { xmlMode: true })
  const search = JSON.parse(read('/search.json')).map(item => item.url)
  assert.deepEqual(new Set(archive('main a').toArray().map(a => a.attribs.href)), posts)
  assert.deepEqual(new Set(rss('item link').toArray().map(el => new URL(rss(el).text()).pathname)), posts)
  assert.deepEqual(new Set(atom('entry id').toArray().map(el => new URL(atom(el).text()).pathname)), posts)
  assert.deepEqual(new Set(search.filter(url => url.startsWith('/blog/'))), posts)
  const featured = [...files].filter(file => /^\/blog\/featured(?:\/page\/\d+)?\/index\.html$/.test(file))
  const links = featured.flatMap(file => load(read(file))('.post h2 a').toArray().map(a => a.attribs.href))
  assert.deepEqual(new Set(links), picks)
  assert.equal(links.length, picks.size)
  for (const [legacy, canonical] of postRedirects) {
    assert.equal(files.has(legacy + '/index.html'), posts.has(canonical), legacy)
  }
  const slugs = new Set([...posts].map(path => path.split('/').at(-1)))
  for (const name of readdirSync(join(import.meta.dirname, '../public/img/covers'))) {
    assert.equal(files.has('/img/covers/' + name), slugs.has(name.slice(0, name.lastIndexOf('.'))), name)
  }
})

test('the sidebar keeps year links and recommends five eligible posts with featured picks first', () => {
  assert.equal(read('/index.html'), read('/blog/index.html'))
  const home = load(read('/index.html'))
  const archive = load(read('/blog/archive/index.html'))
  const featured = load(read('/blog/featured/index.html'))
  const published = new Set(archive('main a').toArray().map(a => a.attribs.href))
  const picks = featured('.post h2 a').toArray().map(a => a.attribs.href)
  const recent = readPosts().filter(post => post.featured !== false && !picks.includes(post.url))
  const expected = [...picks, ...recent.map(post => post.url)].slice(0, 5)
  assert.deepEqual(home('.picks > a').toArray().map(a => a.attribs.href), expected)
  for (const href of picks) assert.ok(published.has(href), href)
  for (const link of home('.years a')) {
    const id = link.attribs.href.split('#')[1]
    assert.equal(archive('#' + id + ' a').length, Number(home(link).find('span').text()))
  }
  assert.equal(home('#navigation [aria-label="Topics"], .topic-links').length, 0)
  assert.equal(home('#navigation a[href="/blog/tags"]').length, 1)
  for (const entry of home('.post')) {
    const url = home(entry).find('h2 a').attr('href')
    assert.ok(published.has(url))
    assert.equal(home(entry).find('.share').attr('data-url'), url)
  }
})

test('only illustrated posts load the image viewer, with browsing controls for multiple images', () => {
  for (const file of files) {
    if (!file.endsWith('.html')) continue
    const $ = load(read(file))
    const pictures = $('.article-head ~ .prose img[src]')
    const viewer = $('dialog.image-viewer')
    assert.equal(viewer.length, Number(pictures.length > 0), file)
    assert.equal($('script[src="/js/viewer.js"]').length, viewer.length, file)
    assert.equal(viewer.find('.viewer-thumbs').length, Number(pictures.length > 1), file)
    for (const img of pictures) {
      const link = $(img).closest('a')
      assert.ok(link.attr('href'), file)
      if (link.hasClass('full-size')) assert.equal(link.attr('href'), img.attribs.src, file)
    }
  }
})

test('legacy routes, local links, article headings and images resolve in the static build', () => {
  for (const route of ['', '/blog', '/blog/archive', '/blog/tags', '/blog/authors/hirusha',
    '/blog/featured', '/legal', '/docs', '/search']) {
    assert.ok(files.has(route + '/index.html'), 'Missing route ' + route)
  }
  for (const file of files) {
    if (!file.endsWith('.html')) continue
    const $ = load(read(file))
    const ids = new Set($('[id]').toArray().map(el => el.attribs.id))
    for (const el of $('a[href], img[src], script[src], link[rel="stylesheet"], link[rel="icon"], link[rel="preload"]')) {
      const path = el.attribs.href ?? el.attribs.src
      const url = new URL(path, 'https://informati.cc' + file)
      if (url.origin !== 'https://informati.cc') continue
      const target = decodeURIComponent(url.pathname).replace(/\/$/, '')
      const message = `${file} links to missing ${path}`
      assert.ok(files.has(target + '/index.html') || files.has(target), message)
      if (path.startsWith('#')) {
        assert.ok(ids.has(decodeURIComponent(path.slice(1))), message)
      }
    }
  }
})
