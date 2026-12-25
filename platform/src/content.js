import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import { renderMarkdown } from './markdown.js'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const blog = join(root, '../blog')
export const origin = 'https://informati.cc'
export const postRedirects = new Map([
  ['/blog/2025/10/2024-12-06-custom-systemd-services', '/blog/2024/12/06/custom-systemd-services'],
])
export const authors = parse(readFileSync(join(blog, 'authors.yml'), 'utf8'))
export const tagSlug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const tagUrl = name => '/blog/tags/' + tagSlug(name)

function readPost(parent, folder, drafts) {
  const directory = join(parent, folder)
  const filename = ['index.md', 'index.mdx'].map(name => join(directory, name)).find(existsSync)
  if (!filename) return
  const source = readFileSync(filename, 'utf8')
  if (!source.trim()) return

  const header = source.match(/^---\r?\n([\s\S]*?)\r?\n---\s*\n/)
  if (!header) throw new Error(`Missing front matter in ${filename}`)
  const meta = parse(header[1])
  const dated = folder.match(/^(\d{4}-\d\d-\d\d)-(.+)$/)
  const slug = dated?.[2] ?? folder
  const url = dated ? `/blog/${dated[1].replaceAll('-', '/')}/${slug}` : `/blog/${slug}`
  if (meta.draft || meta.hidden) {
    drafts.add(url)
    return
  }
  // One undated folder uses a US-style date. Always use UTC calendar dates.
  const date = String(meta.date ?? dated?.[1]).replace(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
    (_, month, day, year) => `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`)
  if (!meta.title || !/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date))) {
    throw new Error(`Missing title or invalid date in ${filename}`)
  }
  const assetBase = '/media/' + folder
  return {
    body: source.slice(header[0].length), url, date, slug, assetBase, directory, title: meta.title,
    tags: meta.tags ?? [], authors: meta.authors ?? [], featured: meta.featured,
  }
}

export function readPosts(directory = blog) {
  // Collect draft URLs before rendering any article that might link to them.
  const drafts = new Set()
  const posts = readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !/^(?:[._]|hidden-)/.test(entry.name))
    .map(entry => readPost(directory, entry.name, drafts))
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug))
  function isDraftLink(href) {
    const url = URL.parse(href, origin)
    if (url?.origin !== origin) return false
    const path = url.pathname.replace(/\/$/, '')
    return drafts.has(postRedirects.get(path) ?? path)
  }
  return posts.map(({ body, ...post }) => {
    const article = renderMarkdown(body, { directory: post.directory, assetBase: post.assetBase, isDraftLink })
    return { ...post, ...article, minutes: Math.max(1, Math.ceil(article.text.split(/\s+/).length / 220)) }
  })
}

export function readPages() {
  const pages = join(root, 'pages')
  return readdirSync(pages, { recursive: true }).filter(file => file.endsWith('.md')).map(file => {
    const url = '/' + file.replaceAll('\\', '/').slice(0, -3)
    const page = renderMarkdown(readFileSync(join(pages, file), 'utf8'), { assetBase: '/docs' })
    if (url === '/docs/oop-concepts-dunder') {
      page.html = page.html.replace('href="#constructor-__init__"', 'href="/docs/oop-concepts-nodes#constructor-__init__"')
    }
    return { ...page, url, title: page.headings[0].text }
  })
}
